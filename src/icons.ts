import { copyFile, mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { deflateSync } from "node:zlib"
import type { BrandSpec, IconShape } from "./brand-spec"

function hexToRgba(hex: string): readonly [number, number, number, number] {
  const clean = hex.slice(1)
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
    255,
  ]
}

function insideCircle(nx: number, ny: number, cx: number, cy: number, r: number): boolean {
  const dx = nx - cx
  const dy = ny - cy
  return dx * dx + dy * dy <= r * r
}

function insideRect(nx: number, ny: number, x1: number, y1: number, x2: number, y2: number): boolean {
  return nx >= x1 && nx <= x2 && ny >= y1 && ny <= y2
}

type Point = readonly [number, number]

function pointInPolygon(px: number, py: number, pts: ReadonlyArray<Point>): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0]
    const yi = pts[i][1]
    const xj = pts[j][0]
    const yj = pts[j][1]
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(px - x1, py - y1)
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

function sampleShape(shape: IconShape, nx: number, ny: number): "mark" | "accent" | "bg" {
  switch (shape) {
    case "diamond": {
      if (insideCircle(nx, ny, 92, 34, 8.5)) return "accent"
      const outer = pointInPolygon(nx, ny, [
        [64, 22],
        [102, 64],
        [64, 106],
        [26, 64],
      ])
      const inner = pointInPolygon(nx, ny, [
        [64, 42],
        [82, 64],
        [64, 86],
        [46, 64],
      ])
      if (outer && !inner) return "mark"
      if (insideCircle(nx, ny, 64, 64, 8.5)) return "accent"
      return "bg"
    }
    case "shield": {
      if (insideCircle(nx, ny, 92, 32, 7.5)) return "accent"
      const shield = pointInPolygon(nx, ny, [
        [32, 28],
        [96, 28],
        [96, 66],
        [64, 102],
        [32, 66],
      ])
      const cut = pointInPolygon(nx, ny, [
        [45, 41],
        [83, 41],
        [83, 62],
        [64, 84],
        [45, 62],
      ])
      if (shield && !cut) return "mark"
      if (distToSegment(nx, ny, 52, 62, 62, 72) <= 4.8 || distToSegment(nx, ny, 62, 72, 78, 52) <= 4.8) {
        return "accent"
      }
      return "bg"
    }
    case "spark": {
      const dx = Math.abs(nx - 64)
      const dy = Math.abs(ny - 64)
      if (insideCircle(nx, ny, 94, 34, 8)) return "accent"
      if (Math.pow(dx / 38, 0.55) + Math.pow(dy / 38, 0.55) <= 1) return "mark"
      return "bg"
    }
    case "layers": {
      if (insideCircle(nx, ny, 95, 34, 7.5)) return "accent"
      if (
        pointInPolygon(nx, ny, [
          [64, 24],
          [100, 44],
          [64, 64],
          [28, 44],
        ])
      )
        return "mark"
      if (
        distToSegment(nx, ny, 28, 64, 64, 84) <= 5.5 ||
        distToSegment(nx, ny, 64, 84, 100, 64) <= 5.5
      )
        return "mark"
      if (
        distToSegment(nx, ny, 28, 82, 64, 102) <= 5.5 ||
        distToSegment(nx, ny, 64, 102, 100, 82) <= 5.5
      )
        return "accent"
      return "bg"
    }
    case "orbit": {
      const d = Math.hypot(nx - 64, ny - 64)
      if (insideCircle(nx, ny, 90, 38, 8.5)) return "accent"
      if (d >= 26 && d <= 38) return "mark"
      if (d <= 14) return "mark"
      return "bg"
    }
    case "pulse": {
      if (insideCircle(nx, ny, 96, 36, 7.5)) return "accent"
      const segs: Array<[number, number, number, number]> = [
        [22, 66, 42, 66],
        [42, 66, 52, 34],
        [52, 34, 68, 94],
        [68, 94, 80, 54],
        [80, 54, 90, 66],
        [90, 66, 106, 66],
      ]
      for (const [x1, y1, x2, y2] of segs) {
        if (distToSegment(nx, ny, x1, y1, x2, y2) <= 5.5) return "mark"
      }
      return "bg"
    }
    case "hex": {
      if (insideCircle(nx, ny, 90, 36, 7.5)) return "accent"
      const outer = pointInPolygon(nx, ny, [
        [64, 22],
        [98, 42],
        [98, 86],
        [64, 106],
        [30, 86],
        [30, 42],
      ])
      const inner = pointInPolygon(nx, ny, [
        [64, 38],
        [84, 50],
        [84, 78],
        [64, 90],
        [44, 78],
        [44, 50],
      ])
      if (outer && !inner) return "mark"
      if (insideCircle(nx, ny, 64, 64, 11)) return "accent"
      return "bg"
    }
    case "monogram":
    default: {
      if (insideRect(nx, ny, 31, 26, 47, 42)) return "accent"
      if (insideRect(nx, ny, 66, 26, 86, 82)) return "mark"
      if (insideRect(nx, ny, 52, 26, 86, 42)) return "mark"
      const dx = (nx - 58) / 28
      const dy = (ny - 76) / 28
      const outer = ny >= 74 && dx * dx + dy * dy <= 1
      const idx = (nx - 58) / 13
      const idy = (ny - 76) / 13
      const inner = idx * idx + idy * idy <= 1
      if (outer && !inner && !(nx < 44 && ny < 78)) return "mark"
      return "bg"
    }
  }
}

