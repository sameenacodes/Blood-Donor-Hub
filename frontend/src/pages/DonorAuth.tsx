import AuthLayout from '../components/AuthLayout'; import PageHero, { Stepper } from '../components/Shell'; import { HeartPulse as HeroIcon } from 'lucide-react';
import { useState } from 'react'; import { useNavigate, Link } from 'react-router-dom'; import api from '../api'; import { useAuth } from '../context/Auth';
const BG = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']; const inp = 'w-full input';
export default function DonorAuth({ mode }: { mode: 'login' | 'register' }) {
  const reg = mode === 'register'; const nav = useNavigate(); const { login } = useAuth();
  const [f, setF] = useState<Record<string, string>>({ name: '', email: '', phone: '', password: '', blood_group: 'O+', city: '', travel_radius_km: '10', age: '', weight_kg: '', gender: 'MALE', latitude: '', longitude: '' });
  const [err, setErr] = useState(''); const [consent, setConsent] = useState(false); const set = (k: string, v: string) => setF(p => ({ ...p, [k]: v }));
  const locate = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { set('latitude', String(p.coords.latitude)); set('longitude', String(p.coords.longitude)); }, () => setErr('Location permission denied. Enter coordinates manually.')) : setErr('Geolocation not supported.');
  async function submit() {
    setErr('');
    if (reg && !consent) return setErr('Please accept the consent statement to register.');
    try {
      const body: any = reg ? { ...f, age: +f.age, weight_kg: +f.weight_kg, consent, travel_radius_km: +f.travel_radius_km, latitude: f.latitude ? +f.latitude : undefined, longitude: f.longitude ? +f.longitude : undefined } : { email: f.email, password: f.password };
      Object.keys(body).forEach(k => body[k] === '' && delete body[k]);
      const { data } = await api.post(`/api/auth/donor/${mode}`, body); login(data.token); nav('/donor/dashboard');
    } catch (e: any) { setErr(e.response?.data?.error || 'Request failed'); }
  }
  const field = (k: string, label: string, type = 'text') => <label className="block text-sm font-medium">{label}<input className={inp} type={type} value={f[k]} onChange={e => set(k, e.target.value)} /></label>;
  return (<AuthLayout heading={reg ? 'Be the reason someone gets home tonight.' : 'Welcome back, lifesaver.'} sub="Join a network of donors that responds in minutes when it matters most." points={['Instant alerts for compatible emergencies near you', 'You decide when you are available', 'Your contact details stay private until you accept']}><h1 className="font-display text-3xl font-extrabold">{reg ? 'Become a Donor' : 'Donor Login'}</h1><p className="text-slate-500">{reg ? 'Takes less than a minute.' : 'Login to see emergency requests.'}</p>
    <div className={`mt-6 grid gap-4 ${reg ? 'sm:grid-cols-2' : ''}`}>
      {reg && <>{field('name', 'Full name')}{field('phone', 'Phone')}</>}{field('email', 'Email', 'email')}{field('password', 'Password (min 8)', 'password')}
      {reg && <>
        <label className="block text-sm font-medium">Blood group<select className={inp} value={f.blood_group} onChange={e => set('blood_group', e.target.value)}>{BG.map(b => <option key={b}>{b}</option>)}</select></label>
        {field('age', 'Age (18-65)', 'number')}{field('weight_kg', 'Weight in kg (min 45)', 'number')}<label className="block text-sm font-medium">Gender<select className={inp} value={f.gender} onChange={e => set('gender', e.target.value)}><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select></label>{field('city', 'City')}{field('travel_radius_km', 'Travel radius (km)', 'number')}
        <button type="button" onClick={locate} className="rounded-full border border-ua-border px-4 py-2 text-sm font-semibold hover:bg-red-50 sm:col-span-2 sm:justify-self-start">Use my location</button>
        <label className="flex items-start gap-2 text-xs sm:col-span-2"><input type="checkbox" className="mt-0.5" checked={consent} onChange={e => setConsent(e.target.checked)} />I confirm I am healthy and eligible to donate, and I consent to UrgentAlert storing my details and location to contact me for emergencies. My contact details are shown to a requester only after I accept.</label><p className="text-xs text-slate-500 sm:col-span-2">Location {f.latitude ? 'captured.' : 'is needed to receive nearby emergency alerts.'}</p></>}
    </div>
    {err && <p className="mt-3 text-sm text-ua-red">{err}</p>}
    <button onClick={submit} className="mt-5 w-full rounded-full bg-ua-red py-3 font-semibold text-white">{reg ? 'Register' : 'Login'}</button>
    {!reg && <p className="mt-2 text-center text-sm"><Link to="/forgot-password" className="underline">Forgot password?</Link></p>}
    <p className="mt-3 text-center text-sm">{reg ? <Link to="/donor/login" className="underline">Already a donor? Login</Link> : <Link to="/donor/register" className="underline">New donor? Register</Link>}</p></AuthLayout>);
}
