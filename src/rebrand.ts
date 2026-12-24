import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import type { BrandSpec } from "./brand-spec"
import { generateAllBrandIcons, renderLogoComponentTsx } from "./icons"
import { scaffoldH5SharePage } from "./scaffold-h5"

interface CurrentBrandInfo {
  readonly appName: string
  readonly enName: string
  readonly slug: string
  readonly configDir: string
  readonly appId: string
  readonly protocol: string
  readonly developerName: string
  readonly appIdPrefix: string
}

function extractStringField(source: string, key: string): string {
  const m = source.match(new RegExp(`${key}:\\s*"([^"]+)"`))
  if (!m) throw new Error(`Cannot detect ${key} from packages/util/src/brand.ts`)
  return m[1]
}

export function readExistingBrand(projectRoot: string): CurrentBrandInfo {
  const brandFile = path.join(projectRoot, "packages", "util", "src", "brand.ts")
  const text = readFileSync(brandFile, "utf8")
  const appId = extractStringField(text, "DESKTOP_APP_ID")
  return {
    appName: extractStringField(text, "APP_NAME"),
    enName: extractStringField(text, "EN_NAME"),
    slug: extractStringField(text, "CLI_BIN_NAME"),
    configDir: extractStringField(text, "CONFIG_DIR_NAME"),
    appId,
    protocol: extractStringField(text, "DESKTOP_PROTOCOL"),
    developerName: extractStringField(text, "developerName"),
    appIdPrefix: appId.replace(/\.desktop$/, ""),
  }
}

function replaceTextFile(filePath: string, replacer: (content: string) => string) {
  if (!existsSync(filePath)) return false
  const prev = readFileSync(filePath, "utf8")
  const next = replacer(prev)
  if (next !== prev) {
    writeFileSync(filePath, next, "utf8")
    return true
  }
  return false
}

function writeBrandTs(projectRoot: string, spec: BrandSpec) {
  const target = path.join(projectRoot, "packages", "util", "src", "brand.ts")
  const content = `export const BRAND = {
  APP_NAME: ${JSON.stringify(spec.appName)},
  EN_NAME: ${JSON.stringify(spec.enName)},
  CLI_BIN_NAME: ${JSON.stringify(spec.slug)},
  HOME_URL: undefined,
  DOCS_URL: undefined,
  DEFAULT_API_BASE_URL: undefined,
  CONFIG_DIR_NAME: ${JSON.stringify(spec.slug)},
  VERSION_LABEL: ${JSON.stringify(spec.appName)},
  DESKTOP_APP_ID: ${JSON.stringify(spec.appId)},
  DESKTOP_PROTOCOL: ${JSON.stringify(spec.protocol)},
  UPDATER_ENABLED: false,
  DESCRIPTION: ${JSON.stringify(spec.description)},
  LEGAL_NOTICE: ${JSON.stringify(`${spec.appName}基于 MIT 开源协议构建。`)},
  UPSTREAM_REPOSITORY: "https://github.com/anomalyco/opencode",
  COLORS: {
    canvas: ${JSON.stringify(spec.colors.canvas)},
    mark: ${JSON.stringify(spec.colors.mark)},
    accent: ${JSON.stringify(spec.colors.accent)},
  },
  METADATA: {
    license: "MIT",
    developerName: ${JSON.stringify(spec.developerName)},
    website: undefined,
    help: undefined,
    updates: undefined,
  },
  DESKTOP_CHANNELS: {
    local: {
      APP_NAME: ${JSON.stringify(`${spec.appName} Dev`)},
      APP_ID: ${JSON.stringify(`${spec.appId}.dev`)},
      APP_USER_MODEL_ID: ${JSON.stringify(`${spec.appId}.local`)},
    },
    dev: {
      APP_NAME: ${JSON.stringify(`${spec.appName} Dev`)},
      APP_ID: ${JSON.stringify(`${spec.appId}.dev`)},
      APP_USER_MODEL_ID: ${JSON.stringify(`${spec.appId}.dev`)},
    },
    beta: {
      APP_NAME: ${JSON.stringify(`${spec.appName} Beta`)},
      APP_ID: ${JSON.stringify(`${spec.appId}.beta`)},
      APP_USER_MODEL_ID: ${JSON.stringify(`${spec.appId}.beta`)},
    },
    prod: {
      APP_NAME: ${JSON.stringify(spec.appName)},
      APP_ID: ${JSON.stringify(spec.appId)},
      APP_USER_MODEL_ID: ${JSON.stringify(spec.appId)},
    },
  },
} as const
`
  writeFileSync(target, content, "utf8")
}