function crc32(data: Uint8Array) {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(name: string, data: Uint8Array) {
  const type = Buffer.from(name)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(Buffer.concat([type, data])))
  return Buffer.concat([length, type, data, checksum])
}

export function renderPng(spec: BrandSpec, size: number): Buffer {
  const bg = hexToRgba(spec.colors.canvas)
  const mark = hexToRgba(spec.colors.mark)
  const accent = hexToRgba(spec.colors.accent)
  const transparent: readonly [number, number, number, number] = [0, 0, 0, 0]

  const rows = Buffer.alloc((size * 4 + 1) * size)
  const samples = size >= 512 ? 1 : 2
  let offset = 0

  for (let y = 0; y < size; y++) {
    rows[offset++] = 0
    for (let x = 0; x < size; x++) {
      const sums = [0, 0, 0, 0]
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = ((x + (sx + 0.5) / samples) / size) * 128
          const ny = ((y + (sy + 0.5) / samples) / size) * 128
          const radius = 31
          const qx = Math.abs(nx - 64) - (64 - radius)
          const qy = Math.abs(ny - 64) - (64 - radius)
          const insideRoundRect =
            Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) <= radius
          const rgba = !insideRoundRect
            ? transparent
            : (() => {
                const hit = sampleShape(spec.iconShape, nx, ny)
                return hit === "mark" ? mark : hit === "accent" ? accent : bg
              })()
          for (let c = 0; c < 4; c++) sums[c] += rgba[c]
        }
      }
      for (let c = 0; c < 4; c++) rows[offset++] = Math.round(sums[c] / (samples * samples))
    }
  }

  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(rows)),
    pngChunk("IEND", Buffer.alloc(0)),
  ])
}

