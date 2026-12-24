import { describe, expect, test } from "bun:test"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { spawn } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { allocatePortBlock, createBrandSpec, derivePalette, normalizeSlug } from "../src/brand-spec"
import { renderIcns, renderIco, renderPng } from "../src/icons"
import { applyBrandToProject } from "../src/rebrand"

describe("ai-client-factory", () => {
  test("normalizes slugs and rejects invalid ones", () => {
    expect(normalizeSlug(" Smart_Park AI ")).toBe("smart-park-ai")
    expect(() => normalizeSlug("123-bad")).toThrow()
  })

  test("allocates port block >= 0xc7e0 avoiding existing sibling projects", async () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "factory-ports-"))
    try {
      const sibling = path.join(tmp, "existing-app", "packages", "cli", "src", "services")
      mkdirSync(sibling, { recursive: true })
      writeFileSync(
        path.join(sibling, "service-config.ts"),
        `function channelPort(c: string) { if (c === "latest") return 0xc7e0; return 0xc7e1 }`,
      )
      const block = await allocatePortBlock(undefined, tmp)
      expect(block.mainNum).toBeGreaterThanOrEqual(0xc8e0)
      expect(block.winMain).toBe(0x7000 | (block.mainNum & 0x0fff))
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  test("generates valid PNG, ICO, ICNS headers and derived palette", async () => {
    const spec = await createBrandSpec({
      appName: "测试品牌",
      enName: "Test Brand",
      slug: "test-brand",
      canvasColor: "#0F172A",
      markColor: "#FFFFFF",
      accentColor: "#14B8A6",
      iconShape: "shield",
    })
    expect(derivePalette("#0F172A", "#FFFFFF", "#14B8A6").accent).toBe("#14B8A6")

    const pngs = new Map<number, Buffer>([
      [16, renderPng(spec, 16)],
      [32, renderPng(spec, 32)],
      [64, renderPng(spec, 64)],
      [128, renderPng(spec, 128)],
      [256, renderPng(spec, 256)],
      [512, renderPng(spec, 512)],
      [1024, renderPng(spec, 1024)],
    ])
    expect(pngs.get(16)!.subarray(0, 4).toString("hex")).toBe("89504e47")
    expect(renderIco(pngs).subarray(0, 4).toString("hex")).toBe("00000100")
    expect(renderIcns(pngs).subarray(0, 4).toString("ascii")).toBe("icns")
  })

  test("rebrands fixture project deterministically across brand, ports, identity, tests and H5 page", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "factory-rebrand-"))
    try {
      const files: Record<string, string> = {
        "packages/util/src/brand.ts": `export const BRAND = {
  APP_NAME: "旧品牌",
  EN_NAME: "Old Brand",
  CLI_BIN_NAME: "old-brand",
  CONFIG_DIR_NAME: "old-brand",
  DESKTOP_APP_ID: "ai.oldbrand.desktop",
  DESKTOP_PROTOCOL: "oldbrand",
  METADATA: { developerName: "旧品牌团队" },
} as const`,
        "packages/app/src/styles/workbuddy.css": `:root {\n  --wb-brand: #00c29a;\n  --wb-brand-text: #00614d;\n}\n:root[data-color-scheme="dark"] {\n  --wb-brand: #4cf0ce;\n  --wb-brand-text: #4cf0ce;\n}`,
        "packages/desktop/electron-builder.config.ts": `const legacyDesktopEntry = path.join(packageDir, "resources", "linux", "old-brand-desktop.desktop")
const APP_IDS = { dev: "ai.oldbrand.desktop.dev", beta: "ai.oldbrand.desktop.beta", prod: "ai.oldbrand.desktop" }
artifactName: "old-brand-desktop-\${os}-\${arch}.\${ext}"
nsis: { oneClick: true, },
productName: "旧品牌"`,
        "packages/desktop/electron-builder.config.test.ts": `const channels = [{ channel: "prod", appId: "ai.oldbrand.desktop" }]
entry.endsWith("old-brand-desktop.desktop=/usr/share/applications/old-brand-desktop.desktop")`,
        "packages/desktop/src/main/identity.ts": `const appNames = { prod: "旧品牌" }; const appIDs = { prod: "ai.oldbrand.desktop" }`,
        "packages/desktop/src/main/identity.test.ts": `expect(resolveIdentity("prod", true)).toEqual({ appName: "旧品牌", appID: "ai.oldbrand.desktop" })`,
        "packages/desktop/src/main/service/service-options.test.ts": `path.join("/xdg", "old-brand")`,
        "packages/desktop/package.json": `{"name":"@opencode/desktop","author":{"name":"旧品牌"}}`,
        "packages/cli/package.json": `{"name":"@opencode/cli","bin":{"old-brand":"./bin/opencode.cjs"}}`,
        "packages/cli/src/services/service-config.ts": `function channelPort(channel: string) {\n  if (channel === "latest") return 0xc3e0\n  return 0xc3e1\n}`,
        "packages/client/src/service-probe.ts": `return join(homedir(), ".local", "state", "old-brand", "service.json")`,
        "packages/client/test/service-fallback.test.ts": `expect(fallback()).toBe(join(homedir(), ".local", "state", "old-brand", "service.json"))`,
        "packages/ui/src/components/logo.tsx": `old logo`,
        "packages/core/src/session/runner/prompt/system.txt": `Old first line\nSecond line`,
        "packages/app/public/keep": "ok",
        "packages/desktop/resources/linux/old-brand-desktop.desktop": "old",
      }
      for (const [rel, content] of Object.entries(files)) {
        const full = path.join(root, rel)
        mkdirSync(path.dirname(full), { recursive: true })
        writeFileSync(full, content, "utf8")
      }

      const spec = await createBrandSpec({
        appName: "智慧园区助手",
        enName: "Smart Park AI",
        slug: "smart-park-ai",
        iconShape: "hex",
        preferredPortHex: "0xc9e0",
      })
      await applyBrandToProject(root, spec)

      expect(readFileSync(path.join(root, "packages/util/src/brand.ts"), "utf8")).toContain('"智慧园区助手"')
      expect(readFileSync(path.join(root, "packages/client/src/service-probe.ts"), "utf8")).toContain('"smart-park-ai"')
      expect(readFileSync(path.join(root, "packages/cli/src/services/service-config.ts"), "utf8")).toContain("0xc9e0")
      expect(readFileSync(path.join(root, "packages/desktop/electron-builder.config.ts"), "utf8")).toContain(
        "allowToChangeInstallationDirectory: true",
      )
      expect(existsSync(path.join(root, "packages/desktop/icons/prod/icon.ico"))).toBe(true)
      expect(existsSync(path.join(root, "packages/app/public/h5/index.html"))).toBe(true)
      expect(readFileSync(path.join(root, "packages/app/public/h5/index.html"), "utf8")).toContain("智慧园区助手")
      expect(existsSync(path.join(root, "packages/desktop/resources/linux/smart-park-ai-desktop.desktop"))).toBe(true)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  test("MCP stdio server responds to initialize, tools/list, and factory_plan_brand", async () => {
    const mcpPath = path.resolve(import.meta.dirname, "..", "src", "mcp.ts")
    const child = spawn(process.execPath, ["run", mcpPath], { stdio: ["pipe", "pipe", "pipe"] })

    const responses: Array<Record<string, unknown>> = []
    let out = ""
    child.stdout.on("data", (chunk) => {
      out += chunk.toString("utf8")
      const lines = out.split("\n")
      out = lines.pop() ?? ""
      for (const line of lines) {
        if (line.trim()) responses.push(JSON.parse(line))
      }
    })

    const send = (obj: Record<string, unknown>) => child.stdin.write(JSON.stringify(obj) + "\n")
    send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} })
    send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
    send({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "factory_plan_brand",
        arguments: { appName: "测试云桌面", enName: "Test Cloud AI", slug: "test-cloud-ai", iconShape: "orbit" },
      },
    })

    for (let i = 0; i < 40 && responses.length < 3; i++) {
      await new Promise((r) => setTimeout(r, 50))
    }
    child.kill()

    expect(responses.length).toBe(3)
    expect((responses[0].result as { serverInfo: { name: string } }).serverInfo.name).toBe("ai-client-factory")
    expect((responses[1].result as { tools: unknown[] }).tools.length).toBe(5)
    const planText = ((responses[2].result as { content: Array<{ text: string }> }).content[0] ?? { text: "" }).text
    expect(JSON.parse(planText).slug).toBe("test-cloud-ai")
  })
})
