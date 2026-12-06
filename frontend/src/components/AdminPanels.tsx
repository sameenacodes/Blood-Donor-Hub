import { useEffect, useState } from 'react'; import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'; import api from '../api';
const BG = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export function DemandPanel() {
  const [bg, setBg] = useState('O+'); const [r, setR] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  async function run() { setBusy(true); setErr(''); try { setR((await api.post('/api/ai/predict-demand', { blood_group: bg })).data); } catch { setErr('Prediction failed: the AI service is not reachable. Open http://127.0.0.1:5001/health in your browser. If it does not show "ok": true, start the AI service (cd ai-service, then python app.py).'); } setBusy(false); }
  const data = r ? [...r.historical.map((h: any) => ({ date: h.date, historical: h.count })), ...r.predicted.map((p: any) => ({ date: p.date, predicted: p.units }))] : [];
  return (<div className="p-4"><div className="flex gap-2"><select className="input !w-auto !py-1.5" value={bg} onChange={e => setBg(e.target.value)}>{BG.map(b => <option key={b}>{b}</option>)}</select>
    <button onClick={run} disabled={busy} className="rounded-full bg-ua-red px-4 py-1 text-sm font-semibold text-white">{busy ? 'Predicting…' : 'Predict next 7 days'}</button></div>
    {err && <p className="mt-2 text-sm text-ua-red">{err}</p>}
    {r && <><div className="mt-4 h-64"><ResponsiveContainer><LineChart data={data}><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis allowDecimals /><Tooltip /><Legend /><Line dataKey="historical" name="Historical (real)" stroke="#E2E8F0" connectNulls /><Line dataKey="predicted" name="Predicted" stroke="#DC202B" strokeDasharray="5 4" /></LineChart></ResponsiveContainer></div>
      <p className="mt-2 text-xs text-amber-700">The model is trained on SYNTHETIC data (MAE {r.model.mae}, R² {r.model.r2}). Historical line is real stored requests. Treat predictions as a demonstration.</p></>}</div>);
}
export function ModelsPanel() {
  const [m, setM] = useState<any>(null); useEffect(() => { api.get('/api/admin/model-info').then(r => setM(r.data)).catch(() => setM({})); }, []);
  if (!m) return <p className="p-4 text-slate-500">Loading…</p>; if (!Object.keys(m).length) return <p className="p-4 text-slate-500">AI service is not reachable or models are not trained. Open http://127.0.0.1:5001/health. If it does not show "ok": true, run: cd ai-service, python train_models.py, python app.py.</p>;
  return (<div className="grid gap-3 p-4 md:grid-cols-3">{Object.entries(m).map(([k, v]: any) => <div key={k} className="rounded-xl border border-ua-border p-3"><p className="font-bold capitalize">{k}</p><p className="text-xs text-slate-500">{v.model}</p>
    {Object.entries(v).filter(([a]) => !['model', 'note'].includes(a)).map(([a, b]: any) => <p key={a} className="text-sm">{a}: <b>{String(b)}</b></p>)}{v.synthetic && <p className="mt-1 text-xs text-amber-700">Synthetic training data</p>}</div>)}</div>);
}
export function StockPanel() {
  const [banks, setBanks] = useState<any[]>([]); const [bank, setBank] = useState(''); const [stock, setStock] = useState<any[]>([]); const [bg, setBg] = useState('O+'); const [units, setUnits] = useState('0'); const [msg, setMsg] = useState('');
  useEffect(() => { api.get('/api/admin/blood-banks').then(r => { setBanks(r.data); if (r.data[0]) setBank(String(r.data[0].id)); }); }, []);
  const load = (id: string) => id && api.get(`/api/blood-banks/${id}/stock`).then(r => setStock(r.data)); useEffect(() => { load(bank); }, [bank]);
  async function save() { try { await api.put(`/api/admin/blood-banks/${bank}/stock`, { blood_group: bg, units_available: +units }); setMsg('Stock updated'); load(bank); } catch { setMsg('Update failed'); } }
  const inp = 'input !w-auto !py-1.5';
  return (<div className="p-4"><div className="flex flex-wrap gap-2"><select className={inp} value={bank} onChange={e => setBank(e.target.value)}>{banks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
    <select className={inp} value={bg} onChange={e => setBg(e.target.value)}>{BG.map(b => <option key={b}>{b}</option>)}</select><input className={inp + ' w-24'} type="number" min="0" value={units} onChange={e => setUnits(e.target.value)} />
    <button onClick={save} className="rounded-full bg-ua-red px-4 py-1 text-sm font-semibold text-white">Save stock</button></div>{msg && <p className="mt-2 text-sm">{msg}</p>}
    <div className="mt-4 grid grid-cols-4 gap-2">{stock.map(s => <div key={s.blood_group} className="rounded-xl border border-ua-border p-2 text-center"><p className="font-bold">{s.blood_group}</p><p className="text-sm">{s.units_available} units</p></div>)}</div>{!stock.length && <p className="mt-3 text-sm text-slate-500">No stock recorded for this bank. Pick a blood group, enter the units available, and click Save stock.</p>}</div>);
}

export function PendingPanel() {
  const [rows, setRows] = useState<any[]>([]); const [msg, setMsg] = useState('');
  const load = () => api.get('/api/admin/pending-donations').then(r => setRows(r.data)).catch(() => {});
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);
  async function act(id: number, a: 'confirm' | 'reject') { try { await api.post(`/api/admin/matches/${id}/${a}`); setMsg(a === 'confirm' ? 'Donation confirmed.' : 'Marked as not donated. Searching for another donor if needed.'); } catch (e: any) { setMsg(e.response?.data?.error || 'Action failed'); } load(); }
  return (<div className="p-4"><p className="text-sm text-slate-500">Donors who reached the hospital. Confirm only after hospital staff verify and complete the donation. Units are counted only after confirmation.</p>{msg && <p className="mt-2 text-sm">{msg}</p>}
    {!rows.length && <p className="mt-3 text-slate-500">No donors waiting for confirmation.</p>}
    <div className="mt-3 space-y-2">{rows.map(r => <div key={r.match_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ua-border p-3"><div><p className="font-bold">{r.request_code} · {r.blood_group} · {r.hospital_name}</p><p className="text-sm text-slate-500">Donor: {r.donor_name} · {r.units_secured}/{r.units_required} confirmed</p></div>
      <div className="flex gap-2"><button onClick={() => act(r.match_id, 'confirm')} className="rounded-full bg-green-600 px-4 py-1 text-sm font-semibold text-white">Confirm donation</button><button onClick={() => act(r.match_id, 'reject')} className="rounded-full bg-slate-500 px-4 py-1 text-sm font-semibold text-white">Not donated</button></div></div>)}</div></div>);
}
