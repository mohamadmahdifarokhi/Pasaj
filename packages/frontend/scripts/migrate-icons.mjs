// Icon-migration codemod for the ui-ux-overhaul spec (task 1.13).
//
// Two jobs:
//   1. REPORT (always): scan `src/**/*.{ts,tsx}` and report
//        a) emoji characters used as UI icons (\p{Extended_Pictographic})
//           that appear as the *sole* child of a button/nav/list-item-ish
//           element, or as a standalone JSX text child,
//        b) `@heroicons/react` import statements,
//        c) inline <svg> elements with neither `aria-hidden` nor `aria-label`.
//   2. REWRITE (only with --apply): replace the *safe* subset of emoji-as-icon
//      usages — an emoji that is the ENTIRE JSX text child of an element — with
//      the `<Icon name="..." />` Lucide wrapper, and rewrite any
//      `@heroicons/react` imports to `lucide-react` names by table lookup.
//
// Safety: the rewriter is intentionally conservative. It NEVER touches emoji
// that are mixed with other text (e.g. "🎬 ویدیو", "❤️ لایک", testimonial
// avatars) because those are user-facing copy, not chrome icons. Only an emoji
// that is the complete trimmed child of a JSX element is rewritten.
//
// Usage (from the frontend package):
//   node scripts/migrate-icons.mjs            # report only
//   node scripts/migrate-icons.mjs --apply    # report + apply safe rewrites
//   node scripts/migrate-icons.mjs --json     # machine-readable report
import { readFileSync, writeFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(here, '..');
const srcRoot = resolve(frontendRoot, 'src');

const APPLY = process.argv.includes('--apply');
const JSON_OUT = process.argv.includes('--json');

// ---------------------------------------------------------------------------
// Mapping tables
// ---------------------------------------------------------------------------

/**
 * Emoji → Lucide icon name. Every target is verified to exist in the installed
 * `lucide-react` so rewrites typecheck. Only emoji that are commonly used as
 * standalone UI icons in this codebase are mapped; unmapped emoji are reported
 * but never rewritten.
 */
const EMOJI_TO_LUCIDE = {
  '🛒': 'ShoppingCart',
  '📊': 'BarChart3',
  '⚙️': 'Settings',
  '⚙': 'Settings',
  '👁': 'Eye',
  '👁️': 'Eye',
  '👤': 'User',
  '📤': 'Share2',
  '📭': 'Inbox',
  '🔍': 'Search',
  '🎨': 'Palette',
  '⚠️': 'AlertTriangle',
  '⚠': 'AlertTriangle',
  '🖼': 'Image',
  '🖼️': 'Image',
  '🏠': 'Home',
  '🚀': 'Rocket',
  '📸': 'Camera',
  '🛡': 'Shield',
  '🛡️': 'Shield',
  '💰': 'DollarSign',
  '✅': 'CircleCheck',
  '❌': 'CircleX',
  '📦': 'Package',
  '📁': 'Folder',
  '🔒': 'Lock',
  '⏳': 'Hourglass',
  '🔔': 'Bell',
  '🔕': 'BellOff',
  '🏬': 'Store',
  '🎬': 'Clapperboard',
  '🗑': 'Trash2',
  '🗑️': 'Trash2',
  '✓': 'Check',
  '✕': 'X',
  '✗': 'X',
};

/**
 * Heroicons component name → Lucide name. Used only if a `@heroicons/react`
 * import is ever found (none exist in this codebase today, so this is a
 * forward-looking lookup table).
 */
const HEROICON_TO_LUCIDE = {
  HomeIcon: 'Home',
  MagnifyingGlassIcon: 'Search',
  ShoppingCartIcon: 'ShoppingCart',
  ChartBarIcon: 'BarChart3',
  Cog6ToothIcon: 'Settings',
  CogIcon: 'Settings',
  EyeIcon: 'Eye',
  UserIcon: 'User',
  ShareIcon: 'Share2',
  InboxIcon: 'Inbox',
  ExclamationTriangleIcon: 'AlertTriangle',
  PhotoIcon: 'Image',
  RocketLaunchIcon: 'Rocket',
  CameraIcon: 'Camera',
  ShieldCheckIcon: 'Shield',
  CurrencyDollarIcon: 'DollarSign',
  CheckCircleIcon: 'CircleCheck',
  XCircleIcon: 'CircleX',
  ArchiveBoxIcon: 'Package',
  FolderIcon: 'Folder',
  LockClosedIcon: 'Lock',
  ClockIcon: 'Hourglass',
  BellIcon: 'Bell',
  BellSlashIcon: 'BellOff',
  BuildingStorefrontIcon: 'Store',
  FilmIcon: 'Clapperboard',
  CheckIcon: 'Check',
  XMarkIcon: 'X',
  ChevronLeftIcon: 'ChevronLeft',
  ChevronRightIcon: 'ChevronRight',
  ArrowLeftIcon: 'ArrowLeft',
  ArrowRightIcon: 'ArrowRight',
  PlusIcon: 'Plus',
  TrashIcon: 'Trash2',
};

// ---------------------------------------------------------------------------
// File discovery
// ---------------------------------------------------------------------------

/** Recursively collect `.ts`/`.tsx` files under `dir`, skipping noise dirs. */
function collectFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === 'node_modules' || entry === '.next' || entry === 'dist') continue;
      collectFiles(full, out);
    } else {
      const ext = extname(entry);
      if (ext === '.ts' || ext === '.tsx') out.push(full);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Detection regexes
// ---------------------------------------------------------------------------

// Any extended-pictographic emoji (plus the common VS16 selector & a few
// dingbats that don't carry the property but are used as icons here).
const EMOJI_RE = /(?:\p{Extended_Pictographic}\uFE0F?|[\u2705\u274C\u2713\u2717\u2714\u2716])/u;
const EMOJI_RE_G = new RegExp(EMOJI_RE.source, 'gu');

// An emoji (one or more) that is the COMPLETE trimmed child of a JSX element:
//   >  🎨  <   →  capture the run of emoji between > and <
// Disallows any non-emoji, non-space character between the tags.
const SOLE_EMOJI_CHILD_RE =
  />(\s*(?:(?:\p{Extended_Pictographic}\uFE0F?|[\u2705\u274C\u2713\u2717\u2714\u2716])\s*)+)</gu;

const HEROICON_IMPORT_RE = /import\s+(?:\*\s+as\s+\w+|\{[^}]*\}|\w+)\s+from\s+['"]@heroicons\/react[^'"]*['"];?/g;

