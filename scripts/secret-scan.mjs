// Secret scan for CI and local verification. Reports rule names and paths only;
// matched content is never printed or persisted.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
}).trim();

const listed = execFileSync(
  'git',
  ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  { cwd: root, encoding: 'utf8' },
)
  .split('\0')
  .filter(Boolean);

const ignoredDirectories = ['.wrangler/', 'node_modules/', 'dist/', '.git/'];
const binaryExtensions = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf',
  '.otf', '.pdf', '.zip', '.sqlite', '.db',
]);

const files = listed.filter((file) => {
  if (ignoredDirectories.some((dir) => file.startsWith(dir) || file.includes(`/${dir}`))) {
    return false;
  }
  return !binaryExtensions.has(path.extname(file).toLowerCase());
});

const rules = [
  {
    name: 'private_key_block',
    pattern: new RegExp('-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----'),
  },
  { name: 'aws_access_key_id', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    name: 'github_token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  },
  { name: 'slack_token', pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'google_api_key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'stripe_live_secret', pattern: /\bsk_live_[0-9A-Za-z]{16,}\b/ },
  { name: 'openai_api_key', pattern: /\bsk-[A-Za-z0-9]{32,}\b/ },
  { name: 'meta_access_token', pattern: /\bEAA[A-Za-z0-9]{30,}\b/ },
  {
    name: 'cloudflare_token_assignment',
    pattern: /\bCLOUDFLARE_API_TOKEN\s*[:=]\s*['"]?[A-Za-z0-9_-]{20,}['"]?/,
  },
  {
    name: 'bound_secret_assignment',
    pattern:
      /\b(?:API_KEY|API_TOKEN|ACCESS_TOKEN|PRIVATE_KEY|SESSION_SECRET|LINK_API_TOKEN|LINK_WEBHOOK_HMAC_SECRET|META_ACCESS_TOKEN|META_APP_SECRET|META_VERIFY_TOKEN|WIFI_PASSWORD|ACCESS_CODE)\s*[:=]\s*['"][^'"\n]{16,}['"]/,
  },
];

const findings = new Set();

for (const file of files) {
  const absolute = path.join(root, file);
  let bytes;
  try {
    bytes = readFileSync(absolute);
  } catch {
    continue;
  }
  if (bytes.includes(0)) continue; // binary file
  const text = bytes.toString('utf8');
  for (const rule of rules) {
    if (rule.pattern.test(text)) findings.add(`${rule.name}\t${file}`);
  }
}

if (findings.size > 0) {
  for (const finding of [...findings].sort()) {
    const [rule, file] = finding.split('\t');
    console.error(`SECRET_SCAN ${rule} ${file}`);
  }
  console.error(`Secret scan failed: ${findings.size} rule/path finding(s).`);
  process.exit(1);
}

console.log(`Secret scan passed: ${files.length} files checked, 0 findings.`);
