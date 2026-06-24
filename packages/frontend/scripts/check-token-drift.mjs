// MASTER.md ↔ globals.css token drift-check for the ui-ux-overhaul spec.
//
// Enforces `design-system/pasaj/MASTER.md` as the SINGLE SOURCE OF TRUTH for
// the design-token values. The pipeline is one-directional:
//
//     MASTER.md  ──►  globals.css :root
//
// This script parses every `--token: value` pair declared in MASTER.md's
// token tables and every declaration in the top-level `:root` block of
// `src/app/globals.css`, then asserts that each MASTER token exists in
// globals.css with an equivalent value. It exits non-zero on any mismatch or
// missing token so CI can block drift.
//
// Tokens that exist only in globals.css (e.g. app-specific `--header-h`,
// `--accent-*`) are NOT failures — MASTER.md is the source of truth for the
// design system, not an exhaustive list of every CSS variable. They are
// reported as informational notes.
//
// Usage (from the frontend package):
//   node scripts/check-token-drift.mjs
//
// Exit codes:
//   0  globals.css is consistent with MASTER.md
//   1  drift detected (value mismatch or missing token), or a source file
//      could not be read / parsed.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(here, '..');
const repoRoot = resolve(frontendRoot, '..', '..');

const masterPath = resolve(repoRoot, 'design-system/pasaj/MASTER.md');
const globalsPath = resolve(frontendRoot, 'src/app/globals.css');

/**
 * Normalise a CSS value for semantic comparison: lowercase and strip ALL
 * whitespace. This makes `rgba(2,6,23,0.4)` (MASTER) and `rgba(2, 6, 23, 0.4)`
 * (globals.css) compare equal while still detecting real value differences.
 */
function normaliseValue(value) {
  return value.toLowerCase().replace(/\s+/g, '');
}

// A cell/value that looks like a real CSS token value rather than prose.
const VALUE_LIKE = /^(#|\d|clamp\(|cubic-bezier\(|rgba?\()/i;

/**
 * Parse `--token → value` pairs from the Markdown tables in MASTER.md.
 *
 * Two table shapes are supported:
 *   1. `| Role | Hex | Token | Notes |`  (token in one cell, value in another)
 *   2. `| Token | Value | ... |`         (token first, value second)
 *
 * For each table row we locate the cell that is exactly a `--token` reference
 * (after stripping backticks) and the first other value-like cell.
 */
function parseMasterTokens(source) {
  const tokens = new Map();
  const strip = (cell) => cell.replace(/`/g, '').trim();

  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('|')) continue;
    // Drop the leading/trailing pipe, then split into cells.
    const cells = line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map(strip);

    // Skip separator rows like |---|---|
    if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) continue;

    const tokenIndex = cells.findIndex((c) => /^--[\w-]+$/.test(c));
    if (tokenIndex === -1) continue;

    const valueIndex = cells.findIndex(
      (c, i) => i !== tokenIndex && VALUE_LIKE.test(c),
    );
    if (valueIndex === -1) continue;

    tokens.set(cells[tokenIndex], cells[valueIndex]);
  }
  return tokens;
}

/**
 * Parse `--token: value;` declarations from the TOP-LEVEL `:root` block of
 * globals.css. Indented `:root` blocks inside `@media` queries (e.g. the
 * reduced-motion override that collapses motion tokens to 0ms) are
 * deliberately ignored — they are conditional overrides, not the canonical
 * token values.
 */
function parseGlobalsTokens(source) {
  // `^:root` (no leading whitespace) only matches the top-level block; the
  // block has no nested braces so `[^}]*` reaches its closing brace.
  const match = source.match(/^:root\s*\{([^}]*)\}/m);
  if (!match) {
    return null;
  }
  const tokens = new Map();
  const declaration = /(--[\w-]+)\s*:\s*([^;]+);/g;
  let decl;
  while ((decl = declaration.exec(match[1])) !== null) {
    tokens.set(decl[1], decl[2].trim());
  }
  return tokens;
}

function readSource(path, label) {
  try {
    return readFileSync(path, 'utf8');
  } catch (err) {
    console.error(`[check-token-drift] Could not read ${label}: ${path}`);
    console.error(`  ${String(err && err.message ? err.message : err)}`);
    process.exit(1);
  }
}

function main() {
  const masterSource = readSource(masterPath, 'MASTER.md');
  const globalsSource = readSource(globalsPath, 'globals.css');

  const masterTokens = parseMasterTokens(masterSource);
  const globalsTokens = parseGlobalsTokens(globalsSource);

  if (!masterTokens.size) {
    console.error(
      '[check-token-drift] No tokens parsed from MASTER.md — refusing to pass.',
    );
    process.exit(1);
  }
  if (globalsTokens === null) {
    console.error(
      '[check-token-drift] No top-level :root block found in globals.css.',
    );
    process.exit(1);
  }

  const mismatches = [];
  const missing = [];

  for (const [token, masterValue] of masterTokens) {
    if (!globalsTokens.has(token)) {
      missing.push({ token, masterValue });
      continue;
    }
    const cssValue = globalsTokens.get(token);
    if (normaliseValue(masterValue) !== normaliseValue(cssValue)) {
      mismatches.push({ token, masterValue, cssValue });
    }
  }

  // Informational: tokens present in globals.css but absent from MASTER.md.
  const extra = [...globalsTokens.keys()].filter((t) => !masterTokens.has(t));

  console.log(
    `[check-token-drift] MASTER.md tokens: ${masterTokens.size} | globals.css :root tokens: ${globalsTokens.size}`,
  );

  if (mismatches.length) {
    console.error(
      `\n[check-token-drift] ${mismatches.length} value mismatch(es) (MASTER.md is source of truth):`,
    );
    for (const { token, masterValue, cssValue } of mismatches) {
      console.error(`  ✗ ${token}`);
      console.error(`      MASTER.md   : ${masterValue}`);
      console.error(`      globals.css : ${cssValue}`);
    }
  }

  if (missing.length) {
    console.error(
      `\n[check-token-drift] ${missing.length} token(s) defined in MASTER.md but missing from globals.css :root:`,
    );
    for (const { token, masterValue } of missing) {
      console.error(`  ✗ ${token} (expected: ${masterValue})`);
    }
  }

  if (extra.length) {
    console.log(
      `\n[check-token-drift] ${extra.length} globals.css token(s) not in MASTER.md (allowed, informational):`,
    );
    console.log(`  ${extra.join(', ')}`);
  }

  if (mismatches.length || missing.length) {
    console.error(
      `\n[check-token-drift] FAIL — drift detected. Update globals.css to match MASTER.md.`,
    );
    process.exit(1);
  }

  console.log(
    `\n[check-token-drift] OK — all ${masterTokens.size} MASTER.md tokens match globals.css :root.`,
  );
  process.exit(0);
}

main();
