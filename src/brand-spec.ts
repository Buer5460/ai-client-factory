import { existsSync, readdirSync, readFileSync } from "node:fs"
import { createServer } from "node:net"
import path from "node:path"

export type IconShape = "monogram" | "diamond" | "shield" | "spark" | "layers" | "orbit" | "pulse" | "hex"

export interface BrandPlanInput {
  readonly appName: string
  readonly enName: string
  readonly slug: string
  readonly description?: string
  readonly developerName?: string
  readonly appId?: string
  readonly protocol?: string
  readonly canvasColor?: string
  readonly markColor?: string
  readonly accentColor?: string
  readonly iconShape?: IconShape
  readonly preferredPortHex?: string
  readonly workspaceScanRoot?: string
}

export interface BrandSpec {
  readonly appName: string
  readonly enName: string
  readonly slug: string
  readonly description: string
  readonly developerName: string
  readonly appId: string
  readonly protocol: string
  readonly colors: {
    readonly canvas: string
    readonly mark: string
    readonly accent: string
    readonly hover: string
    readonly active: string
    readonly soft: string
    readonly border: string
    readonly text: string
    readonly darkBrand: string
    readonly darkSoft: string
    readonly darkBorder: string
  }
  readonly iconShape: IconShape
  readonly portBlock: {
    readonly mainHex: string
    readonly localHex: string
    readonly mainNum: number
    readonly localNum: number
    readonly winMain: number
    readonly winLocal: number
  }
}

const RESERVED_PORT_BLOCKS = new Set([0xc0de, 0xc1e0, 0xc2e0, 0xc3e0, 0xc4e0, 0xc5e0, 0xc6e0])

export function normalizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
  if (!cleaned || !/^[a-z][a-z0-9-]{1,38}$/.test(cleaned)) {
    throw new Error(
      `Invalid slug "${raw}". Use 2-39 lowercase ASCII letters, digits, or hyphens starting with a letter (e.g. "smart-park-ai").`,
    )
  }
  return cleaned
}

export function normalizeHexColor(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback
  const trimmed = raw.trim()
  if (!/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    throw new Error(`Invalid hex color "${raw}". Expected #RRGGBB format (e.g. "#0F172A").`)
  }
  return trimmed.toUpperCase()
}

function parseHexRgb(hex: string): [number, number, number] {
  const h = hex.slice(1)
  return [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)]
}

function toHexRgb(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  )
}

function mixHex(a: string, b: string, weightA: number): string {
  const [ar, ag, ab] = parseHexRgb(a)
  const [br, bg, bb] = parseHexRgb(b)
  const w = Math.max(0, Math.min(1, weightA))
  return toHexRgb(ar * w + br * (1 - w), ag * w + bg * (1 - w), ab * w + bb * (1 - w))
}

export function derivePalette(canvas: string, mark: string, accent: string) {
  return {
    canvas,
    mark,
    accent,
    hover: mixHex(accent, "#FFFFFF", 0.85),
    active: mixHex(accent, "#000000", 0.78),
    soft: mixHex(accent, "#FFFFFF", 0.14),
    border: mixHex(accent, "#FFFFFF", 0.42),
    text: mixHex(accent, "#000000", 0.56),
    darkBrand: mixHex(accent, "#FFFFFF", 0.72),
    darkSoft: mixHex(accent, "#0F1715", 0.16),
    darkBorder: mixHex(accent, "#0F1715", 0.45),
  }
}

export function scanUsedPortBlocks(scanRoot?: string): Set<number> {
  const used = new Set(RESERVED_PORT_BLOCKS)
  if (!scanRoot || !existsSync(scanRoot)) return used

  for (const entry of readdirSync(scanRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const cfg = path.join(scanRoot, entry.name, "packages", "cli", "src", "services", "service-config.ts")
    if (!existsSync(cfg)) continue
    const content = readFileSync(cfg, "utf8")
    for (const match of content.matchAll(/return\s+0x([0-9a-fA-F]{4})/g)) {
      const parsed = Number.parseInt(match[1], 16)
      if (parsed >= 0xc000 && parsed <= 0xcfe0) {
        used.add(parsed & 0xfff0)
      }
    }
  }
  return used
}

async function isPortFree(port: number): Promise<boolean> {
  return await new Promise((resolve) => {
    const srv = createServer()
    srv.unref()
    srv.on("error", () => resolve(false))
    srv.listen(port, "127.0.0.1", () => {
      srv.close(() => resolve(true))
    })
  })
}

export async function allocatePortBlock(preferredHex?: string, scanRoot?: string) {
  const used = scanUsedPortBlocks(scanRoot)

  const checkCandidate = async (mainNum: number) => {
    const winMain = 0x7000 | (mainNum & 0x0fff)
    const winLocal = 0x7000 | ((mainNum + 1) & 0x0fff)
    return (await isPortFree(winMain)) && (await isPortFree(winLocal))
  }

  if (preferredHex) {
    const cleaned = preferredHex.trim().toLowerCase().replace(/^0x/, "")
    const mainNum = Number.parseInt(cleaned, 16)
    if (Number.isNaN(mainNum) || mainNum < 0xc700 || mainNum > 0xcfe0 || mainNum % 2 !== 0) {
      throw new Error(`preferredPortHex must be an even hex port between 0xc700 and 0xcfe0 (got "${preferredHex}")`)
    }
    if (!used.has(mainNum & 0xfff0) && (await checkCandidate(mainNum))) {
      return formatPortBlock(mainNum)
    }
  }

  for (let block = 0xc7e0; block <= 0xcfe0; block += 0x100) {
    if (used.has(block)) continue
    if (await checkCandidate(block)) return formatPortBlock(block)
  }

  throw new Error("No free port block available in 0xc7e0..0xcfe0")
}

function formatPortBlock(mainNum: number) {
  const localNum = mainNum + 1
  return {
    mainHex: `0x${mainNum.toString(16)}`,
    localHex: `0x${localNum.toString(16)}`,
    mainNum,
    localNum,
    winMain: 0x7000 | (mainNum & 0x0fff),
    winLocal: 0x7000 | (localNum & 0x0fff),
  }
}

export async function createBrandSpec(input: BrandPlanInput): Promise<BrandSpec> {
  const appName = input.appName.trim()
  const enName = input.enName.trim()
  if (!appName) throw new Error("appName is required")
  if (!enName) throw new Error("enName is required")

  const slug = normalizeSlug(input.slug)
  const compact = slug.replace(/-/g, "")
  const appId = input.appId?.trim() || `ai.${compact}.desktop`
  if (!/^[a-z][a-z0-9]*(\.[a-z0-9-]+)+$/.test(appId)) {
    throw new Error(`Invalid appId "${appId}". Expected reverse-DNS like "ai.smartpark.desktop".`)
  }
  const protocol = input.protocol?.trim().toLowerCase().replace(/[^a-z0-9]/g, "") || compact
  const canvas = normalizeHexColor(input.canvasColor, "#0F172A")
  const mark = normalizeHexColor(input.markColor, "#FFFFFF")
  const accent = normalizeHexColor(input.accentColor, "#14B8A6")
  const portBlock = await allocatePortBlock(input.preferredPortHex, input.workspaceScanRoot)

  return {
    appName,
    enName,
    slug,
    description: input.description?.trim() || `${appName} —— 智能协同与业务分析桌面端与 Web H5 工作台。`,
    developerName: input.developerName?.trim() || `${appName}团队`,
    appId,
    protocol,
    colors: derivePalette(canvas, mark, accent),
    iconShape: input.iconShape ?? "diamond",
    portBlock,
  }
}
