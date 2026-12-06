import { useState } from 'react'; import { Link, useSearchParams } from 'react-router-dom'; import { KeyRound } from 'lucide-react'; import PageHero from '../components/Shell'; import api from '../api';
export default function ResetPassword() {
  const [q] = useSearchParams(); const token = q.get('token') || ''; const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [done, setDone] = useState(false); const [err, setErr] = useState('');
  async function submit() {
    setErr(''); if (pw !== pw2) return setErr('The two passwords do not match.');
    try { await api.post('/api/auth/reset', { token, password: pw }); setDone(true); } catch (e: any) { setErr(e.response?.data?.error || 'Could not reset the password.'); }
  }
  return (<div className="mx-auto max-w-lg px-6 py-10"><PageHero icon={KeyRound}>Set a new password</PageHero>
    <div className="card p-6">{done ? <><p className="text-green-500">Your password was changed.</p><Link to="/donor/login" className="mt-3 inline-block rounded-full bg-ua-red px-6 py-2 font-semibold text-white">Go to login</Link></> : <>
      {!token && <p className="text-sm text-ua-red">This link is missing its token. Open the full link you received.</p>}
      <input className="input" type="password" placeholder="New password (min 8 characters)" value={pw} onChange={e => setPw(e.target.value)} />
      <input className="input mt-3" type="password" placeholder="Repeat new password" value={pw2} onChange={e => setPw2(e.target.value)} />
      {err && <p className="mt-3 text-sm text-ua-red">{err}</p>}<button onClick={submit} className="mt-4 w-full rounded-full bg-ua-red py-3 font-semibold text-white">Change password</button></>}</div></div>);
}