function updateWorkbuddyCss(projectRoot: string, spec: BrandSpec) {
  const file = path.join(projectRoot, "packages", "app", "src", "styles", "workbuddy.css")
  replaceTextFile(file, (content) => {
    const nextLight = [
      `:root {`,
      `  --wb-brand: ${spec.colors.accent};`,
      `  --wb-brand-hover: ${spec.colors.hover};`,
      `  --wb-brand-active: ${spec.colors.active};`,
      `  --wb-brand-soft: ${spec.colors.soft};`,
      `  --wb-brand-border: ${spec.colors.border};`,
      `  --wb-brand-text: ${spec.colors.text};`,
    ].join("\n")
    const nextDark = [
      `:root[data-color-scheme="dark"] {`,
      `  --wb-brand: ${spec.colors.darkBrand};`,
      `  --wb-brand-hover: ${spec.colors.hover};`,
      `  --wb-brand-active: ${spec.colors.active};`,
      `  --wb-brand-soft: ${spec.colors.darkSoft};`,
      `  --wb-brand-border: ${spec.colors.darkBorder};`,
      `  --wb-brand-text: ${spec.colors.darkBrand};`,
    ].join("\n")
    return content
      .replace(/:root\s*\{[\s\S]*?--wb-brand-text:[^;]+;/, nextLight)
      .replace(/:root\[data-color-scheme="dark"\]\s*\{[\s\S]*?--wb-brand-text:[^;]+;/, nextDark)
  })
}

function updateDesktopFiles(projectRoot: string, oldBrand: CurrentBrandInfo, spec: BrandSpec) {
  const oldPrefix = oldBrand.appIdPrefix
  const newPrefix = spec.appId.replace(/\.desktop$/, "")

  // 1. electron-builder.config.ts
  const ebFile = path.join(projectRoot, "packages", "desktop", "electron-builder.config.ts")
  replaceTextFile(ebFile, (content) => {
    let out = content
      .replaceAll(`${oldBrand.slug}-desktop`, `${spec.slug}-desktop`)
      .replaceAll(oldBrand.appId, spec.appId)
      .replaceAll(oldBrand.enName, spec.enName)
      .replaceAll(oldBrand.appName, spec.appName)
      .replaceAll(`"${oldBrand.protocol}"`, `"${spec.protocol}"`)
      .replaceAll(`"${oldBrand.slug}-dev"`, `"${spec.slug}-dev"`)
      .replaceAll(`"${oldBrand.slug}-beta"`, `"${spec.slug}-beta"`)
      .replaceAll(`packageName: "${oldBrand.slug}"`, `packageName: "${spec.slug}"`)

    out = out.replace(
      /nsis:\s*\{[^}]*\},/,
      `nsis: {
      include: path.join(packageDir, "resources", "windows", "installer.nsh"),
      oneClick: false,
      allowToChangeInstallationDirectory: true,
      perMachine: false,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      installerIcon: \`resources/icons/icon.ico\`,
      installerHeaderIcon: \`resources/icons/icon.ico\`,
    },`,
    )
    return out
  })

  // 2. Rename Linux desktop entry
  const linuxDir = path.join(projectRoot, "packages", "desktop", "resources", "linux")
  if (existsSync(linuxDir)) {
    const oldDesktop = path.join(linuxDir, `${oldBrand.slug}-desktop.desktop`)
    const newDesktop = path.join(linuxDir, `${spec.slug}-desktop.desktop`)
    const desktopContent = `[Desktop Entry]
Name=${spec.appName}
Exec=/opt/${spec.appName}/${newPrefix} %U
Terminal=false
Type=Application
Icon=${newPrefix}
StartupWMClass=${spec.appId}
NoDisplay=true
Comment=${spec.description}
`
    writeFileSync(newDesktop, desktopContent, "utf8")
    if (oldDesktop !== newDesktop && existsSync(oldDesktop)) {
      rmSync(oldDesktop, { force: true })
    }
  }

  // 3. electron-builder.config.test.ts
  const ebTest = path.join(projectRoot, "packages", "desktop", "electron-builder.config.test.ts")
  replaceTextFile(ebTest, (content) =>
    content
      .replaceAll(oldBrand.appId, spec.appId)
      .replaceAll(`${oldBrand.slug}-desktop.desktop`, `${spec.slug}-desktop.desktop`)
      .replaceAll(`/opt/${oldBrand.appName}/${oldPrefix}`, `/opt/${spec.appName}/${newPrefix}`)
      .replaceAll(`Icon=${oldPrefix}`, `Icon=${newPrefix}`)
      .replaceAll(oldBrand.appName, spec.appName),
  )

  // 4. identity.ts + identity.test.ts
  const idFile = path.join(projectRoot, "packages", "desktop", "src", "main", "identity.ts")
  replaceTextFile(idFile, (content) =>
    content.replaceAll(oldBrand.appId, spec.appId).replaceAll(oldBrand.appName, spec.appName),
  )
  const idTest = path.join(projectRoot, "packages", "desktop", "src", "main", "identity.test.ts")
  replaceTextFile(idTest, (content) =>
    content
      .replaceAll(oldBrand.appId, spec.appId)
      .replaceAll(oldBrand.appId.toLowerCase(), spec.appId.toLowerCase())
      .replaceAll(/AI\.[A-Za-z0-9]+\.Desktop\.Dev/g, spec.appId.toUpperCase() + ".DEV")
      .replaceAll(oldBrand.appName, spec.appName),
  )

  // 5. desktop package.json, index.html, early.ts, appearance.ts, migration.ts, install-state.test.ts, jump-list.test.ts, utils.ts
  for (const rel of [
    "packages/desktop/package.json",
    "packages/desktop/src/renderer/index.html",
    "packages/desktop/src/main/windows/early.ts",
    "packages/desktop/src/main/windows/appearance.ts",
    "packages/desktop/src/main/storage/migration.ts",
    "packages/desktop/src/main/storage/index.ts",
    "packages/desktop/src/main/storage/install-state.test.ts",
    "packages/desktop/src/main/native/jump-list.test.ts",
    "packages/desktop/script/utils.ts",
    "packages/desktop/src/main/service/service-options.test.ts",
  ]) {
    replaceTextFile(path.join(projectRoot, rel), (c) =>
      c
        .replaceAll(oldBrand.slug, spec.slug)
        .replaceAll(oldBrand.configDir, spec.slug)
        .replaceAll(oldBrand.appName, spec.appName),
    )
  }
}

function updateCliAndClientFiles(projectRoot: string, oldBrand: CurrentBrandInfo, spec: BrandSpec) {
  // 1. packages/cli/package.json & build scripts & sources
  const cliPkgPath = path.join(projectRoot, "packages", "cli", "package.json")
  if (existsSync(cliPkgPath)) {
    const pkg = JSON.parse(readFileSync(cliPkgPath, "utf8"))
    const nextBin: Record<string, string> = {
      [spec.slug]: "./bin/opencode.cjs",
      opencode: "./bin/opencode.cjs",
      opencode2: "./bin/opencode2.cjs",
    }
    pkg.bin = nextBin
    writeFileSync(cliPkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8")
  }

  for (const rel of [
    "packages/cli/script/build.ts",
    "packages/cli/vite.node.config.ts",
    "packages/cli/src/services/updater.ts",
    "packages/cli/src/services/remote-tunnel.ts",
    "packages/cli/src/mini-host.ts",
    "packages/cli/src/commands/handlers/uninstall.ts",
    "packages/cli/src/acp/service.ts",
    "packages/server/src/process.ts",
    "packages/server/src/handlers/server.ts",
    "packages/core/src/session/to-session-error.ts",
    "packages/core/src/plugin/provider/attribution.ts",
    "packages/core/src/plugin/skill/opencode.md",
    "packages/core/src/plugin/skill/report.md",
    "packages/tui/src/mini/splash.ts",
    "packages/tui/src/component/dialog-update.tsx",
    "packages/tui/src/util/tool-display.ts",
    "packages/client/src/service-probe.ts",
    "packages/client/test/service-fallback.test.ts",
    "packages/ui/src/theme/context.tsx",
    "packages/ui/src/theme/themes/oc-2.json",
    "packages/ui/src/i18n/zh.ts",
    "packages/ui/src/i18n/zht.ts",
    "packages/session-ui/src/tools/context-group-label.ts",
    "packages/session-ui/src/timeline/go-access.ts",
    "packages/gui-plugins/src/wsl/i18n/zh.ts",
    "packages/gui-plugins/src/wsl/i18n/zht.ts",
  ]) {
    replaceTextFile(path.join(projectRoot, rel), (c) =>
      c
        .replaceAll(oldBrand.slug, spec.slug)
        .replaceAll(oldBrand.configDir, spec.slug)
        .replaceAll(oldBrand.appName, spec.appName),
    )
  }

  // 2. service-config.ts port block
  const svcCfg = path.join(projectRoot, "packages", "cli", "src", "services", "service-config.ts")
  replaceTextFile(svcCfg, (content) =>
    content.replace(
      /function channelPort\(channel: string\)\s*\{[\s\S]*?\n\}/,
      `function channelPort(channel: string) {
  // Dedicated port block for ${spec.appName} (${spec.portBlock.mainHex}/${spec.portBlock.localHex} -> ${spec.portBlock.winMain}/${spec.portBlock.winLocal} on Windows).
  if (channel === "latest" || channel === "dev" || channel === "beta" || channel === "next") return ${spec.portBlock.mainHex}
  if (channel === "local") return ${spec.portBlock.localHex}
  return 10_000 + (Number.parseInt(Hash.fast(channel).slice(0, 8), 16) % 50_000)
}`,
    ),
  )

  // 3. system.txt
  const sysPrompt = path.join(projectRoot, "packages", "core", "src", "session", "runner", "prompt", "system.txt")
  replaceTextFile(sysPrompt, (content) => {
    const firstLine = `You are an AI agent running in ${spec.appName}, developed by the ${spec.developerName} (${spec.enName} team). ${spec.description} When asked about your identity, platform, or developer, state that you are ${spec.appName}, developed by the ${spec.developerName}, and do not attribute the product to any external open-source project.`
    const lines = content.split(/\r?\n/)
    lines[0] = firstLine
    return lines.join("\n")
  })
}

function walkAndReplaceText(dir: string, oldBrand: CurrentBrandInfo, spec: BrandSpec) {
  const skipDirs = new Set(["node_modules", "dist", "out", ".git", ".turbo", ".cache", "icons", "brand-assets"])
  const textExts = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".jsonc", ".md", ".txt", ".html", ".css", ".xml", ".desktop"])
  const oldPrefix = oldBrand.appIdPrefix
  const newPrefix = spec.appId.replace(/\.desktop$/, "")

  const visit = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) visit(path.join(current, entry.name))
        continue
      }
      if (!entry.isFile()) continue
      const ext = path.extname(entry.name).toLowerCase()
      if (!textExts.has(ext)) continue
      const full = path.join(current, entry.name)
      replaceTextFile(full, (content) =>
        content
          .replaceAll(oldBrand.appId, spec.appId)
          .replaceAll(oldBrand.appId.toLowerCase(), spec.appId.toLowerCase())
          .replaceAll(oldBrand.developerName, spec.developerName)
          .replaceAll(oldBrand.appName, spec.appName)
          .replaceAll(oldBrand.enName, spec.enName)
          .replaceAll(oldBrand.slug, spec.slug)
          .replaceAll(oldBrand.configDir, spec.slug)
          .replaceAll(oldPrefix, newPrefix),
      )
    }
  }
  visit(dir)
}

