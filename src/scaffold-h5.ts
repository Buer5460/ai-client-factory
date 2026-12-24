import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import type { BrandSpec } from "./brand-spec"

export function buildH5ShareHtml(spec: BrandSpec, serverUrlPlaceholder = "__SERVER_URL__"): string {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover" />
  <title>${spec.appName} · Web H5 共享端</title>
  <style>
    :root {
      --bg: #f6f8fa;
      --card: #ffffff;
      --text: #111827;
      --muted: #6b7280;
      --brand: ${spec.colors.accent};
      --brand-dark: ${spec.colors.canvas};
      --brand-soft: ${spec.colors.soft};
      --border: #e5e7eb;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100dvh;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
      -webkit-font-smoothing: antialiased;
      overflow-x: hidden;
    }
    .wrap {
      max-width: 520px;
      margin: 0 auto;
      padding: calc(16px + env(safe-area-inset-top)) 16px calc(24px + env(safe-area-inset-bottom));
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .hero {
      background: linear-gradient(135deg, var(--brand-dark), ${spec.colors.active});
      color: #fff;
      border-radius: 18px;
      padding: 20px;
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.14);
    }
    .hero-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand-title {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.2px;
    }
    .badge {
      font-size: 12px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
      border: 1px solid rgba(255, 255, 255, 0.25);
      white-space: nowrap;
    }
    .desc {
      margin: 10px 0 0;
      font-size: 13px;
      line-height: 1.55;
      opacity: 0.9;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px;
    }
    .card h2 {
      margin: 0 0 10px;
      font-size: 15px;
      font-weight: 600;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .kpi {
      background: var(--brand-soft);
      border-radius: 12px;
      padding: 12px;
    }
    .kpi-label { font-size: 12px; color: var(--muted); }
    .kpi-value { font-size: 18px; font-weight: 700; margin-top: 4px; color: var(--brand-dark); }
    .btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 46px;
      border-radius: 12px;
      border: none;
      background: var(--brand);
      color: #fff;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
    }
    .btn-ghost {
      background: #fff;
      color: var(--text);
      border: 1px solid var(--border);
      margin-top: 8px;
    }
    .status {
      font-size: 13px;
      color: var(--muted);
      line-height: 1.5;
      word-break: break-all;
    }
  </style>
</head>
<body>
  <main class="wrap">
    <section class="hero">
      <div class="hero-top">
        <div class="brand-title">${spec.appName}</div>
        <span class="badge">H5 共享端</span>
      </div>
      <p class="desc">${spec.description}</p>
    </section>

    <section class="card">
      <h2>连接与运行状态</h2>
      <div class="kpi-grid">
        <div class="kpi">
          <div class="kpi-label">服务协议</div>
          <div class="kpi-value">${spec.protocol}://</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">服务端口 (Win)</div>
          <div class="kpi-value">${spec.portBlock.winMain}</div>
        </div>
      </div>
      <p class="status" id="endpointText" style="margin-top: 12px;">服务端地址：${serverUrlPlaceholder}</p>
      <button class="btn" id="pingBtn" type="button">检测服务端连通性</button>
      <a class="btn btn-ghost" href="/" id="openAppBtn">进入完整 Web 工作台</a>
    </section>
  </main>
  <script>
    const statusEl = document.getElementById("endpointText");
    const pingBtn = document.getElementById("pingBtn");
    const base = window.location.origin.startsWith("http") ? window.location.origin : "http://127.0.0.1:${spec.portBlock.winMain}";
    statusEl.textContent = "服务端地址：" + base;
    pingBtn.addEventListener("click", async () => {
      pingBtn.textContent = "正在检测…";
      try {
        const res = await fetch(base + "/api/health");
        statusEl.textContent = res.ok ? "连通正常 (" + res.status + ")：" + base : "响应异常 (" + res.status + ")";
      } catch (err) {
        statusEl.textContent = "连接失败：" + (err && err.message ? err.message : String(err));
      } finally {
        pingBtn.textContent = "检测服务端连通性";
      }
    });
  </script>
</body>
</html>
`
}

export async function scaffoldH5SharePage(projectRoot: string, spec: BrandSpec) {
  const dir = path.join(projectRoot, "packages", "app", "public", "h5")
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, "index.html"), buildH5ShareHtml(spec), "utf8")
}
