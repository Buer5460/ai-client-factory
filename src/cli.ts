#!/usr/bin/env bun
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { createBrandSpec, type IconShape } from "./brand-spec"
import { buildWindowsInstaller } from "./build-win"
import { createBrandedProject } from "./project"
import { applyBrandToProject } from "./rebrand"
import { verifyProjectAndInstaller } from "./verify-win"

function parseFlags(argv: string[]) {
  const flags = new Map<string, string | boolean>()
  const positional: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith("--")) {
      positional.push(arg)
      continue
    }
    const eq = arg.indexOf("=")
    if (eq !== -1) {
      flags.set(arg.slice(2, eq), arg.slice(eq + 1))
      continue
    }
    const next = argv[i + 1]
    if (next && !next.startsWith("--")) {
      flags.set(arg.slice(2), next)
      i++
    } else {
      flags.set(arg.slice(2), true)
    }
  }
  return { flags, positional }
}

function strFlag(flags: Map<string, string | boolean>, key: string): string | undefined {
  const val = flags.get(key)
  return typeof val === "string" ? val : undefined
}

function reqFlag(flags: Map<string, string | boolean>, key: string): string {
  const val = strFlag(flags, key)
  if (!val) throw new Error(`Missing required flag --${key}`)
  return val
}

function installLocalIntegrations(factoryRoot: string, githubRepo?: string) {
  const home = os.homedir()
  const skillSrc = path.join(factoryRoot, "SKILL.md")
  const targets = [
    path.join(home, ".agents", "skills", "ai-client-factory"),
    path.join(home, ".workbuddy", "skills", "ai-client-factory"),
  ]
  for (const dir of targets) {
    mkdirSync(dir, { recursive: true })
    cpSync(skillSrc, path.join(dir, "SKILL.md"))
  }

  const mcpCommand = githubRepo ? "bunx" : "bun"
  const mcpArgs = githubRepo ? [`github:${githubRepo}`, "mcp"] : [path.join(factoryRoot, "src", "mcp.ts")]

  const wbMcpPath = path.join(home, ".workbuddy", "mcp.json")
  if (existsSync(wbMcpPath)) {
    const wb = JSON.parse(readFileSync(wbMcpPath, "utf8"))
    wb.mcpServers = wb.mcpServers ?? {}
    wb.mcpServers["ai-client-factory"] = { command: mcpCommand, args: mcpArgs }
    writeFileSync(wbMcpPath, JSON.stringify(wb, null, 2) + "\n", "utf8")
  }

  const ocPath = path.join(home, ".config", "opencode", "opencode.json")
  if (existsSync(ocPath)) {
    const oc = JSON.parse(readFileSync(ocPath, "utf8"))
    oc.mcp = oc.mcp ?? {}
    oc.mcp["ai-client-factory"] = {
      type: "local",
      command: [mcpCommand, ...mcpArgs],
      enabled: true,
    }
    writeFileSync(ocPath, JSON.stringify(oc, null, 2) + "\n", "utf8")
  }

  return { skillsInstalled: targets, mcpRegistered: [wbMcpPath, ocPath].filter((p) => existsSync(p)) }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  const { flags } = parseFlags(rest)

  switch (cmd) {
    case "plan": {
      const spec = await createBrandSpec({
        appName: reqFlag(flags, "name"),
        enName: strFlag(flags, "en") ?? reqFlag(flags, "slug"),
        slug: reqFlag(flags, "slug"),
        description: strFlag(flags, "desc"),
        developerName: strFlag(flags, "dev"),
        appId: strFlag(flags, "app-id"),
        protocol: strFlag(flags, "protocol"),
        canvasColor: strFlag(flags, "canvas"),
        markColor: strFlag(flags, "mark"),
        accentColor: strFlag(flags, "accent"),
        iconShape: strFlag(flags, "shape") as IconShape | undefined,
        preferredPortHex: strFlag(flags, "port"),
        workspaceScanRoot: strFlag(flags, "scan-root"),
      })
      console.log(JSON.stringify(spec, null, 2))
      return
    }
    case "create": {
      const out = await createBrandedProject({
        targetDir: reqFlag(flags, "target"),
        templateSource: strFlag(flags, "template"),
        appName: reqFlag(flags, "name"),
        enName: strFlag(flags, "en") ?? reqFlag(flags, "slug"),
        slug: reqFlag(flags, "slug"),
        description: strFlag(flags, "desc"),
        developerName: strFlag(flags, "dev"),
        appId: strFlag(flags, "app-id"),
        protocol: strFlag(flags, "protocol"),
        canvasColor: strFlag(flags, "canvas"),
        markColor: strFlag(flags, "mark"),
        accentColor: strFlag(flags, "accent"),
        iconShape: strFlag(flags, "shape") as IconShape | undefined,
        preferredPortHex: strFlag(flags, "port"),
        runInstall: Boolean(flags.get("install")),
      })
      console.log(JSON.stringify(out, null, 2))
      return
    }
    case "rebrand": {
      const projectRoot = reqFlag(flags, "project")
      const spec = await createBrandSpec({
        appName: reqFlag(flags, "name"),
        enName: strFlag(flags, "en") ?? reqFlag(flags, "slug"),
        slug: reqFlag(flags, "slug"),
        description: strFlag(flags, "desc"),
        developerName: strFlag(flags, "dev"),
        appId: strFlag(flags, "app-id"),
        protocol: strFlag(flags, "protocol"),
        canvasColor: strFlag(flags, "canvas"),
        markColor: strFlag(flags, "mark"),
        accentColor: strFlag(flags, "accent"),
        iconShape: strFlag(flags, "shape") as IconShape | undefined,
        preferredPortHex: strFlag(flags, "port"),
      })
      console.log(JSON.stringify(await applyBrandToProject(projectRoot, spec), null, 2))
      return
    }
    case "build": {
      const out = await buildWindowsInstaller({
        projectRoot: reqFlag(flags, "project"),
        version: strFlag(flags, "version"),
        channel: (strFlag(flags, "channel") as "prod" | "beta" | "dev" | undefined) ?? "prod",
        tempRoot: strFlag(flags, "temp"),
        skipInstall: Boolean(flags.get("skip-install")),
      })
      console.log(JSON.stringify(out, null, 2))
      return
    }
    case "verify": {
      const out = await verifyProjectAndInstaller({
        projectRoot: reqFlag(flags, "project"),
        exePath: strFlag(flags, "exe"),
        installDir: strFlag(flags, "install-dir"),
      })
      console.log(JSON.stringify(out, null, 2))
      return
    }
    case "install-local": {
      const factoryRoot = path.resolve(import.meta.dirname, "..")
      console.log(JSON.stringify(installLocalIntegrations(factoryRoot, strFlag(flags, "github")), null, 2))
      return
    }
    case "mcp": {
      await import("./mcp")
      return
    }
    default:
      console.log(
        "Usage: ai-client-factory <plan|create|rebrand|build|verify|install-local|mcp> [--name ... --slug ...]",
      )
  }
}

if (import.meta.main) {
  await main()
}
