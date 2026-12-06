// Pluggable SMS. SMS_PROVIDER = none (default) | console (dev log) | twilio (paid, needs TWILIO_SID/TOKEN/FROM)
const norm = p => (p.startsWith('+') ? p : p.length === 10 ? '+91' + p : '+' + p);
export async function sendSms(to, text) {
  const prov = process.env.SMS_PROVIDER || 'none';
  try {
    if (prov === 'console') { console.log(`[SMS to ${norm(to)}] ${text}`); return true; }
    if (prov === 'twilio') {
      const sid = process.env.TWILIO_SID, tok = process.env.TWILIO_TOKEN;
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64') }, body: new URLSearchParams({ To: norm(to), From: process.env.TWILIO_FROM, Body: text }) });
      return r.ok;
    }
  } catch { /* SMS must never break the emergency flow */ }
  return false;
}
