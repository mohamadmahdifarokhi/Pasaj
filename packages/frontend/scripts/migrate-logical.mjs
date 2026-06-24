// Logical-property migration codemod for the ui-ux-overhaul spec (task 11.3).
//
// Rewrites physical inline-axis Tailwind utilities to their RTL-correct logical
// equivalents so the codebase flips automatically under `dir="rtl"` (Req 9.8,
// 12.5, 11.6). The mapping (design.md → "Logical-property convention and
// codemod"):
//
//   pl-X      → ps-X        pr-X      → pe-X
//   ml-X      → ms-X        mr-X      → me-X
//   -ml-X     → -ms-X       -mr-X     → -me-X      (negative margins)
//   left-X    → start-X     right-X   → end-X
//   border-l* → border-s*   border-r* → border-e*
//   rounded-l* → rounded-s* rounded-r* → rounded-e*
//
// The rewrite is intentionally scoped to class TOKENS inside JSX `className`
// string/template literals and `cn(...)`-style class strings. It matches whole
// tokens only (preceded by a quote, backtick, brace, or whitespace and followed
// by whitespace, quote, backtick, or brace) so it never touches identifiers
// like `controll-er` or CSS custom-property names.
//
// Responsive/state variants are preserved: `md:pl-4`, `hover:ml-2`,
// `group-focus:border-l` all rewrite the trailing utility while keeping the
// variant prefix.
//
// Exemption: a line carrying the marker
//   // design-system-exempt: physical orientation intentional
// (on the same line OR the immediately preceding line) is skipped, for the
// intentionally physical cases called out in the design (chart axes, decorative
// absolute-positioned tilt elements).
//
// Usage (from the frontend package):
//   node scripts/migrate-logical.mjs           # report only (dry run)
//   node scripts/migrate-logical.mjs --apply   # report + apply rewrites
//   node scripts/migrate-logical.mjs --json    # machine-readable report
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(here, '..');
const srcRoot = resolve(frontendRoot, 'src');

const APPLY = process.argv.includes('--apply');
const JSON_OUT = process.argv.includes('--json');

const EXEMPT_MARKER = 'design-system-exempt';

// ---------------------------------------------------------------------------
// Token rewrite table. Each entry maps a physical utility BASE to its logical
// BASE. Order matters: longer/more-specific bases are listed first so e.g.
// `border-l` is considered before a hypothetical `b` prefix.
// ---------------------------------------------------------------------------

/**
 * Rewrite a single class token (already stripped of any responsive/state
 * variant prefix and any leading negative sign). Returns the rewritten token,
 * or null when the token is not a physical inline-axis utility.
 */
function rewriteBase(base) {
  // Ordered [regex, replacement] pairs. Anchored to the full base token.
  const RULES = [
    // padding / margin inline axis: pl/pr/ml/mr → ps/pe/ms/me
    [/^pl(-.+)?$/, 'ps$1'],
    [/^pr(-.+)?$/, 'pe$1'],
    [/^ml(-.+)?$/, 'ms$1'],
    [/^mr(-.+)?$/, 'me$1'],
    // positioning: left/right → start/end (Tailwind inset logical utilities)
    [/^left(-.+)?$/, 'start$1'],
    [/^right(-.+)?$/, 'end$1'],
    // borders: border-l → border-s, border-r → border-e (incl. width/color
    // suffixes like border-l-2, border-l-gray-200)
    [/^border-l(-.+)?$/, 'border-s$1'],
    [/^border-r(-.+)?$/, 'border-e$1'],
    // border radius: rounded-l* → rounded-s*, rounded-r* → rounded-e*
    [/^rounded-l(-.+)?$/, 'rounded-s$1'],
    [/^rounded-r(-.+)?$/, 'rounded-e$1'],
    // scroll padding / scroll margin inline axis
    [/^scroll-pl(-.+)?$/, 'scroll-ps$1'],
    [/^scroll-pr(-.+)?$/, 'scroll-pe$1'],
    [/^scroll-ml(-.+)?$/, 'scroll-ms$1'],
    [/^scroll-mr(-.+)?$/, 'scroll-me$1'],
    // inset-x stays (it's already axis-symmetric); inset-l/r aren't real.
  ];

  for (const [re, repl] of RULES) {
    if (re.test(base)) {
      return base.replace(re, repl).replace(/\$1/g, '');
    }
  }
  return null;
}

/**
 * Rewrite one full class token, preserving a responsive/state variant prefix
 * (everything up to and including the last `:`) and a leading `-` (negative
 * utility). Returns the rewritten token or null if nothing changed.
 */
