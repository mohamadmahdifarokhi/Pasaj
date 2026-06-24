// Hygiene baseline-VERIFY script for the ui-ux-overhaul spec (task 11.9).
//
// Re-runs the three hygiene gates captured by `capture-baseline.mjs` — ESLint,
// `tsc --noEmit`, and `next build` — and DIFFS the fresh result against the
// committed `.overhaul-baseline.json` snapshot.
//
// It asserts (Requirements 12.1, 12.2, 12.7):
//   - zero NEW ESLint errors/warnings per file vs the baseline,
//   - zero NEW TypeScript errors per file vs the baseline,
//   - zero NEW `next build` errors/warnings vs the baseline,
//   - and (a proxy for 12.7) that `next build` console output stays clean.
//
// "New" means: a count for a given (tool, file) that EXCEEDS the baseline
// count for the same key, or any error/warning attributed to a file that does
// not appear in the baseline at all. Reductions (fewer problems than baseline)
// are always allowed and reported as improvements.
//
// Exit code 0 = no regressions; exit code 1 = regression(s) found or a tool
// could not be executed.
//
// Usage (from the frontend package):
//   node scripts/verify-baseline.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(here, '..');
const baselinePath = resolve(frontendRoot, '.overhaul-baseline.json');

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: frontendRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    error: result.error ? String(result.error.message ?? result.error) : null,
  };
}

function toRelative(filePath) {
  const abs = isAbsolute(filePath) ? filePath : resolve(frontendRoot, filePath);
  return relative(frontendRoot, abs).split('\\').join('/');
}

function addCounts(perFile, file, errors, warnings) {
  const key = toRelative(file);
  const entry = perFile[key] ?? { errors: 0, warnings: 0 };
  entry.errors += errors;
  entry.warnings += warnings;
  perFile[key] = entry;
}

// --- gate capture (mirrors capture-baseline.mjs) ---------------------------
function captureEslint() {
  const res = run('npx', [
    'eslint',
    'src',
    '--ext',
    '.ts,.tsx,.js,.jsx',
    '--format',
    'json',
  ]);
  const snapshot = { ran: false, perFile: {}, totalErrors: 0, totalWarnings: 0, note: null };
  if (res.error) {
    snapshot.note = `eslint could not be executed: ${res.error}`;
    return snapshot;
  }
  let report;
  try {
    report = JSON.parse(res.stdout);
  } catch {
    snapshot.note = 'eslint did not emit parseable JSON output';
    return snapshot;
  }
  snapshot.ran = true;
  for (const file of report) {
    const errors = file.errorCount ?? 0;
    const warnings = file.warningCount ?? 0;
    if (errors === 0 && warnings === 0) continue;
    addCounts(snapshot.perFile, file.filePath, errors, warnings);
    snapshot.totalErrors += errors;
    snapshot.totalWarnings += warnings;
  }
  return snapshot;
}

function captureTypescript() {
  const res = run('npx', ['tsc', '--noEmit', '--pretty', 'false']);
  const snapshot = { ran: false, perFile: {}, totalErrors: 0, totalWarnings: 0, note: null };
  if (res.error) {
    snapshot.note = `tsc could not be executed: ${res.error}`;
    return snapshot;
  }
  snapshot.ran = true;
  const output = `${res.stdout}\n${res.stderr}`;
  const diagnostic = /^(.+?)\((\d+),(\d+)\):\s+(error|warning)\s+TS\d+:/;
  for (const line of output.split('\n')) {
    const match = diagnostic.exec(line.trim());
    if (!match) continue;
    const [, file, , , severity] = match;
    if (severity === 'error') {
      addCounts(snapshot.perFile, file, 1, 0);
      snapshot.totalErrors += 1;
    } else {
      addCounts(snapshot.perFile, file, 0, 1);
      snapshot.totalWarnings += 1;
    }
  }
  return snapshot;
}

function captureNextBuild() {
  const res = run('npx', ['next', 'build']);
  const snapshot = { ran: false, warnings: [], totalErrors: 0, totalWarnings: 0, note: null };
  if (res.error) {
    snapshot.note = `next build could not be executed: ${res.error}`;
    return snapshot;
  }
  snapshot.ran = true;
  const output = `${res.stdout}\n${res.stderr}`;
  const warningLine = /(warning|warn)\b/i;
  const errorLine = /^(.*\b)?error\b/i;
  for (const raw of output.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (warningLine.test(line)) {
      snapshot.warnings.push(line);
      snapshot.totalWarnings += 1;
    } else if (errorLine.test(line)) {
      snapshot.totalErrors += 1;
    }
  }
  return snapshot;
}

