import PageHero, { Stepper } from '../components/Shell'; import { Siren as HeroIcon } from 'lucide-react';
import { useState, useRef } from 'react'; import axios from 'axios'; import { useNavigate } from 'react-router-dom'; import { Mic, Square } from 'lucide-react'; import { useLang } from '../context/Lang'; import { Waveform, LocationPicker } from '../components/Visuals';
const BG = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const empty = { requester_name: '', requester_phone: '', patient_name: '', relationship: '', blood_group: '', units_required: '', emergency_type: '', priority: 'URGENT', hospital_name: '', hospital_address: '', hospital_lat: '', hospital_lng: '' };
const Sec = ({ n, t }: { n: number; t: string }) => <div className="col-span-full flex items-center gap-3 pt-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-ua-red text-xs font-bold text-white shadow-[0_0_18px_-2px_rgba(244,63,94,.8)]">{n}</span><h3 className="font-bold">{t}</h3><div className="h-px flex-1 bg-white/10" /></div>;
const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
export default function RequestBlood() {
  const { t } = useLang();
  const [f, setF] = useState<Record<string, string>>(empty); const [text, setText] = useState(''); const [listening, setL] = useState(false);
  const [msg, setMsg] = useState(''); const [lang, setLang] = useState('en-IN'); const [err, setErr] = useState(''); const [confirm, setConfirm] = useState(false); const rec = useRef<any>(null); const nav = useNavigate();
  const set = (k: string, v: string) => setF(p => ({ ...p, [k]: v }));
  async function extract(t: string) {
    try {
      const { data } = await axios.post('/api/ai/extract-emergency', { text: t }); const x = data.extracted;
      setF(p => ({ ...p, blood_group: x.blood_group ?? p.blood_group, units_required: x.units_required?.toString() ?? p.units_required, hospital_name: x.hospital_name ?? p.hospital_name, priority: x.priority ?? p.priority, emergency_type: x.emergency_type ?? p.emergency_type, relationship: x.relationship ?? p.relationship }));
      setMsg(data.missing.length ? `I understood part of it. Please provide: ${data.missing.join(', ')}.` : 'Details extracted. Please review and confirm.');
    } catch { setErr('AI service unavailable. Please fill the form manually.'); }
  }
  function toggleMic() {
    if (!SR) return setErr('Speech recognition is not supported in this browser. Type your request instead.');
    if (listening) return rec.current?.stop();
    const r = new SR(); r.lang = lang; r.onresult = (e: any) => { const t = e.results[0][0].transcript; setText(t); extract(t); }; r.onend = () => setL(false); r.onerror = () => { setL(false); setErr('Could not capture audio.'); };
    rec.current = r; setErr(''); setL(true); r.start();
  }
  const gps = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => setF(x => ({ ...x, hospital_lat: p.coords.latitude.toFixed(6), hospital_lng: p.coords.longitude.toFixed(6) })), () => setErr('Location permission denied. Use Find hospital on map or tap the map.')) : setErr('Geolocation not supported.');
  async function geocode() {
    const query = [f.hospital_name, f.hospital_address].filter(Boolean).join(', '); if (!query) return setErr('Enter the hospital name or address first.');
    try { const { data } = await axios.get('https://nominatim.openstreetmap.org/search', { params: { format: 'json', q: query, limit: 1 } }); if (!data.length) return setErr('Hospital not found. Tap the map instead.'); setF(x => ({ ...x, hospital_lat: (+data[0].lat).toFixed(6), hospital_lng: (+data[0].lon).toFixed(6) })); setErr(''); } catch { setErr('Location search unavailable. Tap the map instead.'); }
  }
  async function submit() {
    setErr('');
    try {
      const body: any = { ...f, units_required: +f.units_required, hospital_lat: f.hospital_lat ? +f.hospital_lat : undefined, hospital_lng: f.hospital_lng ? +f.hospital_lng : undefined };
      Object.keys(body).forEach(k => body[k] === '' && delete body[k]);
      const { data } = await axios.post('/api/public/requests', body); nav(`/track/${data.request_code}?token=${data.tracking_token}`);
    } catch (e: any) { setErr(e.response?.data?.error || 'Could not submit'); setConfirm(false); }
  }
  const inp = 'w-full input';
  const fld = (k: string, label: string, type = 'text') => <label className="text-sm font-medium">{t(label)}<input className={inp} type={type} value={f[k]} onChange={e => set(k, e.target.value)} /></label>;
  return (<div className="mx-auto max-w-5xl px-6 py-10">
    <PageHero icon={HeroIcon}>{t('Request Emergency Blood')}</PageHero><p className="text-slate-600">{t('No account needed.')}</p>
    <div className="mt-6 card p-5">
      <select aria-label="Speech language" className="input mr-2 inline-block !w-auto" value={lang} onChange={e => setLang(e.target.value)}><option value="en-IN">English</option><option value="ta-IN">தமிழ் (Tamil)</option></select><button onClick={toggleMic} className={`flex items-center gap-2 rounded-full px-5 py-2 font-semibold text-white ${listening ? 'bg-ua-navy' : 'bg-ua-red'}`}>{listening ? <Square size={16} /> : <Mic size={16} />}{listening ? t('Listening… tap to stop') : t('Speak your emergency')}</button>{listening && <Waveform />}
      <textarea className={inp + ' mt-3'} rows={2} placeholder="Or type: My brother needs two units of O positive blood at Government Hospital…" value={text} onChange={e => setText(e.target.value)} />
      <button onClick={() => text && extract(text)} className="mt-2 rounded-full border border-ua-border px-4 py-1 text-sm">{t('Extract details')}</button>
      {msg && <p className="mt-2 text-sm text-blue-700">{msg}</p>}
    </div>
    <div className="card mt-6 grid gap-4 p-6 md:grid-cols-2 lg:grid-cols-3">
      <Sec n={1} t={t('Who is requesting?')} />{fld('requester_name', 'Your name')}{fld('requester_phone', 'Your phone')}<Sec n={2} t={t('Patient details')} />{fld('patient_name', 'Patient name')}{fld('relationship', 'Relationship')}
      <label className="text-sm font-medium">{t('Blood group')}<select className={inp} value={f.blood_group} onChange={e => set('blood_group', e.target.value)}><option value="">Select</option>{BG.map(b => <option key={b}>{b}</option>)}</select></label>
      {fld('units_required', 'Units required', 'number')}
      <label className="text-sm font-medium">{t('Priority')}<select className={inp} value={f.priority} onChange={e => set('priority', e.target.value)}><option>NORMAL</option><option>URGENT</option><option>CRITICAL</option></select></label>
      <Sec n={3} t={t('Hospital')} />{fld('hospital_name', 'Hospital name')}{fld('hospital_address', 'Hospital address')}{fld('hospital_lat', 'Hospital latitude', 'number')}{fld('hospital_lng', 'Hospital longitude', 'number')}
    </div>
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={gps} className="rounded-full border border-ua-border px-4 py-2 text-sm font-semibold hover:bg-red-50">{t('I am at the hospital (use GPS)')}</button><button type="button" onClick={geocode} className="rounded-full border border-ua-border px-4 py-2 text-sm font-semibold hover:bg-red-50">{t('Find hospital on map')}</button>{f.hospital_lat && <span className="self-center text-xs font-semibold text-green-600">Hospital location set</span>}</div>
    <div className="mt-4"><LocationPicker lat={f.hospital_lat} lng={f.hospital_lng} onPick={(a, b) => setF(p => ({ ...p, hospital_lat: a, hospital_lng: b }))} /></div>
    {err && <p className="mt-3 text-sm text-ua-red">{err}</p>}
    {!confirm ? <button onClick={() => f.hospital_lat && f.hospital_lng ? setConfirm(true) : setErr('Please set the hospital location: GPS, Find hospital on map, or tap the map.')} className="mt-6 rounded-full bg-ua-red px-7 py-3 font-semibold text-white">{t('Review request')}</button> :
      <div className="mt-6 rounded-2xl border-2 border-ua-red bg-white p-5"><p className="font-semibold">Confirm: {f.units_required} unit(s) of {f.blood_group} at {f.hospital_name} ({f.priority})</p>
        <p className="mt-1 text-xs text-slate-500">Donor matching is an initial filter only. Your contact details are anonymised automatically after 180 days. Final compatibility must be confirmed by medical professionals.</p>
        <div className="mt-3 flex gap-2"><button onClick={submit} className="rounded-full bg-ua-red px-6 py-2 font-semibold text-white">{t('Confirm & submit')}</button><button onClick={() => setConfirm(false)} className="rounded-full border px-6 py-2">{t('Edit')}</button></div></div>}
  </div>);
}
