// Regenerates all PWA / favicon / apple-touch assets from the master logo SVG.
// Run from the frontend package:  node scripts/generate-icons.mjs
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const pub = resolve(here, '..', 'public');
const svgPath = resolve(pub, 'icons', 'icon.svg');
const svg = readFileSync(svgPath);

const pngSizes = [72, 96, 128, 144, 152, 192, 384, 512];

async function png(size, outPath) {
  await sharp(svg, { density: 384 })
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(outPath);
  console.log('  ✓', outPath.replace(pub, 'public'));
}

(async () => {
  console.log('Generating PWA icons…');
  for (const s of pngSizes) {
    await png(s, resolve(pub, 'icons', `icon-${s}x${s}.png`));
  }

  // Apple touch icon (180×180)
  await png(180, resolve(pub, 'apple-touch-icon.png'));

  // favicon.ico — pack 16/32/48 PNG frames into a single .ico
  console.log('Generating favicon.ico…');
  const icoSizes = [16, 32, 48];
  const buffers = await Promise.all(
    icoSizes.map((s) =>
      sharp(svg, { density: 384 })
        .resize(s, s, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer(),
    ),
  );
  writeFileSync(resolve(pub, 'favicon.ico'), buildIco(buffers, icoSizes));
  console.log('  ✓ public/favicon.ico');
  console.log('Done.');
})();

// Minimal ICO container that embeds PNG frames (supported by all modern browsers).
function buildIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  const entries = [];
  for (let i = 0; i < count; i++) {
    const buf = pngBuffers[i];
    const s = sizes[i];
    const o = i * 16;
    dir.writeUInt8(s >= 256 ? 0 : s, o);     // width
    dir.writeUInt8(s >= 256 ? 0 : s, o + 1); // height
    dir.writeUInt8(0, o + 2);                // palette
    dir.writeUInt8(0, o + 3);                // reserved
    dir.writeUInt16LE(1, o + 4);             // color planes
    dir.writeUInt16LE(32, o + 6);            // bits per pixel
    dir.writeUInt32LE(buf.length, o + 8);    // size of image data
    dir.writeUInt32LE(offset, o + 12);       // offset of image data
    offset += buf.length;
    entries.push(buf);
  }
  return Buffer.concat([header, dir, ...entries]);
}
