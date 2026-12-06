import PageHero, { Stepper } from '../components/Shell'; import { Activity as HeroIcon } from 'lucide-react';
import { useEffect, useState } from 'react'; import { useParams, useSearchParams, Link } from 'react-router-dom'; import axios from 'axios'; import { useLang } from '../context/Lang'; import { io } from 'socket.io-client'; import LiveMap from '../components/LiveMap'; import { motion } from 'framer-motion';
export default function Track() {
  const { t } = useLang();
  const { code } = useParams(); const [q] = useSearchParams(); const token = q.get('token'); const [d, setD] = useState<any>(null); const [err, setErr] = useState(''); const [live, setLive] = useState<Record<number, any>>({}); const [eta, setEta] = useState<any>(null);
  useEffect(() => {
    const load = () => axios.get(`/api/public/requests/${code}/status`, { params: { token } }).then(r => { setD(r.data); setErr(''); }).catch(() => setErr('Request not found or invalid tracking link.'));
    load(); const t = setInterval(load, 5000);
    const sock = io({ auth: { requestCode: code, trackingToken: token } });
    sock.on('donor:location', e => { setLive(p => ({ ...p, [e.match_id]: e })); setEta(e); }); sock.on('request:status', load);
    return () => { clearInterval(t); sock.disconnect(); };
  }, [code, token]);
  if (err) return <p className="p-10 text-center text-ua-red">{err}</p>;
  if (!d) return <div className="mx-auto mt-16 h-40 max-w-xl animate-pulse rounded-2xl bg-slate-200" />;
  const pts = (d.donors_on_the_way || []).map((x: any) => live[x.match_id] ? { lat: live[x.match_id].lat, lng: live[x.match_id].lng } : { lat: x.lat, lng: x.lng });
  const pct = Math.round((d.units_secured / d.units_required) * 100);
  return (<div className="mx-auto max-w-3xl px-6 py-10"><PageHero icon={HeroIcon}>{d.request_code}</PageHero>
    <div className="mt-6 card p-5"><p className="font-semibold">{d.blood_group} · {d.hospital_name} · {d.priority}</p>
      <Stepper status={d.status} />
      {d.progress && <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">{[['accepted', 'accepted'], ['on_the_way', 'on the way'], ['arrived_awaiting_confirmation', 'arrived, awaiting hospital confirmation']].map(([k, l]) => d.progress[k] > 0 && <span key={k} className="rounded-full bg-blue-500/15 px-3 py-1 text-blue-500">{d.progress[k]} donor(s) {l}</span>)}</div>}
      <p className="mt-4 text-sm">{t('Units confirmed by hospital:')} {d.units_secured} / {d.units_required}</p>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100"><motion.div className="h-full bg-green-600" initial={{ width: 0 }} animate={{ width: `${pct}%` }} /></div></div>
    {d.escalated && d.status !== 'FULFILLED' && !(d.progress && (d.progress.accepted + d.progress.on_the_way + d.progress.arrived_awaiting_confirmation) > 0) && <div className="mt-4 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4"><p className="font-semibold text-amber-500">{t('No donor has accepted yet. If this is an emergency, please call 108 now and check nearby blood banks.')}</p><div className="mt-3 flex flex-wrap gap-2"><a href="tel:108" className="rounded-full bg-ua-red px-5 py-2 text-sm font-semibold text-white">{t('Call 108')}</a><Link to={`/blood-bank-fallback?bg=${encodeURIComponent(d.blood_group)}&lat=${d.hospital_lat}&lng=${d.hospital_lng}`} className="rounded-full border border-ua-border px-5 py-2 text-sm font-semibold">{t('Find nearby blood banks')}</Link></div></div>}
    {d.hospital_lat != null && <div className="mt-4"><LiveMap hospital={{ lat: d.hospital_lat, lng: d.hospital_lng }} donors={pts} />
      {eta?.eta_minutes != null && <p className="mt-1 text-sm font-semibold">Estimated arrival: ~{Math.round(eta.eta_minutes)} min <span className="font-normal text-slate-500">({eta.eta_type})</span></p>}</div>}
    {['NO_DONORS_FOUND', 'BLOOD_BANK_FALLBACK'].includes(d.status) && <Link to={`/blood-bank-fallback?bg=${encodeURIComponent(d.blood_group)}&lat=${d.hospital_lat}&lng=${d.hospital_lng}`} className="mt-4 block rounded-xl bg-ua-red p-3 text-center font-semibold text-white">{t('Find nearby blood banks')}</Link>}
    <p className="mt-4 text-xs text-slate-500">Save this link: it is your private tracking access. Updates refresh every 5 seconds.</p></div>);
}
