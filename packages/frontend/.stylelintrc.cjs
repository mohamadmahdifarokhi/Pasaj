/**
 * Stylelint configuration for the ui-ux-overhaul spec (task 11.9).
 *
 * Goal: ban physical inline-axis CSS properties in NEW CSS (CSS Modules and
 * other authored stylesheets) so the codebase stays RTL-correct via logical
 * properties (Requirements 9.8, 12.5). Authors must use the logical
 * equivalents:
 *
 *   padding-left  / padding-right  -> padding-inline-start / padding-inline-end
 *   margin-left   / margin-right   -> margin-inline-start  / margin-inline-end
 *   border-left   / border-right   -> border-inline-start  / border-inline-end
 *   left          / right          -> inset-inline-start   / inset-inline-end
 *
 * Exemption: where a physical orientation is genuinely intentional (chart axis
 * labels, fixed-position decorative elements), disable the rule for the
 * specific declaration with a standard Stylelint inline comment, e.g.:
 *
 *   .axis-label {
 *     // design-system-exempt: physical orientation intentional for chart axis
 *     left: 0; // stylelint-disable-line declaration-property-value-disallowed-list
 *   }
 *
 * Scope notes:
 * - `src/app/globals.css` is exempted as a whole. It deliberately houses the
 *   legacy RTL physical-flip utility overrides (`[dir="rtl"] .left-0 { ... }`)
 *   and safe-area `env(safe-area-inset-left/right)` padding, which are
 *   intentional physical-orientation rules that predate the logical-property
 *   convention and are additive/non-breaking per the Phase 0 design.
 * - The disallowed-list matches the physical longhand properties exactly so it
 *   never flags logical properties (`padding-inline-*`, `margin-inline-*`,
 *   `inset-inline-*`, `border-inline-*`).
 */
module.exports = {
  rules: {
    'declaration-property-value-disallowed-list': {
      '/^(left|right|margin-(left|right)|padding-(left|right)|border-(left|right))$/':
        ['/.+/'],
    },
  },
  overrides: [
    {
      // globals.css intentionally retains legacy physical RTL-flip utilities
      // and safe-area insets (see Phase 0 token design — additive, non-breaking).
      files: ['src/app/globals.css'],
      rules: {
        'declaration-property-value-disallowed-list': null,
      },
    },
  ],
};
