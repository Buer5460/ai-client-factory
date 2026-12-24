#!/usr/bin/env bun
import { createBrandSpec, type IconShape } from "./brand-spec"
import { buildWindowsInstaller } from "./build-win"
import { createBrandedProject } from "./project"
import { applyBrandToProject } from "./rebrand"
import { verifyProjectAndInstaller } from "./verify-win"

interface JsonRpcRequest {
  jsonrpc: "2.0"
  id?: string | number | null
  method: string
  params?: Record<string, unknown>
}

const TOOLS = [
  {
    name: "factory_plan_brand",
    description:
      "Validate brand identity (appName, enName, slug, appId, colors, iconShape) and allocate a non-conflicting service port block (0xc7e0+) by scanning existing projects and active ports.",
    inputSchema: {
      type: "object",
      properties: {
        appName: { type: "string", description: "Chinese/display app name, e.g. '智慧园区助手'" },
        enName: { type: "string", description: "English app name, e.g. 'Smart Park AI'" },
        slug: { type: "string", description: "Lowercase CLI/config slug, e.g. 'smart-park-ai'" },
        description: { type: "string" },
        developerName: { type: "string" },
        appId: { type: "string" },
        protocol: { type: "string" },
        canvasColor: { type: "string", description: "#RRGGBB background color for app icon" },
        markColor: { type: "string", description: "#RRGGBB foreground color for app icon" },
        accentColor: { type: "string", description: "#RRGGBB theme accent color" },
        iconShape: {
          type: "string",
          enum: ["monogram", "diamond", "shield", "spark", "layers", "orbit", "pulse", "hex"],
        },
        preferredPortHex: { type: "string" },
        workspaceScanRoot: { type: "string" },
      },
      required: ["appName", "enName", "slug"],
    },
  },
  {
    name: "factory_create_project",
    description:
      "Clone the clean AI desktop + Web(H5) template into a new isolated directory, apply all brand/port/AppID/theme/Logo/icon/H5 customizations deterministically, and optionally install dependencies.",
    inputSchema: {
      type: "object",
      properties: {
        targetDir: { type: "string", description: "Empty target directory path (prefer ASCII path)" },
        templateSource: { type: "string", description: "GitHub URL or local template path (optional)" },
        appName: { type: "string" },
        enName: { type: "string" },
        slug: { type: "string" },
        description: { type: "string" },
        developerName: { type: "string" },
        appId: { type: "string" },
        protocol: { type: "string" },
        canvasColor: { type: "string" },
        markColor: { type: "string" },
        accentColor: { type: "string" },
        iconShape: {
          type: "string",
          enum: ["monogram", "diamond", "shield", "spark", "layers", "orbit", "pulse", "hex"],
        },
        preferredPortHex: { type: "string" },
        runInstall: { type: "boolean", description: "Run bun install after scaffolding (default false)" },
      },
      required: ["targetDir", "appName", "enName", "slug"],
    },
  },
  {
    name: "factory_rebrand_project",
    description:
      "Re-apply brand identity, icons, theme colors, SVG Logo, and H5 share page onto an existing cloned template project.",
    inputSchema: {
      type: "object",
      properties: {
        projectRoot: { type: "string" },
        appName: { type: "string" },
        enName: { type: "string" },
        slug: { type: "string" },
        description: { type: "string" },
        developerName: { type: "string" },
        appId: { type: "string" },
        protocol: { type: "string" },
        canvasColor: { type: "string" },
        markColor: { type: "string" },
        accentColor: { type: "string" },
        iconShape: {
          type: "string",
          enum: ["monogram", "diamond", "shield", "spark", "layers", "orbit", "pulse", "hex"],
        },
        preferredPortHex: { type: "string" },
      },
      required: ["projectRoot", "appName", "enName", "slug"],
    },
  },
  {
    name: "factory_build_installer",
    description:
      "Build Windows CLI + Desktop + NSIS .exe installer using non-C TEMP/TMP and ASCII bun.exe safeguards for Chinese Windows usernames.",
    inputSchema: {
      type: "object",
      properties: {
        projectRoot: { type: "string" },
        version: { type: "string", description: "Semver version, e.g. '1.0.0'" },
        channel: { type: "string", enum: ["prod", "beta", "dev"] },
        tempRoot: { type: "string" },
        skipInstall: { type: "boolean" },
      },
      required: ["projectRoot"],
    },
  },
  {
    name: "factory_verify_installer",
    description:
      "Run desktop typecheck, packaging/identity/service contract tests, and optional Windows NSIS silent install (/S /D=...) + uninstall (/S) verification.",
    inputSchema: {
      type: "object",
      properties: {
        projectRoot: { type: "string" },
        exePath: { type: "string" },
        installDir: { type: "string" },
      },
      required: ["projectRoot"],
    },
  },
] as const

