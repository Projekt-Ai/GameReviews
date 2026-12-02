// File colors: the tab color a review has wherever it shows up as a save file.
//
// - GOTY reviews use their theme color (below).
// - Every other review gets a generated color the first time it's published, stored in
//   src/data/file-colors.json and never changed after that (scripts/assign-file-colors.mjs).
//
// Plain JS with no Astro imports: shared by the site and by the Node script that registers colors.

// content themes (they style the review page); a GOTY review's theme color is also its file color
export const THEME_COLORS = {
  cassette: "#b98cff",
  barrel: "#d9a35f",
  e33: "#e8c96b",
  metaphor: "#ff6b6b",
  xc3: "#4fd1e8",
  wilds: "#7ee0a1",
};

// hues of the GOTY theme colors: generated colors keep their distance from these
export const RESERVED_COLORS = [THEME_COLORS.cassette, THEME_COLORS.e33, THEME_COLORS.metaphor, THEME_COLORS.xc3];

const SATURATION = 0.78;
const LIGHTNESS = 0.68; // light enough for the dark tab text, same feel as the rest of the palette

export function isGotyThemed(data) {
  return Boolean(data.gotyYear) && Boolean(THEME_COLORS[data.theme]);
}

export function hexToHue(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

function hslToHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function hueDistance(a, b) {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

/**
 * The next file color: the hue farthest from every color already in use (GOTY hues + taken).
 * Deterministic: ties go to the lowest hue, so every machine picks the same color.
 */
export function nextFileColor(takenHexes = []) {
  const taken = [...RESERVED_COLORS, ...takenHexes].map(hexToHue);
  let bestHue = 0;
  let bestDistance = -1;
  for (let h = 0; h < 360; h++) {
    const distance = Math.min(...taken.map((t) => hueDistance(h, t)));
    if (distance > bestDistance) {
      bestDistance = distance;
      bestHue = h;
    }
  }
  return hslToHex(bestHue, SATURATION, LIGHTNESS);
}

/** Order in which new colors are handed out: publish date, then title. */
export function publishOrder(a, b) {
  return a.pubDate - b.pubDate || a.title.localeCompare(b.title);
}
