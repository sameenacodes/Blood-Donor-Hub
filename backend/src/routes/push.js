import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { pushPublicKey } from '../services/notify.js';
const r = Router();
r.get('/public-key', (_q, s) => s.json({ key: pushPublicKey() }));
const sub = z.object({ endpoint: z.string().url().max(500), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });
r.post('/subscribe', requireRole('DONOR'), async (q, s) => {
  const p = sub.safeParse(q.body); if (!p.success) return s.status(400).json({ error: 'Invalid subscription' });
  await pool.query('INSERT INTO push_subscriptions (user_id,endpoint,p256dh,auth) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id),p256dh=VALUES(p256dh),auth=VALUES(auth)', [q.user.id, p.data.endpoint, p.data.keys.p256dh, p.data.keys.auth]);
  s.json({ ok: true });
});
export default r;