export function renderIco(pngs: ReadonlyMap<number, Buffer>): Buffer {
  const entries = [...pngs].filter(([size]) => size <= 256)
  const header = Buffer.alloc(6 + entries.length * 16)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(entries.length, 4)
  let offset = header.length
  const images: Buffer[] = []

  entries.forEach(([size, data], index) => {
    const entry = 6 + index * 16
    header[entry] = size === 256 ? 0 : size
    header[entry + 1] = size === 256 ? 0 : size
    header[entry + 2] = 0
    header[entry + 3] = 0
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(data.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    images.push(data)
    offset += data.length
  })

  return Buffer.concat([header, ...images])
}

export function renderIcns(pngs: ReadonlyMap<number, Buffer>): Buffer {
  const types = new Map<number, string>([
    [16, "icp4"],
    [32, "icp5"],
    [64, "icp6"],
    [128, "ic07"],
    [256, "ic08"],
    [512, "ic09"],
    [1024, "ic10"],
  ])
  const entries = [...types].map(([size, type]) => {
    const data = pngs.get(size)
    if (!data) throw new Error(`Missing PNG size ${size} for ICNS`)
    return pngChunk(type, data)
  })
  const header = Buffer.alloc(8)
  header.write("icns", 0)
  header.writeUInt32BE(header.length + entries.reduce((sum, entry) => sum + entry.length, 0), 4)
  return Buffer.concat([header, ...entries])
}

export function renderLogoSvgMark(spec: BrandSpec): string {
  const body = svgGlyphBody(spec.iconShape, spec.colors.mark, spec.colors.accent)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">\n  <rect x="4" y="4" width="120" height="120" rx="30" fill="${spec.colors.canvas}" />\n  ${body}\n</svg>\n`
}

function svgGlyphBody(shape: IconShape, markColor: string, accentColor: string): string {
  switch (shape) {
    case "diamond":
      return `<path d="M64 22L102 64L64 106L26 64L64 22ZM64 42L46 64L64 86L82 64L64 42Z" fill="${markColor}" fill-rule="evenodd"/><circle cx="64" cy="64" r="8.5" fill="${accentColor}"/><circle cx="92" cy="34" r="8.5" fill="${accentColor}"/>`
    case "shield":
      return `<path d="M32 28H96V66L64 102L32 66V28ZM45 41V62L64 84L83 62V41H45Z" fill="${markColor}" fill-rule="evenodd"/><path d="M52 62L62 72L78 52" stroke="${accentColor}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="92" cy="32" r="7.5" fill="${accentColor}"/>`
    case "spark":
      return `<path d="M64 24C67 49 79 61 104 64C79 67 67 79 64 104C61 79 49 67 24 64C49 61 61 49 64 24Z" fill="${markColor}"/><circle cx="94" cy="34" r="8" fill="${accentColor}"/>`
    case "layers":
      return `<polygon points="64,24 100,44 64,64 28,44" fill="${markColor}"/><polyline points="28,64 64,84 100,64" stroke="${markColor}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><polyline points="28,82 64,102 100,82" stroke="${accentColor}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="95" cy="34" r="7.5" fill="${accentColor}"/>`
    case "orbit":
      return `<circle cx="64" cy="64" r="32" stroke="${markColor}" stroke-width="12"/><circle cx="64" cy="64" r="14" fill="${markColor}"/><circle cx="90" cy="38" r="8.5" fill="${accentColor}"/>`
    case "pulse":
      return `<polyline points="22,66 42,66 52,34 68,94 80,54 90,66 106,66" stroke="${markColor}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="96" cy="36" r="7.5" fill="${accentColor}"/>`
    case "hex":
      return `<path d="M64 22L98 42V86L64 106L30 86V42L64 22ZM64 38L44 50V78L64 90L84 78V50L64 38Z" fill="${markColor}" fill-rule="evenodd"/><circle cx="64" cy="64" r="11" fill="${accentColor}"/><circle cx="90" cy="36" r="7.5" fill="${accentColor}"/>`
    case "monogram":
    default:
      return `<rect x="31" y="26" width="16" height="16" rx="4" fill="${accentColor}"/><path d="M52 26H86V76C86 92 74 104 58 104C44 104 33 96 30 83L45 78C47 84 52 88 58 88C66 88 71 83 71 75V42H52V26Z" fill="${markColor}"/>`
  }
}

export function renderLogoComponentTsx(spec: BrandSpec): string {
  const cjkCount = [...spec.appName].filter((ch) => /[\u4e00-\u9fff]/.test(ch)).length
  const asciiCount = [...spec.appName].length - cjkCount
  const textWidth = Math.ceil(cjkCount * 24 + asciiCount * 14)
  const logoViewWidth = Math.max(168, 56 + textWidth + 16)
  const innerSvg = svgGlyphBody(spec.iconShape, "#FFFFFF", spec.colors.accent)
  const markSvg = svgGlyphBody(spec.iconShape, "var(--icon-strong-base)", `var(--wb-brand, ${spec.colors.accent})`)

  return `import { type ComponentProps } from "solid-js"
import { BRAND } from "@opencode/util/brand"

export const Mark = (props: { class?: string }) => {
  return (
    <svg
      data-component="logo-mark"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      ${markSvg}
    </svg>
  )
}

export const Splash = (props: Pick<ComponentProps<"svg">, "ref" | "class">) => {
  return (
    <svg
      ref={props.ref}
      data-component="logo-splash"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={BRAND.APP_NAME}
      role="img"
    >
      <rect x="4" y="4" width="120" height="120" rx="30" fill="${spec.colors.canvas}" />
      ${innerSvg}
    </svg>
  )
}

export const Logo = (props: { class?: string }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 ${logoViewWidth} 42"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
      aria-label={BRAND.APP_NAME}
      role="img"
    >
      <svg x="4" y="4" width="34" height="34" viewBox="0 0 128 128">
        <rect x="4" y="4" width="120" height="120" rx="30" fill="${spec.colors.canvas}" />
        ${innerSvg}
      </svg>
      <text
        x="48"
        y="29"
        fill="var(--icon-strong-base)"
        font-family="var(--font-family-sans)"
        font-size="22"
        font-weight="700"
        letter-spacing="0.5"
      >
        {BRAND.APP_NAME}
      </text>
    </svg>
  )
}
`
}

export async function generateAllBrandIcons(projectRoot: string, spec: BrandSpec) {
  const sizes = [16, 32, 48, 64, 128, 256, 512, 1024]
  const output = path.join(projectRoot, "branding", "brand-assets", "icons")
  await mkdir(output, { recursive: true })

  const pngs = new Map<number, Buffer>(sizes.map((size) => [size, renderPng(spec, size)]))
  await Promise.all(sizes.map((size) => writeFile(path.join(output, `${size}x${size}.png`), pngs.get(size)!)))

  const icoBuf = renderIco(pngs)
  const icnsBuf = renderIcns(pngs)
  await Promise.all([
    writeFile(path.join(output, "icon.png"), pngs.get(512)!),
    writeFile(path.join(output, "icon.ico"), icoBuf),
    writeFile(path.join(output, "icon.icns"), icnsBuf),
    writeFile(path.join(output, "dock.png"), pngs.get(256)!),
    writeFile(path.join(projectRoot, "branding", "brand-assets", "logo-mark.svg"), renderLogoSvgMark(spec)),
  ])

  for (const channel of ["prod", "dev", "beta"]) {
    const base = path.join(projectRoot, "packages", "desktop", "icons", channel)
    await mkdir(path.join(base, "ios"), { recursive: true })
    await mkdir(path.join(base, "android", "mipmap-xxxhdpi"), { recursive: true })
    await Promise.all([
      copyFile(path.join(output, "icon.ico"), path.join(base, "icon.ico")),
      copyFile(path.join(output, "icon.icns"), path.join(base, "icon.icns")),
      copyFile(path.join(output, "icon.png"), path.join(base, "icon.png")),
      copyFile(path.join(output, "dock.png"), path.join(base, "dock.png")),
      copyFile(path.join(output, "32x32.png"), path.join(base, "32x32.png")),
      copyFile(path.join(output, "64x64.png"), path.join(base, "64x64.png")),
      copyFile(path.join(output, "128x128.png"), path.join(base, "128x128.png")),
      copyFile(path.join(output, "256x256.png"), path.join(base, "128x128@2x.png")),
      copyFile(path.join(output, "256x256.png"), path.join(base, "ios", "AppIcon-60x60@3x.png")),
      copyFile(path.join(output, "256x256.png"), path.join(base, "android", "mipmap-xxxhdpi", "ic_launcher.png")),
    ])
  }

  const appPublic = path.join(projectRoot, "packages", "app", "public")
  if (await existsDir(appPublic)) {
    await Promise.all([
      copyFile(path.join(output, "icon.ico"), path.join(appPublic, "favicon.ico")),
      copyFile(path.join(output, "icon.ico"), path.join(appPublic, "favicon-v3.ico")),
      copyFile(path.join(output, "128x128.png"), path.join(appPublic, "favicon-96x96.png")),
      copyFile(path.join(output, "128x128.png"), path.join(appPublic, "favicon-96x96-v3.png")),
      copyFile(path.join(output, "256x256.png"), path.join(appPublic, "apple-touch-icon.png")),
      copyFile(path.join(output, "256x256.png"), path.join(appPublic, "apple-touch-icon-v3.png")),
      copyFile(path.join(output, "256x256.png"), path.join(appPublic, "web-app-manifest-192x192.png")),
      copyFile(path.join(output, "icon.png"), path.join(appPublic, "web-app-manifest-512x512.png")),
      copyFile(path.join(projectRoot, "branding", "brand-assets", "logo-mark.svg"), path.join(appPublic, "favicon.svg")),
      copyFile(
        path.join(projectRoot, "branding", "brand-assets", "logo-mark.svg"),
        path.join(appPublic, "favicon-v3.svg"),
      ),
    ])
  }
}

async function existsDir(dir: string) {
  try {
    const { stat } = await import("node:fs/promises")
    return (await stat(dir)).isDirectory()
  } catch {
    return false
  }
}
