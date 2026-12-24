# ai-client-factory

一键克隆、全隔离换皮、定制 Web(H5) 共享端并打包验证 Windows `.exe`（NSIS 自选盘符安装）的通用 **Skill + MCP Server + CLI** 工具包。

## 1. 其他 AI 客户端如何安装使用

### 方式 A：作为 Skill 安装（WorkBuddy / OpenCode / Codex / Kilo / Claude Code）
可直接让 AI 客户端从 GitHub 安装本技能，或运行：
```bash
npx skills add Buer5460/ai-client-factory
```
或手动将本仓库 `SKILL.md` 放入对应客户端的全局技能目录：
- Windows: `%USERPROFILE%\.agents\skills\ai-client-factory\SKILL.md`
- macOS / Linux: `~/.agents/skills/ai-client-factory/SKILL.md`

### 方式 B：作为 MCP Server 安装
在任意支持 MCP 的客户端配置中加入：
```json
{
  "mcpServers": {
    "ai-client-factory": {
      "command": "bunx",
      "args": ["github:Buer5460/ai-client-factory", "mcp"]
    }
  }
}
```

## 2. 用户一句话使用示例
> “我需要安装 ai-client-factory，我想做一个「青城法务助手」品牌的 AI 客户端（深蓝配天青色，盾牌图标，带手机 H5 合同审查共享页），帮我直接出 Windows `.exe` 安装包并测试通过。”

## 3. CLI 命令速查
- `bun run src/cli.ts plan --name "智慧园区" --en "Smart Park" --slug smart-park`
- `bun run src/cli.ts create --target G:/Projects/smart-park --name "智慧园区" --en "Smart Park" --slug smart-park --shape shield --install`
- `bun run src/cli.ts build --project G:/Projects/smart-park --version 1.0.0`
- `bun run src/cli.ts verify --project G:/Projects/smart-park --exe G:/Projects/smart-park/packages/desktop/dist/smart-park-desktop-win-x64.exe`
- `bun run src/cli.ts install-local`（将 Skill 和 MCP 注册到本机 WorkBuddy / OpenCode）
