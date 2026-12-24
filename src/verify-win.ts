import { existsSync, mkdirSync, rmSync } from "node:fs"
import path from "node:path"
import { spawnSync } from "node:child_process"
import os from "node:os"

export interface VerifyOptions {
  readonly projectRoot: string
  readonly exePath?: string
  readonly installDir?: string
}

export interface VerifyResult {
  readonly desktopTypecheck: "pass"
  readonly desktopTests: "pass"
  readonly clientTests: "pass"
  readonly installExitCode: number | null
  readonly uninstallExitCode: number | null
  readonly installedFilesVerified: boolean
}

function runChecked(cmd: string, args: string[], cwd: string) {
  const res = spawnSync(cmd, args, { cwd, encoding: "utf8", stdio: "pipe" })
  if (res.status !== 0) {
    throw new Error(`Verification step failed: ${cmd} ${args.join(" ")}\n${res.stdout}\n${res.stderr}`)
  }
  return res.stdout ?? ""
}

export async function verifyProjectAndInstaller(opts: VerifyOptions): Promise<VerifyResult> {
  const projectRoot = path.resolve(opts.projectRoot)
  const bunBin = process.execPath

  const desktopDir = path.join(projectRoot, "packages", "desktop")
  runChecked(bunBin, ["typecheck"], desktopDir)
  runChecked(
    bunBin,
    ["test", "electron-builder.config.test.ts", "src/main/identity.test.ts", "src/main/service/service-options.test.ts"],
    desktopDir,
  )

  const clientDir = path.join(projectRoot, "packages", "client")
  runChecked(bunBin, ["test", "test/service-fallback.test.ts"], clientDir)

  if (!opts.exePath) {
    return {
      desktopTypecheck: "pass",
      desktopTests: "pass",
      clientTests: "pass",
      installExitCode: null,
      uninstallExitCode: null,
      installedFilesVerified: false,
    }
  }

  if (process.platform !== "win32") {
    throw new Error("Silent NSIS .exe install/uninstall verification requires Windows.")
  }

  const exePath = path.resolve(opts.exePath)
  if (!existsSync(exePath)) throw new Error(`Installer not found: ${exePath}`)

  const testInstallDir =
    opts.installDir?.trim() ||
    (existsSync("G:\\")
      ? `G:\\Temp\\User\\1\\opencode\\verify-install-${Date.now()}`
      : path.join(os.tmpdir(), `verify-install-${Date.now()}`))

  rmSync(testInstallDir, { recursive: true, force: true })
  mkdirSync(path.dirname(testInstallDir), { recursive: true })

  const install = spawnSync(exePath, ["/S", `/D=${testInstallDir}`], { encoding: "utf8" })
  if (install.status !== 0) {
    throw new Error(`Silent NSIS install failed with exit code ${install.status}`)
  }

  const hasResources = existsSync(path.join(testInstallDir, "resources", "opencode-cli.exe"))
  const uninstaller = require("node:fs")
    .readdirSync(testInstallDir)
    .find((f: string) => /^Uninstall.*\.exe$/i.test(f))
  if (!hasResources || !uninstaller) {
    throw new Error(`Installed directory missing expected files at ${testInstallDir}`)
  }

  const uninstall = spawnSync(path.join(testInstallDir, uninstaller), ["/S"], { encoding: "utf8" })
  rmSync(testInstallDir, { recursive: true, force: true })
  if (uninstall.status !== 0) {
    throw new Error(`Silent NSIS uninstall failed with exit code ${uninstall.status}`)
  }

  return {
    desktopTypecheck: "pass",
    desktopTests: "pass",
    clientTests: "pass",
    installExitCode: install.status,
    uninstallExitCode: uninstall.status,
    installedFilesVerified: true,
  }
}
