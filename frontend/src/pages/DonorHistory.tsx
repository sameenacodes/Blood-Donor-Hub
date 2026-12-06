import { useEffect, useState } from 'react'; import { Link } from 'react-router-dom'; import { Award, Download } from 'lucide-react'; import PageHero from '../components/Shell'; import api from '../api';
export default function DonorHistory() {
  const [p, setP] = useState<any>(null); const [rows, setRows] = useState<any[]>([]); const [err, setErr] = useState('');
  useEffect(() => { api.get('/api/donors/profile').then(r => setP(r.data)).catch(() => {}); api.get('/api/donors/history').then(r => setRows(r.data)).catch(() => setErr('Could not load your history.')); }, []);
  async function cert(id: number) {
    try { const r = await api.get(`/api/donors/certificate/${id}`, { responseType: 'blob' }); const url = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = url; a.download = `UrgentAlert-certificate-${id}.pdf`; a.click(); URL.revokeObjectURL(url); }
    catch { setErr('Could not download the certificate.'); }
  }
  const gap = p?.gender === 'FEMALE' ? 120 : 90, pct = p ? Math.round(100 * (1 - (p.days_until_eligible || 0) / gap)) : 0;
  return (<div className="mx-auto max-w-4xl px-6 py-10"><PageHero icon={Award}>My donations</PageHero>
    {p && <div className="card p-5"><p className="font-bold">{p.eligible_now ? 'You are eligible to donate now.' : `Next eligible donation: ${p.next_eligible_date} (${p.days_until_eligible} days to go)`}</p>
      {!p.eligible_now && <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-green-600" style={{ width: `${pct}%` }} /></div>}
      <p className="mt-2 text-xs text-slate-500">{gap} days are required between donations. You are not alerted for emergencies until you are eligible again.</p>
      <div className="mt-3 flex flex-wrap gap-2">{p.badges?.length ? p.badges.map((b: string) => <span key={b} className="rounded-full bg-amber-500/20 px-3 py-1 text-sm font-bold text-amber-400">★ {b}</span>) : <span className="text-sm text-slate-500">Complete your first confirmed donation to earn a badge.</span>}</div></div>}
    {err && <p className="mt-3 text-sm text-ua-red">{err}</p>}
    <h2 className="mt-8 text-xl font-bold">Donation history</h2>{!rows.length && <p className="mt-2 text-slate-500">No confirmed donations yet.</p>}
    <div className="mt-3 space-y-2">{rows.map(r => <div key={r.id} className="card flex flex-wrap items-center justify-between gap-2 p-4"><div><p className="font-bold">{r.units} unit(s) · {r.blood_group} · {r.hospital_name}</p><p className="text-sm text-slate-500">{new Date(r.donated_at).toLocaleDateString()} · {r.request_code}</p></div>
      <button onClick={() => cert(r.id)} className="flex items-center gap-2 rounded-full bg-ua-red px-4 py-2 text-sm font-semibold text-white"><Download size={14} />Certificate (PDF)</button></div>)}</div>
    <Link to="/donor/dashboard" className="mt-6 inline-block text-sm underline">Back to dashboard</Link></div>);
}
