# skill-installer

Universal Agent Skills installer — one command, 20+ AI coding tools.

Install, uninstall, and manage [Agent Skills](https://agentskills.io) across Claude Code, OpenAI Codex, Trae, Cursor, VS Code, Gemini CLI, and more.

## Quick Start

```bash
# Install a skill to all detected tools
npx skill-installer install ./my-skill

# Install to specific tools
npx skill-installer install ./my-skill -t claude,codex

# See what tools you have
npx skill-installer detect

# List installed skills
npx skill-installer list
```

## Commands

| Command | Alias | Description |
|---------|-------|-------------|
| `install <path>` | `i` | Install a skill |
| `uninstall <name>` | `rm` | Remove a skill |
| `list` | `ls` | List installed skills |
| `detect` | — | Detect installed AI tools |
| `validate <path>` | `check` | Validate a skill |

## Options

| Flag | Description |
|------|-------------|
| `-t, --targets <list>` | Comma-separated tool IDs (default: `auto`). Use `all` for every tool. |
| `-f, --force` | Overwrite existing installations |
| `-q, --quiet` | Minimal output |

## Supported Tools

| ID | Tool |
|----|------|
| `claude` | Claude Code |
| `codex` | OpenAI Codex |
| `trae` | Trae (ByteDance) |
| `cursor` | Cursor |
| `vscode` | VS Code / GitHub Copilot |
| `gemini` | Gemini CLI |
| `goose` | Goose (Block) |
| `junie` | Junie (JetBrains) |
| `amp` | Amp |
| `openhands` | OpenHands |

## How It Works

1. **Detect** — Scans for installed AI tools by checking config directories and binaries
2. **Validate** — Checks SKILL.md frontmatter against the [Agent Skills spec](https://agentskills.io/specification)
3. **Install** — Copies the skill directory to each tool's skill folder
4. **Manage** — List and uninstall skills across all tools

## Skill Format

Skills follow the [Agent Skills open standard](https://agentskills.io):

```
my-skill/
├── SKILL.md          # Required: metadata + instructions
├── scripts/          # Optional: executable code
├── references/       # Optional: documentation
└── assets/           # Optional: templates, resources
```

SKILL.md frontmatter:
```yaml
---
name: my-skill
description: What this skill does and when to use it.
---
```

## Examples

```bash
# Install from ClawHub skill
clawhub install pm-agent
skill-installer install ./skills/pm-agent

# Install to all tools
skill-installer install ./my-skill -t all

# Auto-detect and install
skill-installer install ./my-skill

# Check if a skill is valid
skill-installer validate ./my-skill

# Remove from everywhere
skill-installer uninstall my-skill -t all
```

## License

MIT
