import PageHero, { Stepper } from '../components/Shell'; import { Building2 as HeroIcon } from 'lucide-react';
import { useState, useEffect } from 'react'; import { useSearchParams } from 'react-router-dom'; import { Phone, Navigation } from 'lucide-react'; import api from '../api';
const BG = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']; const inp = 'w-full input';
export default function BloodBankFallback() {
  const [q] = useSearchParams(); const [bg, setBg] = useState(q.get('bg') || 'O+'); const [lat, setLat] = useState(q.get('lat') || ''); const [lng, setLng] = useState(q.get('lng') || ''); const [rows, setRows] = useState<any[] | null>(null); const [err, setErr] = useState('');
  const locate = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { setLat(String(p.coords.latitude)); setLng(String(p.coords.longitude)); }, () => setErr('Location denied. Enter coordinates manually.')) : setErr('Geolocation not supported.');
  async function search() { setErr(''); try { setRows((await api.get('/api/blood-banks/nearby', { params: { lat, lng, blood_group: bg } })).data); } catch { setErr('Enter valid latitude and longitude.'); } }
  useEffect(() => { if (q.get('lat') && q.get('lng')) search(); }, []);
  return (<div className="mx-auto max-w-4xl px-6 py-10"><PageHero icon={HeroIcon}>Nearby Blood Banks</PageHero><p className="text-slate-600">Only banks with stock recorded for your blood group are shown. Call to confirm availability.</p>
    <div className="mt-5 grid gap-3 md:grid-cols-3"><select className={inp} value={bg} onChange={e => setBg(e.target.value)}>{BG.map(b => <option key={b}>{b}</option>)}</select><input className={inp} placeholder="Latitude" value={lat} onChange={e => setLat(e.target.value)} /><input className={inp} placeholder="Longitude" value={lng} onChange={e => setLng(e.target.value)} /></div>
    <div className="mt-3 flex gap-2"><button onClick={locate} className="rounded-full border border-ua-border px-4 py-2 text-sm">Use my location</button><button onClick={search} className="rounded-full bg-ua-red px-5 py-2 text-sm font-semibold text-white">Search</button></div>
    {err && <p className="mt-2 text-sm text-ua-red">{err}</p>}
    {rows && !rows.length && <p className="mt-6 text-slate-600">No blood bank with {bg} stock found. Please call 108.</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-2">{rows?.map(b => <div key={b.id} className="card p-4"><p className="font-bold">{b.name}</p><p className="text-sm text-slate-500">{b.address} · {b.distance_km} km · {b.units_available} unit(s) recorded</p>
      <div className="mt-2 flex gap-2"><a href={`tel:${b.phone}`} className="flex items-center gap-1 rounded-full bg-green-600 px-4 py-1 text-sm text-white"><Phone size={14} />Call</a><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${b.latitude}%2C${b.longitude}`} className="flex items-center gap-1 rounded-full border border-ua-border px-4 py-1 text-sm"><Navigation size={14} />Directions</a></div></div>)}</div></div>);
}
