import { ReactNode } from 'react'; import { motion } from 'framer-motion'; import { Check } from 'lucide-react';
const Cell = ({ cls, size, d }: { cls: string; size: number; d: number }) => <motion.div className={`absolute rounded-full bg-white/10 ring-1 ring-white/20 ${cls}`} style={{ width: size, height: size }} animate={{ y: [0, -26, 0], scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 6 + d, delay: d, ease: 'easeInOut' }}><div className="absolute inset-[28%] rounded-full bg-black/10" /></motion.div>;
export default function AuthLayout({ heading, sub, points, children }: { heading: string; sub: string; points: string[]; children: ReactNode }) {
  return (<div className="grid min-h-[calc(100vh-70px)] lg:grid-cols-[1fr_1.2fr]">
    <div className="relative hidden overflow-hidden bg-gradient-to-br from-ua-navy via-[#3b1626] to-ua-red p-12 text-white lg:flex lg:flex-col lg:justify-center">
      <Cell cls="-left-10 top-10" size={180} d={0} /><Cell cls="right-10 top-24" size={90} d={1} /><Cell cls="bottom-24 right-24" size={150} d={2} /><Cell cls="bottom-10 left-16" size={70} d={1.5} />
      <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:26px_26px]" />
      <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }} className="relative max-w-md">
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold ring-1 ring-white/30">One Emergency. One Match. One Life Saved.</span>
        <h2 className="mt-5 font-display text-4xl font-extrabold leading-tight">{heading}</h2><p className="mt-3 text-red-100">{sub}</p>
        <ul className="mt-8 space-y-3">{points.map((p, i) => <motion.li key={p} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.12 }} className="flex items-center gap-3"><span className="grid h-6 w-6 place-items-center rounded-full bg-white/20"><Check size={14} /></span>{p}</motion.li>)}</ul></motion.div>
      <svg viewBox="0 0 400 40" className="absolute bottom-6 left-0 w-full opacity-30" preserveAspectRatio="none" aria-hidden="true"><motion.path d="M0 20 H120 L140 4 L165 36 L185 20 H400" fill="none" stroke="#fff" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1, 1] }} transition={{ repeat: Infinity, duration: 3 }} /></svg></div>
    <div className="flex items-center justify-center px-4 py-10 md:px-10"><motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="card w-full max-w-2xl p-6 md:p-9">{children}</motion.div></div></div>);
}
