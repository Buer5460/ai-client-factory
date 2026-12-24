# ai-client-factory（零基础一句话做客户端）

只要让任意支持执行任务的 AI 客户端（**WorkBuddy、OpenCode、Codex、ZCode、Kilo Code、Claude Code、Cursor**）读取本项目，**技术小白只需要说一句大白话**，就能全自动做出独立品牌的 Windows `.exe` 安装包 + 手机 Web H5 共享端。

---

## 小白只需打开 AI 客户端，直接发送这一句话（不用新建任何文件夹）：

```text
请先学习并安装 https://github.com/Buer5460/ai-client-factory 里的技能或 MCP，然后用它帮我做一个叫「青城法务」的电脑安装包（.exe）和手机网页（H5），风格偏稳重专业，带合同审核助手，全部做好测试完再把安装包路径发我。
```

*(无论当前处于什么目录，AI 都会自动在非 C 盘创建全新独立目录、生成软件并测试完毕，不会破坏原有文件。)*

---

## 支持哪些 AI 客户端？
- **能直接做完并出 `.exe`**：WorkBuddy、OpenCode、Codex、ZCode、Kilo Code、Claude Code、Cursor（具备本机文件和命令行权限的 AI 客户端）。
- **不能直接出 `.exe` 的纯聊天网页**：如豆包网页版/手机 App 等纯对话框 AI，因为没有操作你电脑硬盘和编译器的权限，无法在本地生成 `.exe` 文件。

---

## 技术人员可选命令
- 安装技能：`npx skills add Buer5460/ai-client-factory`
- 注册 MCP：`bunx github:Buer5460/ai-client-factory mcp`
- CLI 一步创建：`bunx github:Buer5460/ai-client-factory create --target G:/Projects/my-app --name "品牌名" --en "Brand" --slug my-app --install`
