// Changed-file scope report for CI. Prints paths and categories only; never
// prints file contents. Supports BASE_SHA/GITHUB_EVENT_BEFORE and
// HEAD_SHA/GITHUB_SHA from CI, falling back to the previous commit locally.
import { execFileSync } from 'node:child_process';

function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', ...options }).trim();
}

const head = process.env.HEAD_SHA || process.env.GITHUB_SHA || 'HEAD';
let base = process.env.BASE_SHA || process.env.GITHUB_EVENT_BEFORE || '';

if (!base || /^0+$/.test(base)) {
  try {
    base = git(['rev-parse', `${head}~1`]);
  } catch {
    base = '';
  }
}

if (!base) {
  console.log('Changed-file scope report: no base revision available; skipping diff.');
  process.exit(0);
}

let diff = '';
try {
  diff = execFileSync('git', ['diff', '--name-status', '--find-renames', base, head], {
    encoding: 'utf8',
  });
} catch (error) {
  console.error('Changed-file scope report: unable to read git diff for base revision.');
  process.exit(1);
}

function scopeOf(file) {
  if (file.startsWith('.github/') || file.startsWith('scripts/')) return 'ci';
  if (
    file === 'README.md' ||
    file === 'DESIGN.md' ||
    file === 'AGENTS.md' ||
    file.startsWith('docs/')
  ) {
    return 'docs';
  }
  if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) return 'tests';
  if (file === 'src/index.css') return 'styles';
  if (file.startsWith('src/data/')) return 'api-data';
  if (file.startsWith('src/')) return 'ui';
  if (
    file === 'package.json' ||
    file === 'package-lock.json' ||
    file.startsWith('tsconfig') ||
    file.startsWith('vite.config') ||
    file === '.env.example' ||
    file === '.gitignore'
  ) {
    return 'config';
  }
  return 'other';
}

function reviewFocus(file) {
  const tags = [];
  if (
    file.startsWith('src/data/api/') ||
    file.startsWith('src/data/local/') ||
    file.startsWith('src/modules/apartments/') ||
    file.startsWith('src/data/types.ts')
  ) {
    tags.push('entry-details/privacy');
  }
  if (
    file.startsWith('src/modules/whatsapp/') ||
    file.includes('ApiWhatsApp') ||
    file.includes('whatsapp')
  ) {
    tags.push('whatsapp-linking');
  }
  if (
    file.startsWith('src/modules/auth/') ||
    file.includes('session') ||
    file.includes('Auth') ||
    file.includes('permissions')
  ) {
    tags.push('auth/roles');
  }
  if (file === 'src/index.css' || file === 'DESIGN.md') tags.push('shared-ui/mobile');
  return tags;
}

const rows = diff
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const parts = line.split('\t');
    const status = parts[0] || 'M';
    const path = parts.slice(1).join(' -> ');
    const scope = scopeOf(path);
    const tags = reviewFocus(path);
    return { status, path, scope, tags };
  });

console.log(
  `Changed-file scope report: ${rows.length} file(s) from ${base.slice(0, 12)} to ${head.slice(0, 12)}`,
);
for (const row of rows) {
  const focus = row.tags.length ? ` | focus: ${row.tags.join(', ')}` : '';
  console.log(`${row.status}\t[${row.scope}${focus}] ${row.path}`);
}

const counts = new Map();
for (const row of rows) counts.set(row.scope, (counts.get(row.scope) || 0) + 1);
const summary = [...counts.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([scope, count]) => `${scope}=${count}`)
  .join(', ');
console.log(`Scope summary: ${summary || 'none'}`);
