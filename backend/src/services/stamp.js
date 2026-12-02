import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/*
 * The company's official round stamp (backend/assets/rtl-stamp.png: blue ink on a transparent
 * background), placed on joining letters and certificates. It is rendered with a light ink
 * texture (uneven pressure, speckle, slightly rough edges) and a small tilt so it reads as
 * stamped rather than printed. Each document gets its own stable angle and ink pattern.
 * To change the stamp, replace that image (square, transparent background).
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const STAMP_FILE = path.resolve(here, '../../assets/rtl-stamp.png');

let artUri = null;
function stampArt() {
  if (!artUri) artUri = `data:image/png;base64,${fs.readFileSync(STAMP_FILE).toString('base64')}`;
  return artUri;
}

/** The stamp as SVG (600 × 600 artboard). `seed` varies the ink so each document looks individually stamped. */
export function stampSvg({ seed = 7, tilt = -9 } = {}) {
  const S = 600, c = S / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
  <defs>
    <filter id="ink" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed}" result="fine"/>
      <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.6" result="speck"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="2" seed="${seed + 11}" result="press"/>
      <feColorMatrix in="press" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 0.5" result="pressure"/>
      <feComposite in="speck" in2="pressure" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="mask"/>
      <feComposite in="SourceGraphic" in2="mask" operator="in" result="inked"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="${seed + 3}" result="warp"/>
      <feDisplacementMap in="inked" in2="warp" scale="4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
  <g filter="url(#ink)" opacity="0.93" transform="rotate(${tilt} ${c} ${c})">
    <image href="${stampArt()}" x="6" y="6" width="${S - 12}" height="${S - 12}"/>
  </g>
</svg>`;
}

/** A stable seed and tilt per document, so each one looks individually stamped (and stays the same on re-download). */
export function stampStyle(ref = '') {
  let h = 0;
  for (const ch of String(ref)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { seed: 3 + (h % 40), tilt: -15 + (h % 11) };
}

const cache = new Map();
/** The stamp as a transparent PNG (cached). */
export async function stampPng({ size = 640, seed = 7, tilt = -9 } = {}) {
  const key = `${size}:${seed}:${tilt}`;
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  if (!cache.has(key)) {
    cache.set(key, await sharp(Buffer.from(stampSvg({ seed, tilt })), { density: 72 * (size / 600) })
      .resize(size, size).png({ compressionLevel: 9 }).toBuffer());
  }
  return cache.get(key);
}
