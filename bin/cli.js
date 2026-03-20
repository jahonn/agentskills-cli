#!/usr/bin/env node

import { detectTools, getDetectedTools, install, uninstall, listInstalled, validateSkill } from '../src/index.js';
import { resolve, basename } from 'path';
import { existsSync, readdirSync, statSync } from 'fs';

const VERSION = '1.0.0';

// ─── Colors ──────────────────────────────────────────────────────
const c = {
  green: s => `\x1b[32m${s}\x1b[0m`,
  red: s => `\x1b[31m${s}\x1b[0m`,
  yellow: s => `\x1b[33m${s}\x1b[0m`,
  cyan: s => `\x1b[36m${s}\x1b[0m`,
  dim: s => `\x1b[2m${s}\x1b[0m`,
  bold: s => `\x1b[1m${s}\x1b[0m`,
};

// ─── Helpers ─────────────────────────────────────────────────────
function printHelp() {
  console.log(`
${c.bold('skill-installer')} ${c.dim(`v${VERSION}`)}

Universal Agent Skills installer — one command, 20+ AI tools.

${c.bold('USAGE')}
  skill-installer install <path>    Install a skill
  skill-installer uninstall <name>  Remove a skill
  skill-installer list              List installed skills
  skill-installer detect            Detect installed AI tools
  skill-installer validate <path>   Validate a skill

${c.bold('OPTIONS')}
  -t, --targets <list>    Comma-separated tool IDs (default: auto-detect)
                          Special values: auto, all
  -f, --force             Overwrite existing installations
  -q, --quiet             Minimal output
  -h, --help              Show this help
  -v, --version           Show version

${c.bold('EXAMPLES')}
  skill-installer install ./my-skill                    # Auto-detect tools
  skill-installer install ./my-skill -t claude,codex    # Specific tools
  skill-installer install ./my-skill -t all             # All known tools
  skill-installer uninstall my-skill                    # Remove everywhere
  skill-installer list                                  # Show what's installed
  skill-installer detect                                # Show detected tools

${c.bold('SUPPORTED TOOLS')}
  claude    Claude Code           gemini    Gemini CLI
  codex     OpenAI Codex          goose     Goose (Block)
  trae      Trae (ByteDance)      junie     Junie (JetBrains)
  cursor    Cursor                amp       Amp
  vscode    VS Code / Copilot     openhands OpenHands
`);
}

function parseArgs(args) {
  const parsed = { command: null, positional: [], targets: 'auto', force: false, quiet: false };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') { parsed.help = true; }
    else if (arg === '-v' || arg === '--version') { parsed.version = true; }
    else if (arg === '-f' || arg === '--force') { parsed.force = true; }
    else if (arg === '-q' || arg === '--quiet') { parsed.quiet = true; }
    else if (arg === '-t' || arg === '--targets') { parsed.targets = args[++i] || 'auto'; }
    else if (!parsed.command) { parsed.command = arg; }
    else { parsed.positional.push(arg); }
  }

  return parsed;
}

// ─── Commands ────────────────────────────────────────────────────

function cmdDetect() {
  console.log(c.bold('\n🔍 Detecting AI coding tools...\n'));
  const tools = detectTools();

  let found = 0;
  for (const [id, tool] of Object.entries(tools)) {
    const status = tool.installed ? c.green('✅ detected') : c.dim('⬜ not found');
    console.log(`  ${status}  ${c.cyan(id.padEnd(12))} ${tool.name}`);
    if (tool.installed) {
      for (const dir of tool.dirs) {
        console.log(`                ${c.dim(dir)}`);
      }
      found++;
    }
  }

  console.log(`\n${c.bold(`Found ${found} tool(s)`)}\n`);
}

function cmdValidate(path) {
  const skillPath = resolve(path || '.');
  console.log(c.bold(`\n📋 Validating: ${skillPath}\n`));

  const result = validateSkill(skillPath);

  if (result.valid) {
    console.log(c.green('  ✅ Valid Agent Skill'));
    if (result.name) {
      console.log(`  Name: ${c.cyan(result.name)}`);
    }
  } else {
    console.log(c.red('  ❌ Validation failed:\n'));
    for (const err of result.errors) {
      console.log(c.red(`    • ${err}`));
    }
  }
  console.log();
}

