import { useState } from 'react'; import { Link } from 'react-router-dom'; import { KeyRound } from 'lucide-react'; import PageHero from '../components/Shell'; import api from '../api';
export default function ForgotPassword() {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  async function submit() { setErr(''); try { setMsg((await api.post('/api/auth/forgot', { email })).data.message); } catch (e: any) { setErr(e.response?.status === 429 ? 'Too many attempts. Please try again later.' : 'Something went wrong.'); } }
  return (<div className="mx-auto max-w-lg px-6 py-10"><PageHero icon={KeyRound}>Forgot password</PageHero>
    <div className="card p-6"><p className="text-sm text-slate-500">Enter the email you registered with. A reset link is sent to your registered phone by SMS. If SMS is not available, ask the administrator for a reset link.</p>
      <input className="input mt-4" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
      {msg && <p className="mt-3 text-sm text-green-500">{msg}</p>}{err && <p className="mt-3 text-sm text-ua-red">{err}</p>}
      <button onClick={submit} className="mt-4 w-full rounded-full bg-ua-red py-3 font-semibold text-white">Send reset link</button>
      <p className="mt-3 text-center text-sm"><Link to="/donor/login" className="underline">Back to login</Link></p></div></div>);
}
