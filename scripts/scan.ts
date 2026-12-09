// Secret scan and simple code-safety rules over our own source. No outside service is called.
// A line can be allowed with a trailing comment:  // scan-ok: the reason
// Run: npm run scan      Writes ..\evidence\scan-report.txt and exits 1 if anything is found.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', '.git', '.local', 'data', 'dist', 'evidence', 'screens', 'scan.ts', 'eslint.config.js']); // the two files that define the rules
const TEXT = /\.(ts|tsx|js|mjs|json|css|html|md|env|example|yml|yaml|sh)$/i;

const files: string[] = [];
(function walk(dir: string): void {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (TEXT.test(name) && st.size < 2_000_000) files.push(p);
  }
})(root);

// ---- secrets ----
const SECRETS: [string, RegExp][] = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['cloud access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['token that looks like a real one', /\b(sk|pk|rk|ghp|gho|xox[bap])[-_][A-Za-z0-9_-]{20,}\b/],
  ['password, key or token written into code', /\b(password|passwd|secret|api[_-]?key|token)\b\s*[:=]\s*['"`][^'"`\s$]{8,}['"`]/i],
  ['address with a password in it', /[a-z]+:\/\/[^\s/:@]+:[^\s/@]+@/i],
];
// A name that must never be in the repository at all.
const BAD_NAMES = /(^|[\\/])(\.env|local\.env|demo-logins\.txt|.*\.pem|.*\.key|id_rsa.*)$/i;

// ---- code-safety rules (our own small set; the list is part of the evidence) ----
const RULES: { id: string; why: string; re: RegExp; only?: RegExp; skip?: RegExp }[] = [
  { id: 'eval', why: 'runs text as code', re: /\beval\s*\(|new Function\s*\(/, skip: /^(e2e|scripts)[\\/]|\.test\.ts$/ },
  {
    id: 'inner-html',
    why: 'writes markup into the page',
    re: /\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\(/,
    skip: /^e2e[\\/]/,
  },
  {
    id: 'sql-by-text',
    why: 'builds a database question out of text',
    re: /\.(run|all|one|exec)\(\s*`[^`]*\$\{/,
    only: /^(server|scripts)[\\/]/,
    skip: /\.test\.ts$/,
  },
  { id: 'weak-random', why: 'not safe for secrets', re: /Math\.random\s*\(/, only: /^(server|shared)[\\/]/ },
  {
    id: 'outside-call',
    why: 'a call to something outside this computer',
    re: /\bfetch\(\s*['"`]https?:\/\/(?!127\.0\.0\.1|localhost)|https?\.request\(|new WebSocket\(\s*['"`]wss?:\/\/(?!127\.0\.0\.1|localhost)/,
    only: /^(server|shared|web)[\\/]/,
  },
  {
    id: 'run-a-program',
    why: 'starts another program',
    re: /child_process|\bexecSync\(|\bspawnSync\(|\bspawn\(/,
    only: /^(server|shared|web)[\\/]/,
  },
  { id: 'tls-off', why: 'switches off certificate checks', re: /rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED/ },
  { id: 'open-cors', why: 'lets any site call the server', re: /Access-Control-Allow-Origin['"]?\s*[:,]\s*['"]\*/i },
  {
    id: 'token-in-browser-storage',
    why: 'a script could steal it',
    re: /(local|session)Storage\.setItem\(\s*['"`][^'"`]*(token|session|csrf|password)/i,
    only: /^web[\\/]/,
  },
  {
    id: 'password-in-log',
    why: 'writes a secret to a log',
    re: /console\.(log|error|warn|info)\([^)]*(password|secret|token|api[_-]?key)/i,
    only: /^(server|shared)[\\/]/,
  },
  {
    id: 'cookie-flags',
    why: 'a cookie without the safe flags',
    re: /Set-Cookie['"]?\s*[:,]\s*[`'"][^`'"]*(?<!HttpOnly)['"`]\s*[,;)]/,
    only: /^server[\\/]/,
  },
  {
    id: 'unsafe-regex-from-input',
    why: 'a pattern built from what a person typed',
    re: /new RegExp\(\s*(req|i|input|body|c\.)/,
    only: /^server[\\/]/,
  },
  { id: 'any', why: 'turns off type checking', re: /:\s*any\b|\bas any\b|@ts-ignore|@ts-nocheck/ },
];

const findings: string[] = [];
const rel = (p: string): string => relative(root, p);
for (const f of files) {
  const r = rel(f);
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (line.includes('scan-ok:')) return;
    const at = `${r}:${i + 1}`;
    if (!/\.example$/.test(f) && !/(messages|\.md)$/.test(r) && !/\.test\.ts$/.test(r) && !r.startsWith('seed')) {
      for (const [name, re] of SECRETS) if (re.test(line)) findings.push(`secret  ${at}  ${name}`);
    }
    if (/\.(ts|tsx|js|mjs)$/.test(f))
      for (const x of RULES) {
        if (x.only && !x.only.test(r)) continue;
        if (x.skip?.test(r)) continue;
        if (x.re.test(line)) findings.push(`rule    ${at}  ${x.id}: ${x.why}`);
      }
  });
  if (BAD_NAMES.test(r)) findings.push(`file    ${r}  a file that must never be kept here`);
}
// Anything tracked by git that should not be.
try {
  const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n');
  for (const t of tracked)
    if (BAD_NAMES.test(t) || /^\.local[\\/]/.test(t) || /^data[\\/]/.test(t)) findings.push(`git     ${t}  is tracked but must not be`);
} catch {
  findings.push('git     could not list tracked files');
}

const report = [
  `Scan of ${files.length} source files (${new Date().toISOString()})`,
  `Secret patterns: ${SECRETS.map((s) => s[0]).join('; ')}`,
  `Code rules: ${RULES.map((r) => r.id).join(', ')}`,
  '',
  findings.length ? findings.join('\n') : 'Nothing found.',
  '',
].join('\n');
writeFileSync(resolve(root, '..', 'evidence', 'scan-report.txt'), report);
console.log(report.split('\n').slice(0, 40).join('\n'));
process.exit(findings.length ? 1 : 0);