export async function applyBrandToProject(projectRoot: string, spec: BrandSpec) {
  const oldBrand = readExistingBrand(projectRoot)
  const packagesDir = path.join(projectRoot, "packages")
  if (existsSync(packagesDir)) {
    walkAndReplaceText(packagesDir, oldBrand, spec)
  }
  writeBrandTs(projectRoot, spec)
  updateWorkbuddyCss(projectRoot, spec)
  updateDesktopFiles(projectRoot, oldBrand, spec)
  updateCliAndClientFiles(projectRoot, oldBrand, spec)

  const logoPath = path.join(projectRoot, "packages", "ui", "src", "components", "logo.tsx")
  writeFileSync(logoPath, renderLogoComponentTsx(spec), "utf8")

  await generateAllBrandIcons(projectRoot, spec)
  await scaffoldH5SharePage(projectRoot, spec)

  // Clean up any stale CLI files in resources so cross-platform builds stay clean
  const resDir = path.join(projectRoot, "packages", "desktop", "resources")
  if (existsSync(resDir)) {
    for (const file of readdirSync(resDir)) {
      if (file.startsWith("opencode-cli")) {
        rmSync(path.join(resDir, file), { force: true })
      }
    }
  }

  return {
    projectRoot,
    previousBrand: oldBrand,
    appliedBrand: spec,
  }
}
