# pkgtool

A terminal CLI for auditing and managing globally installed packages across Homebrew, npm, and pip — all in one interactive view.

## Features

- Unified list of all globally installed packages from brew (formulae, apps and fonts, third-party taps included), npm, and pip
- Navigate with arrow keys, select with Enter
- Filter by manager (All / Brew / npm / pip)
- Toggle outdated-only view
- Package detail view: description, homepage, license, install date
- Open package homepage in browser directly from the menu
- Remove or update any package with confirmation
- Async parallel loading — one failed manager won't block the others, and the reason stays under the header
- Clean exit on Ctrl+C

## Install

```bash
git clone git@github.com:rolo145/pkgtool.git
cd pkgtool
npm install
npm run build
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

Selecting a package shows its detail view:

```
? [brew] git
  version:  2.44.0 → 2.45.0
  Distributed revision control system
  homepage: https://git-scm.com
  license:  GPL-2.0-only
  installed: 1/15/2024
❯ Open homepage
  Remove
  Update
  Back
```

### Keys

| Key | Action |
|-----|--------|
| ↑ / ↓ | Navigate |
| Enter | Select / confirm |
| Ctrl+C | Quit |

### Actions

Select a package → choose an action:

| Action | Description |
|--------|-------------|
| **Open homepage** | Opens the package homepage in your default browser (shown only when a URL is available) |
| **Remove** | Uninstalls the package (with confirmation) |
| **Update** | Upgrades to the latest version (with confirmation) |
| **Back** | Returns to the package list |

After remove or update the list reloads automatically.

**pip from Homebrew's Python:** the packages are listed, but pip refuses to remove or update them
(`externally-managed-environment`). pkgtool says so and does not force it.

## Requirements

- macOS
- [Homebrew](https://brew.sh)
- Node.js 18+ with npm
- Python 3 with pip3

## Development

```bash
npm run typecheck
npm test          # with stand-ins for brew, npm and pip3, nothing real is changed
```

## Tech Stack

- **inquirer** — interactive prompts
- **chalk** — terminal colors
- **cli-table3** — table display
- **execa** — shell command execution
- **zod** — JSON validation for package manager output
- **TypeScript** + **tsup** — compiled to ESM, no runtime dependency on tsx

## Uninstall

```bash
npm unlink -g pkgtool
```

## License

MIT