// --- diffing ---------------------------------------------------------------
/**
 * Compare a fresh per-file map against the baseline per-file map and collect
 * regressions (counts that exceed the baseline for the same file).
 */
function diffPerFile(toolName, basePerFile = {}, freshPerFile = {}) {
  const regressions = [];
  for (const [file, fresh] of Object.entries(freshPerFile)) {
    const base = basePerFile[file] ?? { errors: 0, warnings: 0 };
    const newErrors = fresh.errors - base.errors;
    const newWarnings = fresh.warnings - base.warnings;
    if (newErrors > 0 || newWarnings > 0) {
      regressions.push({
        tool: toolName,
        file,
        baseline: base,
        current: fresh,
        newErrors: Math.max(0, newErrors),
        newWarnings: Math.max(0, newWarnings),
      });
    }
  }
  return regressions;
}

function main() {
  let baseline;
  try {
    baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  } catch (err) {
    console.error(
      `[verify-baseline] Could not read baseline at ${toRelative(baselinePath)}: ${err.message}`,
    );
    console.error('[verify-baseline] Run `node scripts/capture-baseline.mjs` first.');
    process.exit(1);
  }

  console.warn('[verify-baseline] Running ESLint…');
  const eslint = captureEslint();
  console.warn('[verify-baseline] Running tsc --noEmit…');
  const typescript = captureTypescript();
  console.warn('[verify-baseline] Running next build…');
  const nextBuild = captureNextBuild();

  const unrunnable = [
    ['eslint', eslint],
    ['tsc', typescript],
    ['next build', nextBuild],
  ].filter(([, tool]) => !tool.ran);
  if (unrunnable.length > 0) {
    for (const [name, tool] of unrunnable) {
      console.error(`[verify-baseline] ${name} could not be executed: ${tool.note}`);
    }
    process.exit(1);
  }

  const baseTools = baseline.tools ?? {};
  const regressions = [
    ...diffPerFile('eslint', baseTools.eslint?.perFile, eslint.perFile),
    ...diffPerFile('typescript', baseTools.typescript?.perFile, typescript.perFile),
  ];

  // next build is not per-file; diff totals directly.
  const baseBuild = baseTools.nextBuild ?? { totalErrors: 0, totalWarnings: 0 };
  const newBuildErrors = nextBuild.totalErrors - (baseBuild.totalErrors ?? 0);
  const newBuildWarnings = nextBuild.totalWarnings - (baseBuild.totalWarnings ?? 0);
  if (newBuildErrors > 0 || newBuildWarnings > 0) {
    regressions.push({
      tool: 'next build',
      file: '(build output)',
      baseline: { errors: baseBuild.totalErrors ?? 0, warnings: baseBuild.totalWarnings ?? 0 },
      current: { errors: nextBuild.totalErrors, warnings: nextBuild.totalWarnings },
      newErrors: Math.max(0, newBuildErrors),
      newWarnings: Math.max(0, newBuildWarnings),
    });
  }

  // Report totals (informational).
  const freshTotals = {
    errors: eslint.totalErrors + typescript.totalErrors + nextBuild.totalErrors,
    warnings: eslint.totalWarnings + typescript.totalWarnings + nextBuild.totalWarnings,
  };
  const baseTotals = baseline.totals ?? { errors: 0, warnings: 0 };
  console.warn(
    `[verify-baseline] Totals — baseline: ${baseTotals.errors} errors / ${baseTotals.warnings} warnings; ` +
      `current: ${freshTotals.errors} errors / ${freshTotals.warnings} warnings.`,
  );

  if (regressions.length === 0) {
    console.warn(
      '[verify-baseline] ✔ Zero new errors/warnings vs baseline. Hygiene gate (Req 12.1, 12.2) satisfied.',
    );
    process.exit(0);
  }

  console.error(`[verify-baseline] ✖ ${regressions.length} regression(s) detected:`);
  for (const r of regressions) {
    console.error(
      `  [${r.tool}] ${r.file}: +${r.newErrors} errors, +${r.newWarnings} warnings ` +
        `(baseline ${r.baseline.errors}/${r.baseline.warnings} → current ${r.current.errors}/${r.current.warnings})`,
    );
  }
  process.exit(1);
}

main();