async function handleToolCall(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "factory_plan_brand": {
      const spec = await createBrandSpec({
        appName: String(args.appName ?? ""),
        enName: String(args.enName ?? ""),
        slug: String(args.slug ?? ""),
        description: args.description ? String(args.description) : undefined,
        developerName: args.developerName ? String(args.developerName) : undefined,
        appId: args.appId ? String(args.appId) : undefined,
        protocol: args.protocol ? String(args.protocol) : undefined,
        canvasColor: args.canvasColor ? String(args.canvasColor) : undefined,
        markColor: args.markColor ? String(args.markColor) : undefined,
        accentColor: args.accentColor ? String(args.accentColor) : undefined,
        iconShape: args.iconShape ? (String(args.iconShape) as IconShape) : undefined,
        preferredPortHex: args.preferredPortHex ? String(args.preferredPortHex) : undefined,
        workspaceScanRoot: args.workspaceScanRoot ? String(args.workspaceScanRoot) : undefined,
      })
      return spec
    }
    case "factory_create_project": {
      return await createBrandedProject({
        targetDir: String(args.targetDir ?? ""),
        templateSource: args.templateSource ? String(args.templateSource) : undefined,
        appName: String(args.appName ?? ""),
        enName: String(args.enName ?? ""),
        slug: String(args.slug ?? ""),
        description: args.description ? String(args.description) : undefined,
        developerName: args.developerName ? String(args.developerName) : undefined,
        appId: args.appId ? String(args.appId) : undefined,
        protocol: args.protocol ? String(args.protocol) : undefined,
        canvasColor: args.canvasColor ? String(args.canvasColor) : undefined,
        markColor: args.markColor ? String(args.markColor) : undefined,
        accentColor: args.accentColor ? String(args.accentColor) : undefined,
        iconShape: args.iconShape ? (String(args.iconShape) as IconShape) : undefined,
        preferredPortHex: args.preferredPortHex ? String(args.preferredPortHex) : undefined,
        runInstall: Boolean(args.runInstall),
      })
    }
    case "factory_rebrand_project": {
      const projectRoot = String(args.projectRoot ?? "")
      const spec = await createBrandSpec({
        appName: String(args.appName ?? ""),
        enName: String(args.enName ?? ""),
        slug: String(args.slug ?? ""),
        description: args.description ? String(args.description) : undefined,
        developerName: args.developerName ? String(args.developerName) : undefined,
        appId: args.appId ? String(args.appId) : undefined,
        protocol: args.protocol ? String(args.protocol) : undefined,
        canvasColor: args.canvasColor ? String(args.canvasColor) : undefined,
        markColor: args.markColor ? String(args.markColor) : undefined,
        accentColor: args.accentColor ? String(args.accentColor) : undefined,
        iconShape: args.iconShape ? (String(args.iconShape) as IconShape) : undefined,
        preferredPortHex: args.preferredPortHex ? String(args.preferredPortHex) : undefined,
      })
      return await applyBrandToProject(projectRoot, spec)
    }
    case "factory_build_installer": {
      return await buildWindowsInstaller({
        projectRoot: String(args.projectRoot ?? ""),
        version: args.version ? String(args.version) : undefined,
        channel: (args.channel as "prod" | "beta" | "dev" | undefined) ?? "prod",
        tempRoot: args.tempRoot ? String(args.tempRoot) : undefined,
        skipInstall: Boolean(args.skipInstall),
      })
    }
    case "factory_verify_installer": {
      return await verifyProjectAndInstaller({
        projectRoot: String(args.projectRoot ?? ""),
        exePath: args.exePath ? String(args.exePath) : undefined,
        installDir: args.installDir ? String(args.installDir) : undefined,
      })
    }
    default:
      throw new Error(`Unknown tool: ${name}`)
  }
}