function cmdInstall(path, opts) {
  const skillPath = resolve(path || '.');

  if (!opts.quiet) {
    console.log(c.bold('\n📦 Installing skill...\n'));
    console.log(`  Source: ${c.cyan(skillPath)}`);
    console.log(`  Targets: ${c.cyan(opts.targets)}\n`);
  }

  const result = install(skillPath, opts.targets);

  if (result.success) {
    if (!opts.quiet) {
      console.log(c.green('  ✅ Installation complete\n'));
      for (const item of result.installed) {
        console.log(`  ${c.green('→')} ${c.cyan(item.name)}`);
        console.log(`    ${c.dim(item.path)}`);
      }
      if (result.skipped.length > 0) {
        console.log(c.yellow('\n  ⚠️  Skipped:\n'));
        for (const item of result.skipped) {
          console.log(`  ${c.yellow('→')} ${item.name}: ${item.reason}`);
        }
      }
    }
  } else {
    if (!opts.quiet) {
      console.log(c.red('  ❌ Installation failed\n'));
      for (const err of result.errors) {
        console.log(c.red(`    • ${err}`));
      }
    }
    process.exit(1);
  }
  console.log();
}

function cmdUninstall(name, opts) {
  if (!name) {
    console.error(c.red('Error: skill name required'));
    console.log('Usage: skill-installer uninstall <skill-name>');
    process.exit(1);
  }

  if (!opts.quiet) {
    console.log(c.bold(`\n🗑️  Uninstalling: ${c.cyan(name)}\n`));
  }

  const result = uninstall(name, opts.targets);

  if (result.removed.length > 0) {
    if (!opts.quiet) {
      console.log(c.green('  ✅ Removed from:\n'));
      for (const item of result.removed) {
        console.log(`  ${c.green('→')} ${c.cyan(item.name)}`);
        console.log(`    ${c.dim(item.path)}`);
      }
    }
  } else {
    if (!opts.quiet) {
      console.log(c.yellow('  ⚠️  Skill not found in any tool directory'));
    }
  }

  if (result.errors.length > 0) {
    for (const err of result.errors) {
      console.log(c.red(`  • ${err}`));
    }
  }
  console.log();
}

function cmdList() {
  console.log(c.bold('\n📚 Installed skills\n'));

  const skills = listInstalled();
  const toolIds = Object.keys(skills);

  if (toolIds.length === 0) {
    console.log(c.dim('  No skills found in any tool directory\n'));
    return;
  }

  for (const [toolId, info] of Object.entries(skills)) {
    console.log(`  ${c.cyan(info.name)} ${c.dim(`(${toolId})`)}`);
    for (const skill of info.skills) {
      console.log(`    ${c.green('•')} ${skill}`);
    }
    console.log();
  }
}

// ─── Main ────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const opts = parseArgs(args);

if (opts.help || (!opts.command && args.length === 0)) {
  printHelp();
  process.exit(0);
}

if (opts.version) {
  console.log(VERSION);
  process.exit(0);
}

switch (opts.command) {
  case 'install':
  case 'i':
    cmdInstall(opts.positional[0], opts);
    break;
  case 'uninstall':
  case 'remove':
  case 'rm':
    cmdUninstall(opts.positional[0], opts);
    break;
  case 'list':
  case 'ls':
    cmdList();
    break;
  case 'detect':
    cmdDetect();
    break;
  case 'validate':
  case 'check':
    cmdValidate(opts.positional[0]);
    break;
  default:
    // If first arg is a directory, treat as install
    if (opts.command && existsSync(opts.command)) {
      cmdInstall(opts.command, opts);
    } else {
      console.error(c.red(`Unknown command: ${opts.command}`));
      printHelp();
      process.exit(1);
    }
}
