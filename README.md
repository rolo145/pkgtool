# pkgtool

A terminal CLI for auditing and managing globally installed packages across Homebrew, npm, and pip — all in one interactive view.

## Features

- Unified list of all globally installed packages from brew, npm, and pip
- Navigate with arrow keys, select with Enter
- Filter by manager (All / Brew / npm / pip)
- Toggle outdated-only view
- Remove or update any package with confirmation
- Async parallel loading — one slow manager won't block the others
- Clean exit on Ctrl+C

## Install

```bash
git clone git@github.com:rolo145/pkgtool.git
cd pkgtool
npm install
npm link
```

`pkgtool` is now available as a global command.

## Usage

```bash
pkgtool
```

```
pkgtool — loading packages...
┌────────────────────────────────┐
│ pkgtool │ 142 packages         │
│ filter: all │ outdated only: off│
└────────────────────────────────┘

? Select a package:
❯ [ Change filter: all ]
  [ Outdated only: off ]
  [ Quit ]
  ──────────────────
  [brew] bat             0.26.1  → 0.27.0
  [brew] gh              2.47.0
  [npm]  typescript      5.4.5   → 5.5.4
  [pip]  requests        2.31.0
```

### Keys

| Key | Action |
|-----|--------|
| ↑ / ↓ | Navigate |
| Enter | Select / confirm |
| Ctrl+C | Quit |

### Actions

Select a package → choose **Remove** or **Update** → confirm with **y** → list reloads automatically.

## Requirements

- macOS
- [Homebrew](https://brew.sh)
- Node.js 18+ with npm
- Python 3 with pip3
- [tsx](https://github.com/privatenumber/tsx) (installed automatically via `npm install`)

## Tech Stack

- **inquirer** — interactive prompts
- **chalk** — terminal colors
- **cli-table3** — table display
- **execa** — shell command execution
- **zod** — JSON validation for package manager output
- **TypeScript** + **tsx** — type-safe, no compile step needed

## Uninstall

```bash
npm unlink -g pkgtool
```