function rewriteToken(token) {
  const variantMatch = token.match(/^((?:[\w[\]./-]+:)*)(-?)([\w[\]./-]+)$/);
  if (!variantMatch) return null;
  const [, variant, neg, base] = variantMatch;
  const rewritten = rewriteBase(base);
  if (rewritten === null || rewritten === base) return null;
  return `${variant}${neg}${rewritten}`;
}

// ---------------------------------------------------------------------------
// File walking
// ---------------------------------------------------------------------------

/** Recursively collect `.ts`/`.tsx` files under `src`, skipping declaration
 * files and test files (tests assert on literal physical values/classes and
 * must not be rewritten). */
function collectFiles(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === '__tests__' || entry === '__mocks__') continue;
      collectFiles(full, acc);
    } else if (
      ['.ts', '.tsx'].includes(extname(full)) &&
      !full.endsWith('.d.ts') &&
      !/\.(test|spec)\.[jt]sx?$/.test(full) &&
      !/\.property\.test\./.test(full)
    ) {
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Rewrite physical class tokens inside class-string literals on a single line.
 * Returns { line, changes:[{from,to}] }.
 *
 * A "class string" is the content of a single- or double-quoted string or a
 * template literal. We only rewrite tokens that look like Tailwind classes; the
 * whole-token boundary guarantees we never alter substrings of larger words.
 */
function rewriteLine(line) {
  const changes = [];
  // Match the contents of '...' , "..." , and `...` strings.
  const stringRe = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  const newLine = line.replace(stringRe, (full, quote, body) => {
    // A bare single-word string (no whitespace) that is exactly a physical
    // keyword like `left`/`right` is almost always a CSS/prop VALUE
    // (textAlign: 'right', float: 'left', dir, etc.), not a Tailwind class
    // list — never rewrite those. Class lists either contain whitespace or a
    // hyphenated/variant utility token.
    const looksLikeClassList =
      /\s/.test(body.trim()) || /[-:[]/.test(body);
    if (!looksLikeClassList) return full;

    const tokens = body.split(/(\s+)/); // keep whitespace separators
    let touched = false;
    const rebuilt = tokens
      .map((tok) => {
        if (/^\s+$/.test(tok) || tok === '') return tok;
        // Skip template-expression chunks like ${foo}; leave untouched.
        if (tok.includes('${')) return tok;
        const rew = rewriteToken(tok);
        if (rew && rew !== tok) {
          changes.push({ from: tok, to: rew });
          touched = true;
          return rew;
        }
        return tok;
      })
      .join('');
    return touched ? `${quote}${rebuilt}${quote}` : full;
  });
  return { line: newLine, changes };
}

function processFile(file) {
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  const fileChanges = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];

    // Exemption: skip this line if it carries the marker itself, or if the
    // immediately preceding line is a marker-only comment (exempting the next
    // statement, per the design's exemption-marker semantics).
    const prev = i > 0 ? lines[i - 1] : '';
    const selfExempt = raw.includes(EXEMPT_MARKER);
    const prevMarkerOnly =
      prev.includes(EXEMPT_MARKER) && /^\s*(\/\/|\*|\/\*)/.test(prev);
    if (selfExempt || prevMarkerOnly) continue;

    const { line: newLine, changes } = rewriteLine(raw);
    if (changes.length > 0) {
      fileChanges.push({ line: i + 1, changes });
      lines[i] = newLine;
    }
  }

  if (fileChanges.length > 0 && APPLY) {
    writeFileSync(file, lines.join('\n'), 'utf8');
  }
  return fileChanges;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const files = collectFiles(srcRoot);
  const report = [];
  let totalChanges = 0;

  for (const file of files) {
    const changes = processFile(file);
    if (changes.length > 0) {
      const rel = relative(frontendRoot, file).split('\\').join('/');
      const count = changes.reduce((n, c) => n + c.changes.length, 0);
      totalChanges += count;
      report.push({ file: rel, count, changes });
    }
  }

  if (JSON_OUT) {
    console.log(JSON.stringify({ applied: APPLY, totalChanges, files: report }, null, 2));
    return;
  }

  if (report.length === 0) {
    console.warn('[migrate-logical] No physical inline-axis utilities found. Codebase is logical-clean.');
    return;
  }

  console.warn(
    `[migrate-logical] ${APPLY ? 'Rewrote' : 'Found'} ${totalChanges} physical utility token(s) across ${report.length} file(s):`,
  );
  for (const f of report) {
    console.warn(`  ${f.file} (${f.count}):`);
    for (const ch of f.changes) {
      for (const { from, to } of ch.changes) {
        console.warn(`    L${ch.line}: ${from} → ${to}`);
      }
    }
  }
  if (!APPLY) {
    console.warn('\n[migrate-logical] Dry run. Re-run with --apply to write changes.');
  }
}

main();
