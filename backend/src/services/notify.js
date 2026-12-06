import { createRequire } from 'module';
const webpush = createRequire(import.meta.url)('web-push'); // CommonJS package
import { pool } from '../config/db.js';
import { emit } from '../sockets/io.js';
import { sendSms } from './sms.js';
const pushOn = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (pushOn) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@urgentalert.local', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
export const pushPublicKey = () => (pushOn ? process.env.VAPID_PUBLIC_KEY : null);
// One place for every donor alert: live socket + background web push + optional SMS. Never throws.
export async function notifyDonor(uid, payload) {
  emit(`user:${uid}`, 'emergency:new', payload);
  const text = `UrgentAlert: ${payload.blood_group} blood needed at ${payload.hospital} (${payload.distance_km} km). Open the app to accept.`;
  try {
    if (pushOn) {
      const [subs] = await pool.query('SELECT * FROM push_subscriptions WHERE user_id=?', [uid]);
      for (const s of subs) {
        try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: 'Emergency blood request', body: text, url: '/donor/dashboard' })); }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await pool.query('DELETE FROM push_subscriptions WHERE id=?', [s.id]); }
      }
    }
    if (process.env.SMS_DONOR_ALERTS === 'on') { const [[u]] = await pool.query('SELECT phone FROM users WHERE id=?', [uid]); if (u?.phone) sendSms(u.phone, text); }
  } catch (e) { console.error('notify error', e.message); }
}
