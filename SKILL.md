---
name: ai-client-factory
description: Zero-config factory for non-technical users. When any user says in plain language "用 Buer5460/ai-client-factory 做一个 XXX 品牌的电脑客户端/软件/exe和手机H5网页", automatically infer all technical parameters (English slug, AppID, port, colors, icon shape, non-C build folder), clone ai-desktop-template, rebrand, customize domain + mobile H5, build Windows .exe (or macOS .dmg), and verify installation silently.
---

# AI Client Factory — 极简自然语言模式（面向零基础用户）

当用户用**一句大白话**提出需求（例如：“用 `ai-client-factory` 帮我做一个叫「青城法务」的电脑客户端和手机网页”）时，**严禁向用户反问任何技术术语**（不要问 slug、AppID、端口号、十六进制颜色、代码路径或构建参数）。由你全权自动决策并执行到底！

## 1. 全自动参数决策规则（不要问用户）
- **品牌中文名 (`appName`)**：直接取用户说的名字（如 `青城法务`）。
- **英文名 (`enName`) & 标识 (`slug`)**：自动将中文意译或拼音转为小写短横线格式（如 `Qingcheng Legal` / `qingcheng-legal`）。
- **目标目录 (`targetDir`)**：**绝不要让用户自己新建文件夹！** 无论用户当前在哪个目录和你对话，你都直接自动在非系统盘创建一个全新的纯英文目录（优先 `D:\Projects\<slug>` 或 `G:\Projects\<slug>`；仅存在 C 盘时用 `C:\Projects\<slug>`），并在该新目录里执行后续操作，绝对不要修改用户当前工作区或其他现有项目目录。
- **配色与图标 (`canvasColor`, `accentColor`, `iconShape`)**：按行业自动搭配高级配色与矢量图形：
  - 法务/政务/安全/安防：深蓝 `#0F172A` + 天青 `#38BDF8` + `shield`
  - 医疗/健康/检测：深青 `#0B2926` + 翠绿 `#14B8A6` + `pulse`
  - 财税/金融/企业管理：墨绿 `#0F241F` + 翡翠 `#00C29A` + `layers`
  - 科技/AI/通用工具：深靛 `#101820` + 青色 `#14B8A6` + `diamond` 或 `spark` 或 `orbit`
- **构建临时目录**：Windows 上强制将 `TEMP` / `TMP` 设为非 C 盘纯英文目录（如 `D:\Temp\opencode` 或 `G:\Temp\User\1\opencode`）。

## 2. 执行步骤（优先用 MCP，无 MCP 用 CLI）
1. **环境检查（若新电脑缺失则自动补齐）**：
   - 检查 `git` 和 `bun` 是否已安装；缺失时自动用 `winget` / 官方脚本安装，并确保 `TEMP`/`TMP` 指向非 C 盘。
2. **获取工厂工具**：
   - 若本会话已挂载 `ai-client-factory` MCP，直接调用 `factory_plan_brand` → `factory_create_project` → `factory_build_installer` → `factory_verify_installer`。
   - 若未挂载 MCP，直接运行：`bunx github:Buer5460/ai-client-factory create --target <targetDir> --name "<appName>" --en "<enName>" --slug "<slug>" --canvas "<canvas>" --accent "<accent>" --shape "<shape>" --install`
3. **定制行业内容与 Web (H5) 共享端**：
   - 更新 `packages/core/src/session/runner/prompt/system.txt` 为该品牌与行业身份。
   - 更新 `packages/app/public/h5/index.html`（手机自适应、微信浏览器兼容、离线图表、不依赖被墙境外 CDN）以及 `packages/app/src/workbuddy/` 下的专家预设。
   - 严禁将任何真实密钥/Token 写入源码、日志或报告。
4. **编译打包与傻瓜式验收**：
   - 调用 `factory_build_installer`（或 `bunx github:Buer5460/ai-client-factory build --project <targetDir> --version 1.0.0`）产出 Windows `.exe`。
   - 调用 `factory_verify_installer`（或 `verify`）跑通类型检查、打包测试及 `/S /D=...` 非 C 盘静默安装+卸载验证，并在手机视口 `390x844` 检查 H5 页面无报错。
5. **用大白话交付结果**：
   - 直接告诉用户：**`.exe` 安装包放在哪里**（双击下一步即可安装，支持选 D 盘）、**手机 H5 网页怎么打开**，不要输出大段技术调试日志。
