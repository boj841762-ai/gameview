// The brush box. Each brush is its own set of parameters and layers. Per dab, the shader draws the width, the
// elongation, the sharpness of the tip, the bend and the number of vertices from a NORMAL distribution (mean +
// sigma), so most strokes are middling and the rare outliers give the picture its life. The seed drives all of it.
//
//  sw, sl      sigma of width / length multipliers (mean 1)
//  tip, sTip   mean and sigma of tip sharpness 0 (blunt) .. 1 (needle)
//  tail        how much the starting end is tapered
//  bend        sigma of the curve of the stroke
//  n, sn       mean and sigma of extra polygon vertices: vertices = 4 + round(clamp(n + sn*g, 0, 3))   (4..7)
//  jit         random displacement of every vertex of the polygon
//  square      super-ellipse exponent of the outline: 2 round, 6 near-rectangular
//  blunt       1: a chisel head (two vertices at the front), 0: a vertex at the tip
//  dry         how much of the stroke runs dry (bristle gaps) toward its end
//  bf          bristles across the stroke
//  streak      how much of the second loaded colour is dragged along the stroke
//  impasto     thickness of the paint (raking light)
//  edgeAmp/Freq noise bending the SDF of the outline, so the edge is ragged
//  rim         paint piled at the edge
//  soft        edge softness (glaze)
//  speck       tooth holes (dry paper shows through)
//  fade        transparency along the length
//  opaLo/Hi    range of the stroke's opacity
//  spec        gloss of wet paint
//  warp        low-frequency distortion of the outline
export interface BrushDef {
  name: string;
  info: string;
  sw: number; sl: number; tip: number; sTip: number; tail: number; bend: number; n: number; sn: number; jit: number;
  square: number; blunt: number; dry: number; bf: number; streak: number; impasto: number; edgeAmp: number;
  edgeFreq: number; rim: number; soft: number; speck: number; fade: number; opaLo: number; opaHi: number;
  spec: number; warp: number;
}

export const BRUSH_KEYS = [
  'sw', 'sl', 'tip', 'sTip', 'tail', 'bend', 'n', 'sn', 'jit', 'square', 'blunt', 'dry', 'bf', 'streak', 'impasto',
  'edgeAmp', 'edgeFreq', 'rim', 'soft', 'speck', 'fade', 'opaLo', 'opaHi', 'spec', 'warp',
] as const;

export const BRUSHES: BrushDef[] = [
  { name: 'Широкая', info: 'мазок щётки: 4–6 вершин, густая краска, валик по краю',
    sw: 0.3, sl: 0.24, tip: 0.1, sTip: 0.08, tail: 0.04, bend: 0.1, n: 1.0, sn: 0.9, jit: 0.09, square: 2.6, blunt: 1,
    dry: 0.1, bf: 14, streak: 0.55, impasto: 1.0, edgeAmp: 0.1, edgeFreq: 1.0, rim: 0.45, soft: 0, speck: 0.04, fade: 0.18,
    opaLo: 0.92, opaHi: 1, spec: 0.5, warp: 0.08 },
  { name: 'Плоская', info: 'плоская кисть: прямоугольник, сухие борозды щетины',
    sw: 0.22, sl: 0.28, tip: 0, sTip: 0.05, tail: 0, bend: 0.06, n: 0.2, sn: 0.7, jit: 0.05, square: 5.0, blunt: 1,
    dry: 0.28, bf: 26, streak: 0.65, impasto: 0.85, edgeAmp: 0.05, edgeFreq: 1.2, rim: 0.3, soft: 0, speck: 0.08, fade: 0.25,
    opaLo: 0.88, opaHi: 1, spec: 0.35, warp: 0.05 },
  { name: 'Сухая', info: 'сухая кисть: рваный край, штрихи щетины, пробелы',
    sw: 0.25, sl: 0.35, tip: 0.35, sTip: 0.15, tail: 0.15, bend: 0.12, n: 1.5, sn: 1.0, jit: 0.12, square: 2.2, blunt: 0,
    dry: 0.62, bf: 42, streak: 0.5, impasto: 0.5, edgeAmp: 0.22, edgeFreq: 1.8, rim: 0.1, soft: 0, speck: 0.35, fade: 0.55,
    opaLo: 0.75, opaHi: 0.95, spec: 0.15, warp: 0.12 },
  { name: 'Острая', info: 'круглая заострённая кисть: игла, изгиб траектории',
    sw: 0.2, sl: 0.28, tip: 0.75, sTip: 0.15, tail: 0.25, bend: 0.28, n: 1.0, sn: 0.7, jit: 0.07, square: 2.0, blunt: 0,
    dry: 0.1, bf: 22, streak: 0.5, impasto: 0.65, edgeAmp: 0.06, edgeFreq: 1.2, rim: 0.3, soft: 0, speck: 0.03, fade: 0.12,
    opaLo: 0.95, opaHi: 1, spec: 0.45, warp: 0.05 },
  { name: 'Пятно', info: 'пятно: 6–7 вершин, сильное искажение края шумом',
    sw: 0.3, sl: 0.25, tip: 0, sTip: 0.1, tail: 0, bend: 0.1, n: 2.5, sn: 0.8, jit: 0.2, square: 2.0, blunt: 0,
    dry: 0.14, bf: 12, streak: 0.4, impasto: 0.8, edgeAmp: 0.26, edgeFreq: 1.5, rim: 0.5, soft: 0, speck: 0.2, fade: 0.1,
    opaLo: 0.9, opaHi: 1, spec: 0.5, warp: 0.18 },
  { name: 'Лессировка', info: 'мягкий прозрачный слой: дымка, свет, небо',
    sw: 0.3, sl: 0.3, tip: 0.2, sTip: 0.1, tail: 0.1, bend: 0.12, n: 2.0, sn: 0.8, jit: 0.15, square: 2.2, blunt: 0,
    dry: 0.08, bf: 8, streak: 0.3, impasto: 0, edgeAmp: 0.15, edgeFreq: 0.8, rim: 0, soft: 0.7, speck: 0, fade: 0.35,
    opaLo: 0.6, opaHi: 1, spec: 0, warp: 0.15 },
  { name: 'Листовая', info: 'гранёный мазок листвы: острые углы, чистый срез',
    sw: 0.25, sl: 0.22, tip: 0.25, sTip: 0.15, tail: 0.1, bend: 0.06, n: 1.5, sn: 0.8, jit: 0.16, square: 2.3, blunt: 0,
    dry: 0.05, bf: 16, streak: 0.45, impasto: 0.6, edgeAmp: 0.03, edgeFreq: 1.5, rim: 0.25, soft: 0, speck: 0, fade: 0.05,
    opaLo: 0.96, opaHi: 1, spec: 0.35, warp: 0.03 },
];

export const BR = { BROAD: 0, FLAT: 1, DRY: 2, POINT: 3, BLOT: 4, GLAZE: 5, LEAF: 6 };

export function brushGLSL() {
  const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  let s = `struct Brush { ${BRUSH_KEYS.map((k) => `float ${k};`).join(' ')} };\nBrush brushOf(int t) {\n Brush b;\n`;
  BRUSHES.forEach((br, i) => {
    s += ` ${i === 0 ? '' : 'else '}if (t == ${i}) { ${BRUSH_KEYS.map((k) => `b.${k} = ${f((br as any)[k])};`).join(' ')} }\n`;
  });
  s += ' return b;\n}\n';
  return s;
}
