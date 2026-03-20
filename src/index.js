import { existsSync, cpSync, rmSync, readdirSync, readFileSync, statSync, mkdirSync } from 'fs';
import { join, resolve, basename } from 'path';
import { homedir } from 'os';

// ─── Tool Registry ───────────────────────────────────────────────
// Each tool: id, name, skill directory (can be multiple), detection method
const TOOLS = {
  claude: {
    name: 'Claude Code',
    dirs: [join(homedir(), '.claude', 'skills')],
    detect: () => {
      const home = homedir();
      return existsSync(join(home, '.claude')) ||
             existsSync('/usr/local/bin/claude') ||
             existsSync(join(home, '.local', 'bin', 'claude'));
    }
  },
  codex: {
    name: 'OpenAI Codex',
    dirs: [join(homedir(), '.codex', 'skills')],
    detect: () => {
      const home = homedir();
      return existsSync(join(home, '.codex')) ||
             existsSync('/usr/local/bin/codex') ||
             existsSync(join(home, '.local', 'bin', 'codex'));
    }
  },
  cursor: {
    name: 'Cursor',
    dirs: [
      join(homedir(), '.cursor', 'rules'),
      join(process.cwd(), '.cursor', 'rules')
    ],
    detect: () => {
      // Cursor stores config in various places
      const home = homedir();
      if (process.platform === 'darwin') {
        return existsSync(join(home, 'Library', 'Application Support', 'Cursor'));
      }
      if (process.platform === 'win32') {
        return existsSync(join(homedir(), 'AppData', 'Roaming', 'Cursor'));
      }
      return existsSync(join(home, '.config', 'Cursor')) ||
             existsSync(join(home, '.cursor'));
    }
  },
  vscode: {
    name: 'VS Code / GitHub Copilot',
    dirs: [
      join(process.cwd(), '.github', 'copilot', 'skills'),
      join(process.cwd(), '.vscode', 'skills')
    ],
    detect: () => {
      return existsSync(join(process.cwd(), '.github')) ||
             existsSync(join(process.cwd(), '.vscode'));
    }
  },
  trae: {
    name: 'Trae',
    dirs: [
      join(homedir(), '.trae', 'skills'),
      join(process.cwd(), '.trae', 'skills')
    ],
    detect: () => {
      const home = homedir();
      if (process.platform === 'darwin') {
        return existsSync(join(home, 'Library', 'Application Support', 'Trae'));
      }
      if (process.platform === 'win32') {
        return existsSync(join(homedir(), 'AppData', 'Roaming', 'Trae'));
      }
      return existsSync(join(home, '.config', 'Trae')) ||
             existsSync(join(home, '.trae'));
    }
  },
  gemini: {
    name: 'Gemini CLI',
    dirs: [join(homedir(), '.gemini', 'skills')],
    detect: () => {
      const home = homedir();
      return existsSync(join(home, '.gemini')) ||
             existsSync('/usr/local/bin/gemini') ||
             existsSync(join(home, '.local', 'bin', 'gemini'));
    }
  },
  goose: {
    name: 'Goose (Block)',
    dirs: [join(homedir(), '.goose', 'skills')],
    detect: () => {
      const home = homedir();
      return existsSync(join(home, '.goose')) ||
             existsSync('/usr/local/bin/goose');
    }
  },
  junie: {
    name: 'Junie (JetBrains)',
    dirs: [
      join(process.cwd(), '.junie', 'skills'),
      join(homedir(), '.junie', 'skills')
    ],
    detect: () => {
      // JetBrains IDEs
      const home = homedir();
      if (process.platform === 'darwin') {
        return existsSync(join(home, 'Library', 'Application Support', 'JetBrains'));
      }
      return existsSync(join(home, '.config', 'JetBrains')) ||
             existsSync(join(home, '.junie'));
    }
  },
  amp: {
    name: 'Amp',
    dirs: [join(homedir(), '.amp', 'skills')],
    detect: () => {
      return existsSync(join(homedir(), '.amp'));
    }
  },
  openhands: {
    name: 'OpenHands',
    dirs: [
      join(process.cwd(), '.openhands', 'skills'),
      join(homedir(), '.openhands', 'skills')
    ],
    detect: () => {
      return existsSync(join(homedir(), '.openhands')) ||
             existsSync(join(process.cwd(), '.openhands'));
    }
  }
};

// ─── Core Functions ──────────────────────────────────────────────

/**
 * Detect which tools are installed on the system
 */
export function detectTools() {
  const results = {};
  for (const [id, tool] of Object.entries(TOOLS)) {
    results[id] = {
      name: tool.name,
      installed: tool.detect(),
      dirs: tool.dirs
    };
  }
  return results;
}

/**
 * Get list of detected tool IDs
 */
export function getDetectedTools() {
  const detected = detectTools();
  return Object.entries(detected)
    .filter(([_, t]) => t.installed)
    .map(([id, t]) => ({ id, name: t.name, dirs: t.dirs }));
}

/**
 * Validate a skill directory
 */
