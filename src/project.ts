import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import { createBrandSpec, type BrandPlanInput, type BrandSpec } from "./brand-spec"
import { applyBrandToProject } from "./rebrand"

export const DEFAULT_TEMPLATE_REPO =
  process.env.AI_CLIENT_TEMPLATE_REPO || "https://github.com/Buer5460/ai-desktop-template.git"

export interface CreateProjectOptions extends BrandPlanInput {
  readonly targetDir: string
  readonly templateSource?: string
  readonly runInstall?: boolean
}

function copyLocalTemplate(src: string, dst: string) {
  const skip = new Set(["node_modules", "dist", "out", ".git", ".turbo", ".cache", "android", ".gradle", "build"])
  cpSync(src, dst, {
    recursive: true,
    filter: (entry) => {
      const rel = path.relative(src, entry)
      if (!rel) return true
      const first = rel.split(path.sep)[0]
      if (skip.has(first)) return false
      const base = path.basename(entry)
      if (/\.(exe|apk|dmg|zip|bat)$/i.test(base)) return false
      if (/^screenshot.*\.png$/i.test(base)) return false
      if (base === "REPORT.md" || base === "PLAN.md" || base === "HANDOFF.md") return false
      return true
    },
  })
}

function cloneGitHubTemplate(repoUrl: string, dst: string) {
  const res = spawnSync("git", ["clone", "--depth", "1", repoUrl, dst], { encoding: "utf8", stdio: "pipe" })
  if (res.status !== 0) {
    throw new Error(`git clone failed for ${repoUrl}:\n${res.stdout}\n${res.stderr}`)
  }
  rmSync(path.join(dst, ".git"), { recursive: true, force: true })
}

export async function createBrandedProject(opts: CreateProjectOptions): Promise<{
  readonly targetDir: string
  readonly templateSource: string
  readonly brand: BrandSpec
}> {
  const targetDir = path.resolve(opts.targetDir)
  if (existsSync(targetDir)) {
    const entries = require("node:fs").readdirSync(targetDir)
    if (entries.length > 0) {
      throw new Error(`Target directory is not empty: ${targetDir}. Choose a fresh directory so existing projects stay isolated.`)
    }
  }

  const siblingTemplate = path.resolve(import.meta.dirname, "..", "..", "ai-desktop-template")
  const source =
    opts.templateSource?.trim() ||
    (existsSync(siblingTemplate) ? siblingTemplate : DEFAULT_TEMPLATE_REPO)

  mkdirSync(path.dirname(targetDir), { recursive: true })
  if (/^https?:\/\/|^git@|^gh:/i.test(source)) {
    cloneGitHubTemplate(source, targetDir)
  } else {
    const resolvedSrc = path.resolve(source)
    if (!existsSync(resolvedSrc)) {
      throw new Error(`Template source does not exist: ${resolvedSrc}`)
    }
    copyLocalTemplate(resolvedSrc, targetDir)
  }

  const spec = await createBrandSpec({
    ...opts,
    workspaceScanRoot: opts.workspaceScanRoot ?? path.dirname(targetDir),
  })
  await applyBrandToProject(targetDir, spec)

  if (opts.runInstall) {
    const tempDir = existsSync("G:\\") ? "G:\\Temp\\User\\1\\opencode" : undefined
    const env = {
      ...process.env,
      ...(tempDir ? { TEMP: tempDir, TMP: tempDir } : {}),
    }
    const res = spawnSync(process.execPath, ["install", "--frozen-lockfile"], {
      cwd: targetDir,
      env,
      encoding: "utf8",
      stdio: "pipe",
    })
    if (res.status !== 0) {
      throw new Error(`bun install failed in ${targetDir}:\n${res.stdout}\n${res.stderr}`)
    }
  }

  return { targetDir, templateSource: source, brand: spec }
}
