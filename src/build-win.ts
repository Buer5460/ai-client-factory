import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { spawnSync } from "node:child_process"

export interface BuildWindowsOptions {
  readonly projectRoot: string
  readonly version?: string
  readonly channel?: "prod" | "beta" | "dev"
  readonly tempRoot?: string
  readonly skipInstall?: boolean
}

export interface BuildWindowsResult {
  readonly exePath: string
  readonly cliPath: string
  readonly version: string
}

function runCommand(cmd: string, args: string[], cwd: string, env: Record<string, string>) {
  const result = spawnSync(cmd, args, {
    cwd,
    env,
    stdio: "pipe",
    encoding: "utf8",
  })
  if (result.status !== 0) {
    throw new Error(
      `Command failed (${cmd} ${args.join(" ")} in ${cwd}, exit ${result.status}):\n${result.stdout ?? ""}\n${result.stderr ?? ""}`,
    )
  }
  return result.stdout ?? ""
}

function bumpPackageVersions(projectRoot: string, version: string) {
  for (const rel of ["packages/cli/package.json", "packages/desktop/package.json"]) {
    const file = path.join(projectRoot, rel)
    if (!existsSync(file)) continue
    const pkg = Bun.file(file)
    // Synchronous write keeps build deterministic
    const data = JSON.parse(require("node:fs").readFileSync(file, "utf8"))
    data.version = version
    require("node:fs").writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8")
    void pkg
  }
}

function ensureAsciiTempDir(tempRoot?: string): string {
  const candidate = tempRoot?.trim() || (existsSync("G:\\") ? "G:\\Temp\\User\\1\\opencode" : path.join(os.tmpdir(), "ai-factory-tmp"))
  mkdirSync(candidate, { recursive: true })
  return candidate
}

function ensureAsciiBunExe(tempDir: string): string | undefined {
  if (!/[^\x00-\x7F]/.test(process.execPath)) return undefined
  const cacheDir = path.join(tempDir, "bun-ascii")
  mkdirSync(cacheDir, { recursive: true })
  const dest = path.join(cacheDir, process.platform === "win32" ? "bun.exe" : "bun")
  if (!existsSync(dest)) copyFileSync(process.execPath, dest)
  return dest
}

export async function buildWindowsInstaller(opts: BuildWindowsOptions): Promise<BuildWindowsResult> {
  const projectRoot = path.resolve(opts.projectRoot)
  const version = opts.version ?? "1.0.0"
  const channel = opts.channel ?? "prod"
  const tempDir = ensureAsciiTempDir(opts.tempRoot)
  const asciiBun = ensureAsciiBunExe(tempDir)
  const bunBin = asciiBun ?? process.execPath

  const env: Record<string, string> = {
    ...Object.fromEntries(Object.entries(process.env).filter((kv): kv is [string, string] => kv[1] !== undefined)),
    TEMP: tempDir,
    TMP: tempDir,
    OPENCODE_CHANNEL: channel,
    OPENCODE_VERSION: version,
    OPENCODE_TARGET: "windows-x64",
    ...(asciiBun ? { BUN_COMPILE_EXECUTABLE: asciiBun } : {}),
  }

  bumpPackageVersions(projectRoot, version)

  if (!opts.skipInstall && !existsSync(path.join(projectRoot, "node_modules"))) {
    runCommand(bunBin, ["install", "--frozen-lockfile"], projectRoot, env)
  }

  const cliPkgDir = path.join(projectRoot, "packages", "cli")
  const asciiCliOut = path.join(tempDir, `cli-out-${path.basename(projectRoot)}`)
  rmSync(asciiCliOut, { recursive: true, force: true })
  runCommand(bunBin, ["run", "build", "--", "--single", `--outdir=${asciiCliOut}`], cliPkgDir, env)

  const targetCliDir = path.join(projectRoot, "packages", "cli", "dist")
  rmSync(targetCliDir, { recursive: true, force: true })
  mkdirSync(targetCliDir, { recursive: true })
  const builtCliFolder = readdirSync(asciiCliOut).find((d) => d.startsWith("cli-windows-x64"))
  if (!builtCliFolder) throw new Error(`Missing built CLI folder in ${asciiCliOut}`)
  require("node:fs").cpSync(path.join(asciiCliOut, builtCliFolder), path.join(targetCliDir, builtCliFolder), {
    recursive: true,
  })

  const desktopDir = path.join(projectRoot, "packages", "desktop")
  runCommand(bunBin, ["run", "build"], desktopDir, env)

  const bunxCmd = process.platform === "win32" ? "bunx.exe" : "bunx"
  runCommand(
    existsSync(path.join(path.dirname(process.execPath), bunxCmd))
      ? path.join(path.dirname(process.execPath), bunxCmd)
      : "bunx",
    ["electron-builder", "--win", "--x64", "--publish", "never", "--config", "electron-builder.config.ts"],
    desktopDir,
    env,
  )

  const distDir = path.join(desktopDir, "dist")
  const exeName = readdirSync(distDir).find((f: string) => f.endsWith("-win-x64.exe"))
  if (!exeName) throw new Error(`Missing -win-x64.exe installer in ${distDir}`)

  const cliBin = readdirSync(path.join(targetCliDir, builtCliFolder, "bin")).find((f: string) => f.endsWith(".exe")) ?? ""
  return {
    exePath: path.join(distDir, exeName),
    cliPath: path.join(targetCliDir, builtCliFolder, "bin", cliBin),
    version,
  }
}
