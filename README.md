<div align="center">

<img src="docs/readme-assets/banner.svg" width="100%" alt="SPECTR WORKSPACE — Your projects, learning and tools in one place">

# SPECTR WORKSPACE

**Your projects, learning and tools in one place**

![Status](https://img.shields.io/badge/status-v1.32.0%20%C2%B7%20owner--configurable%20source-8ed6e0?style=flat-square) [![GitHub Actions](https://github.com/EthicalMaster/SPECTR-Workspace/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/EthicalMaster/SPECTR-Workspace/actions/workflows/verify.yml) [![Last commit](https://img.shields.io/github/last-commit/EthicalMaster/SPECTR-Workspace?style=flat-square)](https://github.com/EthicalMaster/SPECTR-Workspace/commits/main) [![License](https://img.shields.io/github/license/EthicalMaster/SPECTR-Workspace?style=flat-square)](LICENSE)

Node.js · JavaScript · Supabase · Docker · Android

</div>

---

## Overview

An owner-configurable personal workspace for projects, learning, coding, résumés and an optional AI assistant. Every installation uses its own password, storage and provider settings; the public repository is not a shared account.

## Capabilities

| Area | Details |
|---|---|
| **Personal organization** | Project, learning, knowledge and career workspaces. |
| **AI and documents** | Configurable providers, chat, document readers and specialist tools. |
| **Developer workflows** | Code import, optional isolated sandbox, task checkpoints and tools. |
| **Optional cloud storage** | Dedicated Supabase project with private storage and owner authorization. |
| **Android** | Companion source and manually triggered debug APK workflow. |

## Architecture

```mermaid
flowchart TD
  A[Owner setup wizard] --> B[Workspace server]
  B --> C[Local workspace]
  B -. Optional .-> D[Private Supabase storage]
  B --> E[Assistant tools]
  E -. Configured .-> F[Groq Cloudflare or Ollama]
  E -. Optional .-> G[Docker sandbox]
  H[Android companion] --> B
```

*Conceptual flow, not a screenshot, performance graph or proof of live integration.*

## Quick start and verification

Node.js 22.13+ and Git.

```powershell
git clone https://github.com/EthicalMaster/SPECTR-Workspace.git
cd SPECTR-Workspace
npm ci
npm run setup
```
Choose a unique workspace password (at least 16 characters), local storage and skip AI for an account-free initial setup. Use the printed local URL. Later run `npm start`; on a fresh install the browser wizard can use a one-time terminal code. Optional cloud and sandbox steps are in the [setup guide](setup/Getting-started.html). Run `npm run check`, `npm test` and `npm run security:secrets`.

## Repository map

| Path | Responsibility |
|---|---|
| `setup/` | Setup guide, owner configuration and SQL |
| `server.mjs` | Workspace API server |
| `src/` | Providers, workspace and tool modules |
| `public/` | Browser interface |
| `android/` | Companion app source |
| `tests/` | Source and integration checks |

## Boundaries and release notes

- Public source does not provision a server or copy anyone’s private workspace.
- Remote use requires separately secured hosting; Android debug builds are not signed production releases.
- Back up before upgrades and keep private data, exports and credentials outside Git.

## Documentation

- [Getting started](setup/Getting-started.html)
- [Notice](NOTICE)
- [Third-party notices](THIRD-PARTY-NOTICES.md)

## Repository activity

[Commit history](https://github.com/EthicalMaster/SPECTR-Workspace/commits/main) · [Pulse / activity graph](https://github.com/EthicalMaster/SPECTR-Workspace/pulse) · [Issues](https://github.com/EthicalMaster/SPECTR-Workspace/issues)

## License

See the repository’s [license file](LICENSE) for the applicable terms.

<details>
<summary>Previous README and documentation provenance</summary>

[Original README at the reviewed revision](https://github.com/EthicalMaster/SPECTR-Workspace/blob/a1cabd59cd3c6294008ae926b0f9bdd643c52d55/README.md). The previous file remains in Git history, including detailed historical commands and release notes. This overview reflects the inspected default branch, not unpublished local work.

</details>

---

<div align="center"><sub>ETHICALMASTER · DOCUMENTATION SERIES / 10</sub></div>
