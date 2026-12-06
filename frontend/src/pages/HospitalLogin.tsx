import AuthLayout from '../components/AuthLayout'; import PageHero, { Stepper } from '../components/Shell'; import { ShieldCheck as HeroIcon } from 'lucide-react';
import { useState } from 'react'; import { useNavigate } from 'react-router-dom'; import { ShieldCheck } from 'lucide-react'; import api from '../api'; import { useAuth } from '../context/Auth';
export default function HospitalLogin() {
  const [email, setE] = useState(''); const [password, setP] = useState(''); const [err, setErr] = useState(''); const { login } = useAuth(); const nav = useNavigate();
  async function submit() { try { const { data } = await api.post('/api/auth/hospital/login', { email, password }); login(data.token); nav('/hospital/dashboard'); } catch { setErr('Invalid credentials'); } }
  const inp = 'mt-1 w-full input';
  return (<AuthLayout heading="Confirm every donation, safely." sub="Verify the donor check-in code, then confirm or reject the donation." points={['Donor shows a one-time check-in code or QR', 'Units are counted only after you confirm', 'Every confirmation is audit logged']}><h1 className="font-display text-3xl font-extrabold">Hospital Staff Login</h1><p className="mb-2 text-slate-500">Authorized hospital staff only.</p>
    <label className="mt-5 block text-sm font-medium">Email<input className={inp} value={email} onChange={e => setE(e.target.value)} /></label>
    <label className="mt-3 block text-sm font-medium">Password<input className={inp} type="password" value={password} onChange={e => setP(e.target.value)} /></label>
    {err && <p className="mt-2 text-sm text-ua-red">{err}</p>}<button onClick={submit} className="mt-5 w-full rounded-full bg-ua-navy py-3 font-semibold text-white">Login</button></AuthLayout>);
}
