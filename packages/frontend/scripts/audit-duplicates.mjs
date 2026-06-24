// Duplicate-component audit for the ui-ux-overhaul spec (task 11.8).
//
// Enumerates the frontend's UI components by ROLE and flags any role that is
// served by more than one *active* primitive. A component counts as "resolved"
// (i.e. it no longer contributes to a duplicate) when it is either
//   • removed from the tree entirely, or
//   • annotated with a `@deprecated` JSDoc tag (a deprecation note that points
//     consumers at the canonical primitive).
//
// This encodes the resolution table from design.md → "Duplicate-component
// audit":
//
//   | Role               | Canonical                | Deprecated / removed                         |
//   |--------------------|--------------------------|----------------------------------------------|
//   | Public navigation  | FloatingHeader           | landing/Navbar, TopBar, InstaNav             |
//   | Dashboard nav      | DashboardShell/Sidebar   | DashboardNav (removed)                        |
//   | Search             | MarketplaceSearch        | SmartSearch (kept as the data widget)         |
//
// Modals/sheets are intentionally NOT failed here: per design they converge on
// a shared `<Sheet>` primitive in a future phase (recorded as a TODO), and the
// landing action panel is governed by the landing-page-redesign spec.
//
// Usage (from the frontend package):
//   node scripts/audit-duplicates.mjs           # human-readable report
//   node scripts/audit-duplicates.mjs --json     # machine-readable report
//
// Exit code: 0 when every role's duplicates are resolved, 1 otherwise. The
// non-zero exit lets CI gate Requirement 12.3.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(here, '..');

const JSON_OUT = process.argv.includes('--json');

// ---------------------------------------------------------------------------
// Role definitions
// ---------------------------------------------------------------------------
//
// Each role lists the *canonical* primitive (the one survivor) plus every
// component file that historically served the same role. A role passes when
// at most the canonical primitive is active; every other member must be either
// missing (removed) or `@deprecated`.

/**
 * @typedef {{
 *   role: string,
 *   canonical: string,
 *   members: string[],
 *   retained?: string[],
 *   note?: string,
 * }} RoleDef
 *
 * - `members`  — every file that historically served the role. Each must be the
 *                canonical primitive, removed, or `@deprecated`.
 * - `retained` — files intentionally kept because they serve an *adjacent*
 *                role (e.g. a data widget vs. a chrome wrapper). Reported for
 *                transparency, never failed.
 */

/** @type {RoleDef[]} */
const ROLES = [
  {
    role: 'Public navigation (top chrome)',
    canonical: 'src/components/navigation/FloatingHeader.tsx',
    members: [
      'src/components/navigation/FloatingHeader.tsx',
      'src/components/landing/Navbar.tsx',
      'src/components/TopBar.tsx',
      'src/components/InstaNav.tsx',
    ],
    note: 'StorefrontHeader keeps shop-specific chrome BELOW the header; it is not a navigation primitive and is not counted here.',
  },
  {
    role: 'Dashboard navigation',
    canonical: 'src/components/dashboard/DashboardShell.tsx',
    members: [
      'src/components/dashboard/DashboardShell.tsx',
      'src/components/DashboardNav.tsx',
    ],
  },
  {
    role: 'Marketplace search chrome',
    canonical: 'src/components/marketplace/MarketplaceSearch.tsx',
    members: [
      'src/components/marketplace/MarketplaceSearch.tsx',
    ],
    // SmartSearch is the standalone data+results widget (a different role); it
    // is reused by the Marketplace page as the data layer, not duplicated.
    retained: ['src/components/SmartSearch.tsx'],
    note: 'SmartSearch is retained as the data/results widget (different role); MarketplaceSearch owns the explore-page search chrome.',
  },
];

// Components whose role-overlap is deferred by design (NOT a failure here).
const DEFERRED = [
  {
    role: 'Modals / sheets',
    note: 'Converge ContentModal / ExploreItemModal on a shared <Sheet> primitive in a future phase (out of scope for this task). The landing action panel is governed by landing-page-redesign.',
    members: [
      'src/components/ui/Modal.tsx',
      'src/components/ContentModal.tsx',
      'src/components/ExploreItemModal.tsx',
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Returns true when the file exists. */
function fileExists(relPath) {
  return existsSync(resolve(frontendRoot, relPath));
}

/** Returns true when the file carries a `@deprecated` JSDoc tag. */
function isDeprecated(relPath) {
  const abs = resolve(frontendRoot, relPath);
  if (!existsSync(abs)) return false;
  const content = readFileSync(abs, 'utf8');
  return /@deprecated\b/.test(content);
}

/** Classifies a member file for a role. */
function classifyMember(relPath, canonical) {
  if (relPath === canonical) {
    return { file: relPath, status: 'canonical' };
  }
  if (!fileExists(relPath)) {
    return { file: relPath, status: 'removed' };
  }
  if (isDeprecated(relPath)) {
    return { file: relPath, status: 'deprecated' };
  }
  return { file: relPath, status: 'active-duplicate' };
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

function auditRole(roleDef) {
  const members = roleDef.members.map((m) => classifyMember(m, roleDef.canonical));
  const offenders = members.filter((m) => m.status === 'active-duplicate');
  const retained = (roleDef.retained ?? []).map((m) => ({
    file: m,
    status: fileExists(m) ? 'retained' : 'removed',
  }));
  return {
    role: roleDef.role,
    canonical: roleDef.canonical,
    note: roleDef.note,
    members,
    retained,
    passed: offenders.length === 0,
    offenders,
  };
}

function main() {
  const results = ROLES.map(auditRole);
  const passed = results.every((r) => r.passed);

  if (JSON_OUT) {
    console.log(
      JSON.stringify(
        {
          schema: 'ui-ux-overhaul/duplicate-audit@1',
          passed,
          roles: results,
          deferred: DEFERRED,
        },
        null,
        2,
      ),
    );
    process.exit(passed ? 0 : 1);
  }

  console.log('\n=== duplicate-component audit ===\n');
  for (const r of results) {
    const mark = r.passed ? 'OK ' : 'XX ';
    console.log(`${mark}${r.role}`);
    console.log(`     canonical: ${r.canonical}`);
    for (const m of r.members) {
      if (m.status === 'canonical') continue;
      const label =
        m.status === 'removed'
          ? 'removed'
          : m.status === 'deprecated'
            ? 'deprecated (note present)'
            : 'ACTIVE DUPLICATE — resolve';
      console.log(`       • ${m.file}: ${label}`);
    }
    for (const m of r.retained) {
      console.log(`       • ${m.file}: retained (adjacent role)`);
    }
    if (r.note) console.log(`     note: ${r.note}`);
    console.log('');
  }

  console.log('--- deferred by design (not failed) ---');
  for (const d of DEFERRED) {
    console.log(`  ${d.role}`);
    console.log(`     ${d.note}`);
  }
  console.log('');

  if (passed) {
    console.log('Result: PASS — no unresolved duplicate UI primitives.\n');
  } else {
    console.log('Result: FAIL — unresolved duplicate UI primitives remain (see XX above).\n');
  }
  process.exit(passed ? 0 : 1);
}

main();
