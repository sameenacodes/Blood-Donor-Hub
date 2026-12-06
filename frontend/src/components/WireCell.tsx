import { useMemo } from 'react'; import { motion, useReducedMotion } from 'framer-motion';
// Real 3D torus wireframe (thick red-blood-cell shape) projected to 2D. Brightness follows depth.
function build(tiltDeg: number, yawDeg: number) {
  const R = 50, r = 30, N = 26, M = 12, ax = (tiltDeg * Math.PI) / 180, ay = (yawDeg * Math.PI) / 180;
  const pt = (u: number, v: number) => {
    let x = (R + r * Math.cos(v)) * Math.cos(u), y = (R + r * Math.cos(v)) * Math.sin(u), z = r * 0.85 * Math.sin(v);
    let y1 = y * Math.cos(ax) - z * Math.sin(ax), z1 = y * Math.sin(ax) + z * Math.cos(ax); y = y1; z = z1;
    const x2 = x * Math.cos(ay) + z * Math.sin(ay), z2 = -x * Math.sin(ay) + z * Math.cos(ay);
    return { x: x2, y, z: z2 };
  };
  const loops: { d: string; o: number; w: number }[] = [];
  const poly = (pts: { x: number; y: number; z: number }[], w: number) => { const z = pts.reduce((a, p) => a + p.z, 0) / pts.length; loops.push({ d: 'M' + pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L') + 'Z', o: Math.max(0.12, Math.min(1, 0.55 + z / 90)), w }); };
  for (let i = 0; i < N; i++) poly([...Array(25)].map((_, k) => pt((i / N) * 2 * Math.PI, (k / 24) * 2 * Math.PI)), 0.9);
  for (let j = 0; j < M; j++) poly([...Array(61)].map((_, k) => pt((k / 60) * 2 * Math.PI, (j / M) * 2 * Math.PI)), j % 3 === 0 ? 1.4 : 0.8);
  return loops;
}
export default function WireCell({ size, cls, tilt = 55, spin = 40, d = 0, blur = 0 }: { size: number; cls: string; tilt?: number; spin?: number; d?: number; blur?: number }) {
  const loops = useMemo(() => build(90 - tilt + 12, 15 + (d % 3) * 14), [tilt, d]);
  const reduce = useReducedMotion(); const lowEnd = ((navigator as any).hardwareConcurrency || 8) <= 4;
  if ((reduce || lowEnd) && size < 250) return null; // fewer decorative cells on weak devices
  return (<motion.div className={`pointer-events-none absolute ${cls}`} style={{ width: size, height: size, filter: `drop-shadow(0 0 14px rgba(244,63,94,.6)) blur(${blur}px)` }} animate={reduce ? undefined : { y: [0, -22, 0] }} transition={{ repeat: Infinity, duration: 8 + d, delay: d, ease: 'easeInOut' }} aria-hidden="true">
    <motion.svg viewBox="-92 -92 184 184" width="100%" height="100%" animate={reduce ? undefined : { rotate: [0, 360] }} transition={{ repeat: Infinity, duration: spin, ease: 'linear' }}>
      {loops.map((l, i) => <path key={i} d={l.d} fill="none" stroke="#FB7185" strokeOpacity={l.o} strokeWidth={l.w} />)}</motion.svg></motion.div>);
}
