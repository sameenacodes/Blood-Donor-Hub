import PageHero, { Stepper } from '../components/Shell'; import { HeartPulse as HeroIcon } from 'lucide-react';
import { useEffect, useState, useCallback } from 'react'; import { io } from 'socket.io-client'; import { motion, AnimatePresence } from 'framer-motion'; import { MapPin, Droplet } from 'lucide-react';
import { Link } from 'react-router-dom'; import { QRCodeSVG } from 'qrcode.react'; import api from '../api'; import LiveMap from '../components/LiveMap'; import { useAuth } from '../context/Auth';
export default function DonorDashboard() {
  const { token, logout } = useAuth(); const [p, setP] = useState<any>(null); const [reqs, setReqs] = useState<any[]>([]); const [toast, setToast] = useState(''); const [err, setErr] = useState(''); const [busyId, setBusyId] = useState<number | null>(null); const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null); const [eta, setEta] = useState<any>(null);
  const load = useCallback(async () => { try { setP((await api.get('/api/donors/profile')).data); setReqs((await api.get('/api/donors/emergency-requests')).data); } catch (e: any) { if (e?.response?.status === 401) logout(); else setErr('Could not refresh. Please check your connection; retrying on your next action.'); } }, [logout]);
  useEffect(() => {
    load(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    const s = io({ auth: { token } });
    s.on('emergency:new', d => { const m = `${d.blood_group} needed at ${d.hospital} (${d.distance_km} km)`; setToast(m); if (Notification.permission === 'granted') new Notification('UrgentAlert', { body: m }); load(); });
    return () => { s.disconnect(); };
  }, [load, token]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 6000); return () => clearTimeout(t); }, [toast]);
  const active = reqs.find(r => r.match_status === 'ON_THE_WAY');
  useEffect(() => {
    if (!active) { setPos(null); return; }
    if (!navigator.geolocation) { setErr('Geolocation not supported. Live tracking is off.'); return; }
    let last = 0;
    const w = navigator.geolocation.watchPosition(g => {
      const c = { lat: g.coords.latitude, lng: g.coords.longitude }; setPos(c);
      if (Date.now() - last > 8000) { last = Date.now(); api.post(`/api/matching/match/${active.match_id}/location`, { latitude: c.lat, longitude: c.lng }).then(r => setEta(r.data)).catch(() => {}); }
    }, () => setErr('Location permission denied. Live tracking is off.'), { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(w);
  }, [active?.match_id]);
  const b64 = (s: string) => Uint8Array.from(atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function enablePush() {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return setErr('Background alerts are not supported in this browser.');
      if ((await Notification.requestPermission()) !== 'granted') return setErr('Notification permission was denied.');
      const { data } = await api.get('/api/push/public-key'); if (!data.key) return setErr('Background alerts are not configured on the server yet.');
      const reg = await navigator.serviceWorker.register('/sw.js'); const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(data.key) });
      await api.post('/api/push/subscribe', sub.toJSON()); setToast('Background alerts enabled. You will be notified even when this tab is closed.');
    } catch { setErr('Could not enable background alerts (they need HTTPS or localhost).'); }
  }
  async function act(id: number, a: string) {
    setErr(''); setBusyId(id);
    try {
      if (a === 'on-the-way' && navigator.geolocation) navigator.geolocation.getCurrentPosition(pos => api.put('/api/donors/location', { latitude: pos.coords.latitude, longitude: pos.coords.longitude }).catch(() => {}));
      let body: any;
      if (a === 'arrived') { // arrival is verified by GPS on the server
        const pos: GeolocationPosition | null = await new Promise(res => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => res(p), () => res(null), { enableHighAccuracy: true, timeout: 15000 }) : res(null));
        if (!pos) return setErr('Your location is required to confirm arrival. Please allow location access and try again.');
        body = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
      }
      const { data } = await api.post(`/api/matching/match/${id}/${a}`, body); if (data.message) setToast(data.message); load();
    } catch (e: any) { setErr(e.response?.data?.error || 'Action failed'); load(); } finally { setBusyId(null); }
  }
  if (!p) return <div className="mx-auto mt-16 h-40 max-w-3xl animate-pulse rounded-2xl bg-slate-200" />;
  const btn = 'rounded-full px-5 py-2 text-sm font-semibold text-white';
  return (<div className="mx-auto max-w-6xl px-6 py-10">
    <div className="flex flex-col gap-2"><div><PageHero icon={HeroIcon}>Welcome, {p.name}</PageHero>
      <p className="flex items-center gap-1 text-slate-600"><Droplet size={14} className="text-ua-red" />{p.blood_group} · {p.city || 'City not set'} · radius {p.travel_radius_km} km</p></div>
      <button onClick={logout} className="rounded-full border border-ua-border px-4 py-1 text-sm">Logout</button></div>
    <div className="mt-5 grid grid-cols-3 gap-3 text-center">{[['Donations', p.total_donations], ['Successful', p.successful_donations], ['Available', p.is_available ? 'Yes' : 'No']].map(([l, v]) => <div key={l} className="card p-4"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-slate-500">{l}</p></div>)}</div>
    <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 p-4"><div>{p.eligible_now ? <p className="font-semibold text-green-500">You are eligible to donate now.</p> : <p className="font-semibold">Next eligible donation: {p.next_eligible_date} <span className="font-normal text-slate-500">({p.days_until_eligible} days to go, no alerts until then)</span></p>}{p.badges?.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{p.badges.map((b: string) => <span key={b} className="rounded-full bg-amber-500/20 px-3 py-0.5 text-xs font-bold text-amber-400">★ {b}</span>)}</div>}</div><Link to="/donor/history" className="rounded-full border border-ua-border px-4 py-2 text-sm font-semibold hover:bg-red-50">History & certificates</Link></div>
    <button onClick={async () => { await api.put('/api/donors/availability', { is_available: !p.is_available }); load(); }} className={`${btn} mt-4 ${p.is_available ? 'bg-green-600' : 'bg-slate-500'}`}>{p.is_available ? 'Available: tap to pause' : 'Unavailable: tap to resume'}</button><button onClick={enablePush} className="ml-2 mt-4 rounded-full border border-ua-border px-5 py-2 text-sm font-semibold hover:bg-red-50">Enable background alerts</button>
    {p.latitude == null && <p className="mt-2 text-sm text-amber-600">Your location is not set, so you will not receive nearby requests.</p>}
    <AnimatePresence>{toast && <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onClick={() => setToast('')} className="fixed inset-x-0 top-24 z-50 mx-auto w-fit max-w-[90vw] cursor-pointer rounded-xl bg-ua-navy px-4 py-3 text-sm text-white shadow-2xl">{toast}</motion.div>}</AnimatePresence>
    {active?.hospital_lat != null && <div className="mt-4"><LiveMap hospital={{ lat: active.hospital_lat, lng: active.hospital_lng }} donors={pos ? [pos] : []} />
      {eta?.eta_minutes != null && <p className="mt-1 text-sm font-semibold">Estimated arrival: ~{Math.round(eta.eta_minutes)} min ({eta.distance_km} km straight-line)</p>}</div>}
    {err && <p className="mt-3 text-sm text-ua-red">{err}</p>}
    <h2 className="mt-8 text-xl font-bold">Emergency requests</h2>
    {!reqs.length && <p className="mt-2 text-slate-500">No requests yet. You will be alerted here in real time.</p>}
    <div className="mt-3 grid gap-4 md:grid-cols-2">{reqs.map(r => <motion.div layout key={r.match_id} className="card p-4">
      <div className="flex justify-between"><p className="font-bold text-ua-red">{r.blood_group} · {r.units_required} unit(s)</p><span className="text-xs font-semibold">{r.priority}</span></div>
      <p className="mt-1">{r.hospital_name}<span className="ml-2 text-xs text-slate-500">{r.request_code}</span></p>{r.hospital_address && <p className="text-xs text-slate-500">{r.hospital_address}</p>}<p className="flex items-center gap-1 text-sm text-slate-500"><MapPin size={14} />{r.distance_km} km · {({ ARRIVED: 'ARRIVED, awaiting hospital confirmation', DONATED: 'DONATION CONFIRMED', REJECTED: 'NOT ACCEPTED BY HOSPITAL' } as any)[r.match_status] || r.match_status.replaceAll('_', ' ')}</p>
      {r.contact_phone && <p className="mt-1 text-sm">Requester contact: <a className="underline" href={`tel:${r.contact_phone}`}>{r.contact_phone}</a></p>}
      {r.checkin_code && <div className="mt-3 flex items-center gap-3 rounded-xl p-3" style={{ background: '#fff', color: '#111827' }}><QRCodeSVG value={r.checkin_code} size={76} /><div><p className="text-xs">Show this code at the hospital desk</p><p className="font-mono text-2xl font-bold tracking-widest">{r.checkin_code}</p></div></div>}
      <div className="mt-3 flex gap-2">
        {r.match_status === 'NOTIFIED' && <><button className={`${btn} bg-green-600`} onClick={() => act(r.match_id, 'accept')}>Accept</button><button className={`${btn} bg-slate-500`} onClick={() => act(r.match_id, 'decline')}>Decline</button></>}
        {r.match_status === 'ACCEPTED' && <button className={`${btn} bg-ua-red`} onClick={() => act(r.match_id, 'on-the-way')}>I'm on my way</button>}
        {['ACCEPTED', 'ON_THE_WAY'].includes(r.match_status) && <button className={`${btn} bg-ua-navy`} disabled={busyId === r.match_id} onClick={() => act(r.match_id, 'arrived')}>{busyId === r.match_id ? 'Checking location…' : "I've arrived"}</button>}
        {r.hospital_lat && <a className="rounded-full border border-ua-border px-4 py-2 text-sm" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/directions?to=${r.hospital_lat}%2C${r.hospital_lng}`}>Directions</a>}
      </div></motion.div>)}</div></div>);
}
