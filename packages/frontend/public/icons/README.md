# PWA Icons

All icons in this directory are generated from the single master file
[`icon.svg`](./icon.svg) — the Pasaj brand mark (an arcade-passage portal in the
signature Instagram-spectrum gradient).

## Files

- `icon.svg` — master vector source (edit this, then regenerate)
- `icon-{72,96,128,144,152,192,384,512}x{...}.png` — PWA manifest icons
- `../apple-touch-icon.png` — 180×180 iOS home-screen icon
- `../favicon.ico` — multi-resolution favicon (16/32/48)

## Regenerating

Whenever `icon.svg` changes, regenerate every raster asset with the bundled
script (uses `sharp`, already a frontend dependency):

```bash
# from packages/frontend
node scripts/generate-icons.mjs
```

This rewrites all PNG sizes, the apple-touch-icon, and `favicon.ico` so the
whole app stays in sync with the master SVG.

> The React `LogoMark` in `src/components/Logo.tsx` mirrors this same artwork as
> inline SVG (so headers/nav render crisply at any size and animate). Keep the
> two in sync when changing the design.
