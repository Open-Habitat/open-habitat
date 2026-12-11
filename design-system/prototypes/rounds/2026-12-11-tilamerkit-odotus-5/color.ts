// Colour arithmetic for the round: OKLCH to hex, WCAG contrast and the
// OKLab distance (x100) the earlier rounds used. Nothing here is product code.

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const rgb = (h: string) => [1, 3, 5].map((i) => toLin(Number.parseInt(h.slice(i, i + 2), 16) / 255)) as [number, number, number];

export function fromLch(L: number, C: number, h: number): { hex: string; clip: boolean } {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const raw = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  const hex = raw.map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, "0")).join("");
  return { hex: `#${hex}`, clip: raw.some((v) => v < -0.001 || v > 1.001) };
}

/** The most chromatic colour of this lightness and hue that fits sRGB, at most C. */
export function fit(L: number, h: number, C: number): string {
  for (let c = C; c > 0; c -= 0.002) {
    const r = fromLch(L, c, h);
    if (!r.clip) return r.hex;
  }
  return fromLch(L, 0, h).hex;
}

export function lab(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function lch(hex: string): { L: number; C: number; h: number } {
  const [L, a, b] = lab(hex);
  return { L, C: Math.hypot(a, b), h: (((Math.atan2(b, a) * 180) / Math.PI) + 360) % 360 };
}
export const dist = (a: string, b: string): number => {
  const x = lab(a);
  const y = lab(b);
  return Math.round(100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]));
};
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a: string, b: string): string => {
  const [x, y] = [lum(a), lum(b)];
  return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(1);
};
