/**
 * Unified White-Background Publication Color Palette
 * (Nature / Econometrica / Financial Times monograph palette)
 */
export const EDITORIAL_PALETTE = {
  // Canvas & Structural Surfaces
  canvasWhite: '#ffffff',
  alabasterIvory: '#f9f8f4',
  alabasterBorder: '#d6d3cb',
  oceanPearl: '#eef4f8',
  landNeutral: '#efeae0',
  graticule: '#cbd5e1',
  gridline: '#e2e8f0',
  axisSpine: '#94a3b8',

  // Editorial Chrome
  goldKicker: '#9a7332',
  goldHairline: '#b08d57',
  subtitleSlate: '#475569',
  footerSlate: '#64748b',

  // Harmonized Publication Data Series (Zero Default Rainbows)
  obsidian: '#0f172a',        // Ground Truth / Primary Ink
  prussianBlue: '#1d4e89',    // Proposed / Primary Series
  emeraldTeal: '#0f766e',     // Secondary Proposed Series
  burnishedGold: '#b07d2b',   // Highlight / Accent Series
  terracotta: '#c86d2d',      // Alternative / Unconstrained Baseline
  imperialClaret: '#9f1d35',  // Naive / Shock / Warning Series
  velvetPlum: '#6b3fa0',      // ML / Tree Baseline

  // 6-Stop Sequential Heat / Risk Ramp (on white)
  heatRamp: ['#efeae0', '#e5cca3', '#d99252', '#b5383c', '#7a1632', '#3b0a1c'] as const,
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Interpolates a normalized scalar t in [0, 1] along the 6-stop Publication Heat Ramp
 * (#efeae0 -> #e5cca3 -> #d99252 -> #b5383c -> #7a1632 -> #3b0a1c)
 */
export function sampleEditorialHeatRampRgb(tRaw: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, tRaw));
  const stops = EDITORIAL_PALETTE.heatRamp;
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const [r1, g1, b1] = hexToRgb(stops[idx]);
  const [r2, g2, b2] = hexToRgb(stops[idx + 1]);
  return [
    Math.round(r1 + (r2 - r1) * localT),
    Math.round(g1 + (g2 - g1) * localT),
    Math.round(b1 + (b2 - b1) * localT),
  ];
}

export function sampleEditorialHeatRampHex(tRaw: number): string {
  const [r, g, b] = sampleEditorialHeatRampRgb(tRaw);
  return `rgb(${r}, ${g}, ${b})`;
}