let useContentLength = false

function sendMessage(msg: Record<string, unknown>) {
  const payload = JSON.stringify(msg)
  if (useContentLength) {
    const bytes = Buffer.byteLength(payload, "utf8")
    process.stdout.write(`Content-Length: ${bytes}\r\n\r\n${payload}`)
    return
  }
  process.stdout.write(`${payload}\n`)
}

async function handleRequest(req: JsonRpcRequest) {
  if (req.id === undefined) return

  try {
    switch (req.method) {
      case "initialize":
        sendMessage({
          jsonrpc: "2.0",
          id: req.id,
          result: {
            protocolVersion: "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: "ai-client-factory", version: "1.0.0" },
          },
        })
        return
      case "ping":
        sendMessage({ jsonrpc: "2.0", id: req.id, result: {} })
        return
      case "tools/list":
        sendMessage({ jsonrpc: "2.0", id: req.id, result: { tools: TOOLS } })
        return
      case "tools/call": {
        const params = req.params ?? {}
        const name = String(params.name ?? "")
        const args = (params.arguments as Record<string, unknown> | undefined) ?? {}
        const out = await handleToolCall(name, args)
        sendMessage({
          jsonrpc: "2.0",
          id: req.id,
          result: {
            content: [{ type: "text", text: JSON.stringify(out, null, 2) }],
          },
        })
        return
      }
      default:
        sendMessage({
          jsonrpc: "2.0",
          id: req.id,
          error: { code: -32601, message: `Method not found: ${req.method}` },
        })
    }
  } catch (err) {
    sendMessage({
      jsonrpc: "2.0",
      id: req.id,
      error: {
        code: -32000,
        message: err instanceof Error ? err.message : String(err),
      },
    })
  }
}

let buffer = Buffer.alloc(0)

async function pumpBuffer() {
  while (buffer.length > 0) {
    const str = buffer.toString("utf8")
    if (str.startsWith("Content-Length:")) {
      useContentLength = true
      const headerEnd = buffer.indexOf("\r\n\r\n")
      if (headerEnd === -1) return
      const headerText = buffer.subarray(0, headerEnd).toString("utf8")
      const match = headerText.match(/Content-Length:\s*(\d+)/i)
      if (!match) {
        buffer = buffer.subarray(headerEnd + 4)
        continue
      }
      const len = Number.parseInt(match[1], 10)
      const bodyStart = headerEnd + 4
      if (buffer.length < bodyStart + len) return
      const body = buffer.subarray(bodyStart, bodyStart + len).toString("utf8")
      buffer = buffer.subarray(bodyStart + len)
      const req = JSON.parse(body) as JsonRpcRequest
      await handleRequest(req)
      continue
    }

    const nl = buffer.indexOf("\n")
    if (nl === -1) return
    const line = buffer.subarray(0, nl).toString("utf8").trim()
    buffer = buffer.subarray(nl + 1)
    if (!line) continue
    const req = JSON.parse(line) as JsonRpcRequest
    await handleRequest(req)
  }
}

process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, typeof chunk === "string" ? Buffer.from(chunk) : chunk])
  void pumpBuffer()
})
