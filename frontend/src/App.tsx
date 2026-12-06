import { Suspense, lazy, useState, useEffect } from 'react';
import { Routes, Route, Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Droplet, Phone, Sun, Moon, ChevronDown, Stethoscope, ShieldCheck, Building2 } from 'lucide-react'; import { useTheme } from './context/Theme'; import { useLang } from './context/Lang';
import { Protected, useAuth } from './context/Auth'; const DonorAuth = lazy(() => import('./pages/DonorAuth')); const DonorDashboard = lazy(() => import('./pages/DonorDashboard'));
const BankLogin = lazy(() => import('./pages/BankLogin'));
const BankDashboard = lazy(() => import('./pages/BankDashboard'));
const DonorHistory = lazy(() => import('./pages/DonorHistory'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const HospitalLogin = lazy(() => import('./pages/HospitalLogin'));
const HospitalDashboard = lazy(() => import('./pages/HospitalDashboard'));
const AdminLogin = lazy(() => import('./pages/AdminLogin')); const AdminDashboard = lazy(() => import('./pages/AdminDashboard')); const BloodBankFallback = lazy(() => import('./pages/BloodBankFallback'));
import Backdrop from './components/Backdrop'; import Home from './pages/Home'; const RequestBlood = lazy(() => import('./pages/RequestBlood')); const Track = lazy(() => import('./pages/Track'));
// "Staff" dropdown: hospital desk and admin logins (kept out of the patient/donor menu items).
function StaffMenu({ dark }: { dark: boolean }) {
  const [open, setOpen] = useState(false); const { t } = useLang();
  useEffect(() => { if (!open) return; const close = () => setOpen(false); document.addEventListener('click', close); return () => document.removeEventListener('click', close); }, [open]);
  const item = `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${dark ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'}`;
  return (<div className="relative hidden md:block">
    <button onClick={e => { e.stopPropagation(); setOpen(o => !o); }} aria-haspopup="menu" aria-expanded={open} className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium ${dark ? 'text-slate-300 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100'}`}>{t('Staff')}<ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} /></button>
    <AnimatePresence>{open && <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} role="menu" className={`absolute right-0 mt-2 w-56 rounded-xl border p-1 shadow-2xl ${dark ? 'border-white/10 bg-[#0B1220]' : 'border-slate-200 bg-white'}`}>
      <Link to="/hospital/login" role="menuitem" className={item}><Stethoscope size={16} className="text-ua-red" />Hospital staff login</Link>
      <Link to="/bank/login" role="menuitem" className={item}><Building2 size={16} className="text-ua-red" />Blood bank staff login</Link>
      <Link to="/admin/login" role="menuitem" className={item}><ShieldCheck size={16} className="text-ua-red" />Admin login</Link></motion.div>}</AnimatePresence></div>);
}
export default function App() {
  const loc = useLocation(); const { token, role } = useAuth(); const hide = loc.pathname.startsWith('/admin') || loc.pathname.startsWith('/hospital') || loc.pathname.startsWith('/bank'); const { theme, toggle } = useTheme(); const { t, lang, toggleLang } = useLang(); const dark = theme === 'dark'; const isHome = loc.pathname === '/';
  const lk = ({ isActive }: { isActive: boolean }) => `hidden rounded-full px-3 py-1.5 text-sm font-medium md:block ${isActive ? (dark ? 'bg-white/10 text-rose-300' : 'bg-red-50 text-ua-red') : (dark ? 'text-slate-300 hover:bg-white/10' : 'text-slate-600 hover:bg-slate-100')}`;
  return (<div className="flex min-h-screen flex-col">{!isHome && <Backdrop />}
    <motion.nav initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} className={`sticky top-0 z-30 flex items-center justify-between px-4 py-3 md:px-8 ${dark ? "border-b border-white/10 bg-[#070B14]/70 text-white backdrop-blur-xl" : "glass"}`}>
      <Link to="/" className="flex items-center gap-2 font-display text-xl font-extrabold">
        <motion.span animate={{ scale: [1, 1.18, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-ua-red to-rose-600 text-white shadow-lg"><Droplet size={18} fill="white" /></motion.span>Urgent<span className="text-ua-red">Alert</span></Link>
      <div className="flex items-center gap-1">
        <NavLink to="/" end className={lk}>{t('Home')}</NavLink><NavLink to="/blood-bank-fallback" className={lk}>{t('Blood Banks')}</NavLink><NavLink to="/donor/register" className={lk}>{t('Become a Donor')}</NavLink>
        <NavLink to={token ? (role === 'ADMIN' ? '/admin/dashboard' : role === 'HOSPITAL' ? '/hospital/dashboard' : role === 'BANK' ? '/bank/dashboard' : '/donor/dashboard') : '/donor/login'} className={lk}>{t(token ? 'Dashboard' : 'Donor Login')}</NavLink>
        {role !== 'ADMIN' && role !== 'HOSPITAL' && role !== 'BANK' && <StaffMenu key={loc.pathname} dark={dark} />}
        <button onClick={toggleLang} aria-label="Language" title="தமிழ் / English" className={`ml-1 rounded-full px-3 py-1.5 text-sm font-bold ${dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{lang === 'en' ? 'தமிழ்' : 'EN'}</button>
        <button onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title="Switch theme" className={`ml-1 grid h-9 w-9 place-items-center rounded-full ${dark ? 'bg-white/10 text-amber-300 hover:bg-white/20' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}><AnimatePresence mode="wait" initial={false}><motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>{dark ? <Sun size={18} /> : <Moon size={18} />}</motion.span></AnimatePresence></button>
        <Link to="/request-blood" className="ml-2 animate-glow rounded-full bg-ua-red px-5 py-2 text-sm font-bold text-white">{t('Request Blood')}</Link>
      </div></motion.nav>
    <motion.main key={loc.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex-1 pb-10">
      <Suspense fallback={<div className="mx-auto mt-24 h-40 max-w-3xl animate-pulse rounded-2xl bg-slate-400/20" />}><Routes location={loc}><Route path="/" element={<Home />} /><Route path="/request-blood" element={<RequestBlood />} /><Route path="/voice-assistant" element={<RequestBlood />} /><Route path="/track/:code" element={<Track />} />
        <Route path="/donor/register" element={<DonorAuth mode="register" />} /><Route path="/donor/login" element={<DonorAuth mode="login" />} /><Route path="/donor/dashboard" element={<Protected><DonorDashboard /></Protected>} />
        <Route path="/blood-bank-fallback" element={<BloodBankFallback />} /><Route path="/bank/login" element={<BankLogin />} /><Route path="/bank/dashboard" element={<Protected role="BANK"><BankDashboard /></Protected>} /><Route path="/forgot-password" element={<ForgotPassword />} /><Route path="/reset-password" element={<ResetPassword />} /><Route path="/donor/history" element={<Protected><DonorHistory /></Protected>} /><Route path="/hospital/login" element={<HospitalLogin />} /><Route path="/hospital/dashboard" element={<Protected role="HOSPITAL"><HospitalDashboard /></Protected>} /><Route path="/admin/login" element={<AdminLogin />} /><Route path="/admin/dashboard" element={<Protected role="ADMIN"><AdminDashboard /></Protected>} /><Route path="*" element={<Home />} /></Routes></Suspense>
    </motion.main>
    {!hide && <footer className={`${dark ? "" : "mt-16"} bg-ua-navy px-6 py-10 text-slate-300`}><div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 md:flex-row">
      <div><p className="font-display text-xl font-extrabold text-white">Urgent<span className="text-ua-red">Alert</span></p><p className="mt-1 text-sm">One Emergency. One Match. One Life Saved.</p><p className="mt-3 max-w-md text-xs text-slate-400">Donor matching is an initial filter only. Final transfusion compatibility and cross-matching must be confirmed by qualified medical professionals.</p></div>
      <div className="text-sm"><a href="tel:108" className="flex items-center gap-2 font-semibold text-white"><Phone size={16} />Medical emergency: call 108</a><div className="mt-3 flex flex-col gap-1"><Link to="/request-blood">Request blood</Link><Link to="/donor/register">Become a donor</Link><Link to="/admin/login">Admin login</Link><Link to="/hospital/login">Hospital staff login</Link><Link to="/bank/login">Blood bank staff login</Link></div></div></div>
      <p className="mx-auto mt-6 max-w-6xl border-t border-white/10 pt-4 text-xs text-slate-500">Final-year B.E. CSE project. Demonstration platform.</p></footer>}
  </div>);
}
