import { ReactNode, ComponentType } from 'react'; import { motion } from 'framer-motion'; import { Check } from 'lucide-react';
export default function PageHero({ icon: Icon, children, className = '' }: { icon: ComponentType<any>; children: ReactNode; className?: string }) {
  return (<motion.div initial={{ opacity: 0, y: 20, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5 }} className={`relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-ua-navy via-[#3b1626] to-ua-red p-6 text-white shadow-xl md:p-8 ${className}`}>
    <motion.div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" animate={{ scale: [1, 1.3, 1] }} transition={{ repeat: Infinity, duration: 5 }} />
    <motion.div className="absolute -bottom-12 left-1/3 h-40 w-40 rounded-full bg-rose-400/25 blur-2xl" animate={{ y: [0, -18, 0] }} transition={{ repeat: Infinity, duration: 6 }} />
    <svg viewBox="0 0 400 40" className="absolute bottom-0 left-0 w-full opacity-20" preserveAspectRatio="none" aria-hidden="true"><motion.path d="M0 20 H120 L140 4 L165 36 L185 20 H400" fill="none" stroke="#fff" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1, 1] }} transition={{ repeat: Infinity, duration: 3 }} /></svg>
    <div className="relative flex items-center gap-4"><motion.div whileHover={{ rotate: 12, scale: 1.1 }} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur"><Icon size={24} /></motion.div>
      <h1 className="font-display text-2xl font-extrabold md:text-3xl">{children}</h1></div></motion.div>);
}
const STEPS = [['CREATED', 'Received'], ['MATCHING', 'Matching'], ['DONORS_NOTIFIED', 'Donors alerted'], ['PARTIALLY_FULFILLED', 'Partly secured'], ['FULFILLED', 'Fulfilled']];
export function Stepper({ status }: { status: string }) {
  const cur = STEPS.findIndex(s => s[0] === status);
  if (cur < 0) return <p className="mt-2 inline-block rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-ua-red">{status.split('_').join(' ')}</p>;
  return (<div className="mt-3 flex items-start">{STEPS.map(([k, l], i) => <div key={k} className="relative flex-1 text-center">
    {i > 0 && <div className="absolute right-1/2 top-3.5 h-0.5 w-full bg-slate-200"><motion.div className="h-full bg-green-500" initial={{ width: 0 }} animate={{ width: i <= cur ? '100%' : 0 }} transition={{ duration: 0.6 }} /></div>}
    <motion.div animate={i === cur && cur < 4 ? { boxShadow: ['0 0 0 0 rgba(220,32,43,.5)', '0 0 0 10px rgba(220,32,43,0)'] } : {}} transition={{ repeat: Infinity, duration: 1.6 }} className={`relative z-10 mx-auto grid h-7 w-7 place-items-center rounded-full text-xs font-bold text-white ${i < cur || cur === 4 ? 'bg-green-500' : i === cur ? 'bg-ua-red' : 'bg-slate-300'}`}>{i < cur || cur === 4 ? <Check size={14} /> : i + 1}</motion.div>
    <p className={`mt-1 text-[11px] font-semibold ${i <= cur ? 'text-ua-navy' : 'text-slate-400'}`}>{l}</p></div>)}</div>);
}
