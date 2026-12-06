import { useEffect, useState } from 'react'; import { Building2 } from 'lucide-react'; import PageHero from '../components/Shell'; import api from '../api'; import { useAuth } from '../context/Auth';
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export default function BankDashboard() {
  const { logout } = useAuth(); const [bank, setBank] = useState<any>(null); const [vals, setVals] = useState<Record<string, string>>({}); const [msg, setMsg] = useState('');
  const load = async () => {
    try { setBank((await api.get('/api/bank/me')).data); const s = (await api.get('/api/bank/stock')).data; const v: Record<string, string> = {}; GROUPS.forEach(g => { v[g] = String(s.find((x: any) => x.blood_group === g)?.units_available ?? 0); }); setVals(v); }
    catch (e: any) { setMsg(e.response?.data?.error || 'Could not load your blood bank.'); if (e.response?.status === 401) logout(); }
  };
  useEffect(() => { load(); }, []);
  async function save(g: string) {
    const n = Number(vals[g]); if (!Number.isInteger(n) || n < 0) return setMsg('Enter a whole number of units (0 or more).');
    try { await api.put('/api/bank/stock', { blood_group: g, units_available: n }); setMsg(`${g} stock saved: ${n} unit(s).`); } catch (e: any) { setMsg(e.response?.data?.error || 'Save failed'); }
  }
  return (<div className="mx-auto max-w-4xl px-6 py-10"><div className="flex items-start gap-3"><PageHero className="flex-1" icon={Building2}>Blood Bank Stock</PageHero><button onClick={logout} className="rounded-full border border-ua-border px-4 py-1 text-sm">Logout</button></div>
    {bank && <p className="mb-3 font-semibold">{bank.name}<span className="ml-2 text-sm font-normal text-slate-500">{bank.address}</span></p>}
    <p className="mb-4 text-sm text-slate-500">Update the units you currently hold. Patients are shown only blood banks with stock above zero, so keep this accurate.</p>
    {msg && <p className="mb-3 text-sm">{msg}</p>}
    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">{GROUPS.map(g => <div key={g} className="card p-4"><p className="text-xl font-extrabold">{g}</p>
      <input className="input mt-2" type="number" min={0} value={vals[g] ?? ''} onChange={e => setVals(v => ({ ...v, [g]: e.target.value }))} />
      <button onClick={() => save(g)} className="mt-2 w-full rounded-full bg-ua-red py-1.5 text-sm font-semibold text-white">Save</button></div>)}</div></div>);
}