export function validateSkill(skillPath) {
  const errors = [];

  if (!existsSync(skillPath)) {
    return { valid: false, errors: [`Skill not found: ${skillPath}`] };
  }

  const skillMd = join(skillPath, 'SKILL.md');
  if (!existsSync(skillMd)) {
    return { valid: false, errors: ['Missing SKILL.md file'] };
  }

  // Parse frontmatter
  const content = readFileSync(skillMd, 'utf-8');
  const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (!fmMatch) {
    errors.push('SKILL.md missing YAML frontmatter (--- delimiters)');
    return { valid: false, errors };
  }

  const fm = fmMatch[1];

  // Check name
  const nameMatch = fm.match(/^name:\s*(.+)$/m);
  if (!nameMatch) {
    errors.push('Frontmatter missing required field: name');
  } else {
    const name = nameMatch[1].trim().replace(/^["']|["']$/g, '');
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(name)) {
      errors.push(`Invalid name "${name}": must be lowercase alphanumeric with hyphens`);
    }
    if (name.length > 64) {
      errors.push(`Name too long (${name.length} chars, max 64)`);
    }
    // Check name matches directory
    const dirName = basename(resolve(skillPath));
    if (name !== dirName) {
      errors.push(`Name "${name}" does not match directory "${dirName}"`);
    }
  }

  // Check description
  const descMatch = fm.match(/^description:\s*(.+)$/m);
  if (!descMatch) {
    errors.push('Frontmatter missing required field: description');
  } else {
    const desc = descMatch[1].trim().replace(/^["']|["']$/g, '');
    if (desc.length < 1) {
      errors.push('Description cannot be empty');
    }
    if (desc.length > 1024) {
      errors.push(`Description too long (${desc.length} chars, max 1024)`);
    }
  }

  return { valid: errors.length === 0, errors, name: nameMatch?.[1]?.trim().replace(/^["']|["']$/g, '') };
}

/**
 * Install a skill to a specific tool directory
 */
export function installToDir(skillPath, targetDir, skillName) {
  const destDir = join(targetDir, skillName);

  // Create target directory if needed
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true });
  }

  // Remove existing installation
  if (existsSync(destDir)) {
    rmSync(destDir, { recursive: true, force: true });
  }

  // Copy skill directory
  cpSync(skillPath, destDir, { recursive: true });

  return destDir;
}

/**
 * Install skill to specific tools
 */
export function install(skillPath, targets = 'auto', options = {}) {
  const validation = validateSkill(skillPath);
  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  const skillName = validation.name;
  const results = { success: true, installed: [], skipped: [], errors: [] };

  let toolList;

  if (targets === 'auto') {
    toolList = getDetectedTools();
    if (toolList.length === 0) {
      return {
        success: false,
        errors: ['No AI coding tools detected. Use --targets to specify manually.']
      };
    }
  } else if (targets === 'all') {
    toolList = Object.entries(TOOLS).map(([id, t]) => ({
      id, name: t.name, dirs: t.dirs
    }));
  } else {
    const ids = targets.split(',').map(t => t.trim());
    toolList = ids.map(id => {
      const tool = TOOLS[id];
      if (!tool) {
        results.errors.push(`Unknown tool: ${id}`);
        return null;
      }
      return { id, name: tool.name, dirs: tool.dirs };
    }).filter(Boolean);
  }

  for (const tool of toolList) {
    let installed = false;
    for (const dir of tool.dirs) {
      try {
        const dest = installToDir(skillPath, dir, skillName);
        if (!installed) {
          results.installed.push({
            tool: tool.id,
            name: tool.name,
            path: dest
          });
          installed = true;
        }
      } catch (err) {
        // Try next dir
      }
    }
    if (!installed) {
      results.skipped.push({
        tool: tool.id,
        name: tool.name,
        reason: 'Could not write to any target directory'
      });
    }
  }

  results.success = results.installed.length > 0;
  return results;
}

/**
 * Uninstall a skill from all/specific tools
 */
export function uninstall(skillName, targets = 'auto') {
  const results = { success: true, removed: [], errors: [] };

  let toolList;
  if (targets === 'auto') {
    toolList = getDetectedTools();
  } else if (targets === 'all') {
    toolList = Object.entries(TOOLS).map(([id, t]) => ({
      id, name: t.name, dirs: t.dirs
    }));
  } else {
    const ids = targets.split(',').map(t => t.trim());
    toolList = ids.map(id => {
      const tool = TOOLS[id];
      if (!tool) return null;
      return { id, name: tool.name, dirs: tool.dirs };
    }).filter(Boolean);
  }

  for (const tool of toolList) {
    for (const dir of tool.dirs) {
      const skillDir = join(dir, skillName);
      if (existsSync(skillDir)) {
        try {
          rmSync(skillDir, { recursive: true, force: true });
          results.removed.push({ tool: tool.id, name: tool.name, path: skillDir });
        } catch (err) {
          results.errors.push(`Failed to remove from ${tool.name}: ${err.message}`);
        }
      }
    }
  }

  return results;
}

/**
 * List installed skills across all tools
 */
export function listInstalled() {
  const detected = getDetectedTools();
  const skills = {};

  for (const tool of detected) {
    for (const dir of tool.dirs) {
      if (!existsSync(dir)) continue;
      try {
        const entries = readdirSync(dir).filter(e => {
          const full = join(dir, e);
          return statSync(full).isDirectory() && existsSync(join(full, 'SKILL.md'));
        });
        if (entries.length > 0) {
          if (!skills[tool.id]) {
            skills[tool.id] = { name: tool.name, skills: [] };
          }
          skills[tool.id].skills.push(...entries);
        }
      } catch {}
    }
  }

  return skills;
}
