// Hygiene baseline-capture script for the ui-ux-overhaul spec.
//
// Runs the three hygiene gates — ESLint, `tsc --noEmit`, and `next build` —
// and writes a JSON snapshot of warning/error counts (per file where the tool
// reports a location) to `packages/frontend/.overhaul-baseline.json`.
//
// This snapshot is the reference point for the Req 12.1 / 12.2 zero-new-warning
// gate that Phase 5 verifies (see scripts comparison in task 11.9).
//
// Usage (from the frontend package):
//   node scripts/capture-baseline.mjs
//
// The script never throws on a failing gate: a gate that reports problems is a
// valid baseline. It only exits non-zero if it cannot run a tool at all.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontendRoot = resolve(here, '..');
const outPath = resolve(frontendRoot, '.overhaul-baseline.json');

/**
 * Run a command in the frontend package, capturing stdout/stderr without
 * letting a non-zero exit code abort the script.
 */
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

/** Normalise an absolute or relative path to a frontend-relative POSIX path. */
function toRelative(filePath) {
  const abs = isAbsolute(filePath) ? filePath : resolve(frontendRoot, filePath);
  return relative(frontendRoot, abs).split('\\').join('/');
}

/** Merge a single file's counts into the per-file accumulator. */
function addCounts(perFile, file, errors, warnings) {
  const key = toRelative(file);
  const entry = perFile[key] ?? { errors: 0, warnings: 0 };
  entry.errors += errors;
  entry.warnings += warnings;
  perFile[key] = entry;
}

// ---------------------------------------------------------------------------
// 1. ESLint — machine-readable JSON gives per-file error/warning counts.
// ---------------------------------------------------------------------------
function captureEslint() {
  const res = run('npx', [
    'eslint',
    'src',
    '--ext',
    '.ts,.tsx,.js,.jsx',
    '--format',
    'json',
  ]);

  const snapshot = {
    ran: false,
    exitCode: res.status,
    totalErrors: 0,
    totalWarnings: 0,
    perFile: {},
    note: null,
  };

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

// ---------------------------------------------------------------------------
// 2. TypeScript — `tsc --noEmit` errors, parsed per file from the diagnostics.
// ---------------------------------------------------------------------------
function captureTypescript() {
  const res = run('npx', ['tsc', '--noEmit', '--pretty', 'false']);

  const snapshot = {
    ran: false,
    exitCode: res.status,
    totalErrors: 0,
    totalWarnings: 0,
    perFile: {},
    note: null,
  };

  if (res.error) {
    snapshot.note = `tsc could not be executed: ${res.error}`;
    return snapshot;
  }

  snapshot.ran = true;
  const output = `${res.stdout}\n${res.stderr}`;
  // Lines look like: src/foo.tsx(12,3): error TS1234: message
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

// ---------------------------------------------------------------------------
// 3. next build — capture the warning line count from build output.
// ---------------------------------------------------------------------------
function captureNextBuild() {
  const res = run('npx', ['next', 'build']);

  const snapshot = {
    ran: false,
    exitCode: res.status,
    totalErrors: 0,
    totalWarnings: 0,
    warnings: [],
    note: null,
  };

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

function main() {
  console.warn('[capture-baseline] Running ESLint…');
  const eslint = captureEslint();
  console.warn('[capture-baseline] Running tsc --noEmit…');
  const typescript = captureTypescript();
  console.warn('[capture-baseline] Running next build…');
  const nextBuild = captureNextBuild();

  const baseline = {
    schema: 'ui-ux-overhaul/baseline@1',
    capturedAt: new Date().toISOString(),
    node: process.version,
    tools: { eslint, typescript, nextBuild },
    totals: {
      errors:
        eslint.totalErrors + typescript.totalErrors + nextBuild.totalErrors,
      warnings:
        eslint.totalWarnings +
        typescript.totalWarnings +
        nextBuild.totalWarnings,
    },
  };

  writeFileSync(outPath, `${JSON.stringify(baseline, null, 2)}\n`, 'utf8');
  console.warn(
    `[capture-baseline] Wrote ${toRelative(outPath)} — ${baseline.totals.errors} errors, ${baseline.totals.warnings} warnings.`,
  );

  // A tool that could not be executed at all is a hard failure; failing gates
  // (with parseable output) are a valid baseline.
  const unrunnable = [eslint, typescript, nextBuild].filter(
    (tool) => !tool.ran,
  );
  if (unrunnable.length > 0) {
    console.error(
      `[capture-baseline] ${unrunnable.length} tool(s) could not be executed; baseline is incomplete.`,
    );
    process.exit(1);
  }
}

main();
