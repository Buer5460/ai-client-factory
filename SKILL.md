---
name: ai-client-factory
description: Build a completely isolated branded AI desktop client (Windows NSIS .exe + optional macOS .dmg + Web H5 share view) from the ai-desktop-template repository. Use when the user asks to create a new branded AI client, rebrand/clone the WorkBuddy desktop client with a custom logo/colors/domain, or package a new Windows .exe installer and H5 share endpoint.
---

# AI Client Factory (`ai-client-factory`)

Use this skill whenever a user wants to spin up a new branded AI desktop client (`.exe` + Web H5 share view) isolated from all existing clients.

## Available Interfaces
- **If the `ai-client-factory` MCP server is connected**, call its tools directly:
  1. `factory_plan_brand` — validates `appName`, `enName`, `slug`, `appId`, `colors`, `iconShape` and allocates a non-conflicting port block (`0xc7e0`+).
  2. `factory_create_project` — clones `ai-desktop-template` into a clean directory, runs deterministic rebranding across all source & test files, generates `.ico` / `.icns` / `.png` / `logo.tsx`, and scaffolds `packages/app/public/h5/index.html`.
  3. `factory_build_installer` — builds CLI (using ASCII `bun.exe` + `--outdir` safeguards when the OS username has non-ASCII characters) + Desktop + NSIS `.exe`.
  4. `factory_verify_installer` — runs desktop `typecheck`, contract tests, and silent `/S /D=...` install + `Uninstall.exe /S` uninstall checks.
- **If MCP is not connected**, run the bundled CLI (`bun run src/cli.ts <plan|create|rebrand|build|verify>`) or inspect the scripts in this skill directory.

## Mandatory Workflow
1. **Collect or infer brand parameters**:
   - `appName` (e.g. `智慧园区助手`), `enName` (`Smart Park AI`), `slug` (`smart-park-ai`), `canvasColor`, `markColor`, `accentColor`, `iconShape` (`monogram | diamond | shield | spark | layers | orbit | pulse | hex`).
   - Always pick a fresh target directory (prefer pure ASCII path, never overwrite existing client repos).
2. **Plan & Create (`factory_plan_brand` -> `factory_create_project`)**:
   - Confirm allocated port block (`0xc7e0` / `0xc7e1` or next free block) does not collide with sibling clients (`0xc0de`..`0xc6e0`).
3. **Customize domain & Web (H5) share features**:
   - Update `packages/core/src/session/runner/prompt/system.txt` with domain identity & rules.
   - Customize `packages/app/src/workbuddy/` experts/assistants and `packages/app/public/h5/index.html` (mobile-first, `100dvh`, offline SVG charts, no blocked overseas CDNs, strict token masking `****`).
4. **Build & Verify (`factory_build_installer` -> `factory_verify_installer`)**:
   - Set `TEMP` / `TMP` to a non-C ASCII temp directory when building on Windows.
   - Never fabricate test results: run `typecheck`, packaging/identity/service tests, mobile H5 check (`390x844`), and NSIS `/S /D=...` silent install + `Uninstall.exe /S` cleanup.
5. **Security**:
   - Never hardcode API keys, MCP tokens, or passwords into source files, logs, or `REPORT.md`.