// Inline <svg ...> opening tags.
const SVG_OPEN_RE = /<svg\b([^>]*)>/g;

// ---------------------------------------------------------------------------
// Reporting
// ---------------------------------------------------------------------------

function lineOf(content, index) {
  return content.slice(0, index).split('\n').length;
}

function scanFile(file) {
  const content = readFileSync(file, 'utf8');
  const rel = relative(frontendRoot, file).split('\\').join('/');
  const report = { emoji: [], heroicons: [], unlabeledSvg: [] };

  // a) emoji-as-icon (sole child of an element) — these are the rewrite targets
  for (const m of content.matchAll(SOLE_EMOJI_CHILD_RE)) {
    const run = m[1].trim();
    const mapped = EMOJI_TO_LUCIDE[run] ?? null;
    report.emoji.push({
      file: rel,
      line: lineOf(content, m.index),
      emoji: run,
      mappedTo: mapped,
      rewritable: Boolean(mapped),
      kind: 'sole-child',
    });
  }

  // b) @heroicons/react imports
  for (const m of content.matchAll(HEROICON_IMPORT_RE)) {
    report.heroicons.push({
      file: rel,
      line: lineOf(content, m.index),
      statement: m[0],
    });
  }

  // c) inline <svg> with neither aria-hidden nor aria-label
  for (const m of content.matchAll(SVG_OPEN_RE)) {
    const attrs = m[1];
    const hasAriaHidden = /\baria-hidden\b/.test(attrs);
    const hasAriaLabel = /\baria-label\b/.test(attrs);
    const hasRole = /\brole\s*=\s*["']img["']/.test(attrs);
    if (!hasAriaHidden && !hasAriaLabel && !hasRole) {
      report.unlabeledSvg.push({
        file: rel,
        line: lineOf(content, m.index),
      });
    }
  }

  return { content, rel, report };
}

// ---------------------------------------------------------------------------
// Rewriting (only the safe, sole-child emoji subset + heroicons imports)
// ---------------------------------------------------------------------------

/**
 * Compute the relative module specifier from `file` to the Icon component,
 * matching the codebase's relative-import convention (the `@/` alias is
 * defined but unused in source).
 */
function iconImportSpecifier(file) {
  const iconPath = resolve(srcRoot, 'components/ui/Icon');
  let spec = relative(dirname(file), iconPath).split('\\').join('/');
  if (!spec.startsWith('.')) spec = `./${spec}`;
  return spec;
}

/** Ensure a file imports `Icon`; returns updated source. */
function ensureIconImport(source, file) {
  if (/\bimport\s+\{[^}]*\bIcon\b[^}]*\}\s+from\s+['"][^'"]*components\/ui['"]/.test(source)) {
    return source; // Icon already imported from the ui barrel
  }
  if (/from\s+['"][^'"]*components\/ui\/Icon['"]/.test(source)) {
    return source; // Icon already imported directly
  }
  const importLine = `import { Icon } from '${iconImportSpecifier(file)}';\n`;
  // Insert after a 'use client' directive when present (it may be preceded by a
  // license/JSDoc comment block), else at the top of the file.
  const useClient = source.match(/^([\s\S]*?['"]use client['"];?[ \t]*\n)/);
  if (useClient && /['"]use client['"]/.test(useClient[1])) {
    return source.slice(0, useClient[0].length) + importLine + source.slice(useClient[0].length);
  }
  return importLine + source;
}

function rewriteFile(file) {
  const { content, rel } = scanFile(file);
  let updated = content;
  let emojiRewrites = 0;
  let heroRewrites = 0;

  // Rewrite sole-child emoji that have a mapping.
  updated = updated.replace(SOLE_EMOJI_CHILD_RE, (full, inner) => {
    const run = inner.trim();
    const mapped = EMOJI_TO_LUCIDE[run];
    if (!mapped) return full; // unmapped → leave untouched
    emojiRewrites += 1;
    return `><Icon name="${mapped}" aria-hidden /><`;
  });

  // Rewrite @heroicons/react named imports → lucide-react.
  updated = updated.replace(HEROICON_IMPORT_RE, (stmt) => {
    const named = stmt.match(/\{([^}]*)\}/);
    if (!named) {
      // namespace/default import — can't safely remap names, flag inline.
      heroRewrites += 1;
      return `/* TODO(migrate-icons): manual Heroicons→Lucide remap */ ${stmt}`;
    }
    const names = named[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((n) => HEROICON_TO_LUCIDE[n] ?? n);
    heroRewrites += 1;
    return `import { ${[...new Set(names)].join(', ')} } from 'lucide-react';`;
  });

  if (emojiRewrites > 0 && updated !== content) {
    updated = ensureIconImport(updated, file);
  }

  const changed = updated !== content;
  if (changed && APPLY) {
    writeFileSync(file, updated, 'utf8');
  }
  return { rel, changed, emojiRewrites, heroRewrites };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const files = collectFiles(srcRoot);
  const allEmoji = [];
  const allHero = [];
  const allSvg = [];

  for (const file of files) {
    const { report } = scanFile(file);
    allEmoji.push(...report.emoji);
    allHero.push(...report.heroicons);
    allSvg.push(...report.unlabeledSvg);
  }

  const rewriteSummary = [];
  if (APPLY) {
    for (const file of files) {
      const r = rewriteFile(file);
      if (r.changed) rewriteSummary.push(r);
    }
  }

  if (JSON_OUT) {
    console.log(
      JSON.stringify(
        {
          schema: 'ui-ux-overhaul/icon-migration@1',
          mode: APPLY ? 'apply' : 'report',
          counts: {
            emojiSoleChild: allEmoji.length,
            emojiRewritable: allEmoji.filter((e) => e.rewritable).length,
            heroiconsImports: allHero.length,
            unlabeledSvg: allSvg.length,
          },
          emoji: allEmoji,
          heroicons: allHero,
          unlabeledSvg: allSvg,
          rewrites: rewriteSummary,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log('\n=== icon-migration report ===\n');
  console.log(`Scanned ${files.length} files under src/.\n`);

  const rewritable = allEmoji.filter((e) => e.rewritable);
  const nonRewritable = allEmoji.filter((e) => !e.rewritable);

  console.log(`Emoji-as-icon (sole JSX child): ${allEmoji.length}`);
  console.log(`  • rewritable (mapped → Lucide): ${rewritable.length}`);
  console.log(`  • unmapped (left untouched):    ${nonRewritable.length}`);
  console.log(`@heroicons/react imports:        ${allHero.length}`);
  console.log(`Unlabeled inline <svg>:          ${allSvg.length}\n`);

  if (rewritable.length) {
    console.log('--- rewritable emoji ---');
    for (const e of rewritable) {
      console.log(`  ${e.file}:${e.line}  ${e.emoji} → <Icon name="${e.mappedTo}" />`);
    }
    console.log('');
  }
  if (nonRewritable.length) {
    console.log('--- unmapped emoji (review manually) ---');
    for (const e of nonRewritable) {
      console.log(`  ${e.file}:${e.line}  ${e.emoji}`);
    }
    console.log('');
  }
  if (allHero.length) {
    console.log('--- @heroicons/react imports ---');
    for (const h of allHero) console.log(`  ${h.file}:${h.line}  ${h.statement}`);
    console.log('');
  } else {
    console.log('No @heroicons/react imports found in src/ (dependency purge is a no-op).\n');
  }
  if (allSvg.length) {
    console.log(`--- unlabeled inline <svg> (add aria-hidden or aria-label) ---`);
    for (const s of allSvg.slice(0, 50)) console.log(`  ${s.file}:${s.line}`);
    if (allSvg.length > 50) console.log(`  … and ${allSvg.length - 50} more`);
    console.log('');
  }

  if (APPLY) {
    const emojiTotal = rewriteSummary.reduce((n, r) => n + r.emojiRewrites, 0);
    const heroTotal = rewriteSummary.reduce((n, r) => n + r.heroRewrites, 0);
    console.log('=== applied rewrites ===');
    console.log(`  files changed:      ${rewriteSummary.length}`);
    console.log(`  emoji → <Icon>:     ${emojiTotal}`);
    console.log(`  heroicons → lucide: ${heroTotal}`);
    for (const r of rewriteSummary) {
      console.log(`    ${r.rel}  (emoji:${r.emojiRewrites}, hero:${r.heroRewrites})`);
    }
  } else {
    console.log('Report-only mode. Re-run with --apply to perform safe rewrites.');
  }
}

main();
