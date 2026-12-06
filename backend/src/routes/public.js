import { sendSms } from "../services/sms.js";
import { startMatching } from "../services/matching.js";
import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { pool } from '../config/db.js';
const r = Router(), BG = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const schema = z.object({ requester_name: z.string().min(2), requester_phone: z.string().transform(v => v.replace(/[\s-]/g, '')).pipe(z.string().regex(/^\+?[0-9]{8,15}$/, 'Invalid phone number')), patient_name: z.string().optional(), relationship: z.string().optional(), blood_group: z.enum(BG), units_required: z.number().int().min(1).max(20), emergency_type: z.string().optional(), priority: z.enum(['NORMAL','URGENT','CRITICAL']).default('URGENT'), hospital_name: z.string().min(2), hospital_address: z.string().optional(), hospital_lat: z.number().min(-90).max(90).optional(), hospital_lng: z.number().min(-180).max(180).optional() });
r.post('/requests', async (req, res) => {
  const p = schema.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid input', details: p.error.flatten() });
  const d = p.data;
  const [[lim]] = await pool.query('SELECT COUNT(*) c FROM blood_requests WHERE requester_phone=? AND created_at > NOW() - INTERVAL 1 HOUR', [d.requester_phone]);
  if (lim.c >= 3) return res.status(429).json({ error: 'Too many requests from this phone number. If this is a real emergency please call 108.' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [dup] = await conn.query("SELECT id FROM blood_requests WHERE requester_phone=? AND blood_group=? AND hospital_name=? AND created_at > NOW() - INTERVAL 2 HOUR LIMIT 1", [d.requester_phone, d.blood_group, d.hospital_name]);
    const [ins] = await conn.query('INSERT INTO blood_requests (requester_name,requester_phone,patient_name,relationship,blood_group,units_required,emergency_type,priority,hospital_name,hospital_address,hospital_lat,hospital_lng,flag_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [d.requester_name, d.requester_phone, d.patient_name ?? null, d.relationship ?? null, d.blood_group, d.units_required, d.emergency_type ?? null, d.priority, d.hospital_name, d.hospital_address ?? null, d.hospital_lat ?? null, d.hospital_lng ?? null, dup.length ? 'DUPLICATE' : 'NORMAL']);
    const code = `UA-${new Date().getFullYear()}-${String(ins.insertId).padStart(5, '0')}`;
    await conn.query('UPDATE blood_requests SET request_code=? WHERE id=?', [code, ins.insertId]);
    const token = crypto.randomBytes(32).toString('hex');
    await conn.query('INSERT INTO tracking_tokens (request_id,token_hash,expires_at) VALUES (?,?,NOW() + INTERVAL 7 DAY)', [ins.insertId, sha(token)]);
    if (dup.length) await conn.query("INSERT INTO suspicious_requests (request_id,reason) VALUES (?,?)", [ins.insertId, 'Same phone, blood group and hospital within 2 hours']);
    await conn.query("INSERT INTO request_audit_logs (request_id,actor_type,action) VALUES (?,'PATIENT','REQUEST_CREATED')", [ins.insertId]);
    await conn.commit(); startMatching(ins.insertId).catch(console.error);
    sendSms(d.requester_phone, `UrgentAlert ${code}: track your request at ${process.env.CLIENT_URL}/track/${code}?token=${token}`);
    res.status(201).json({ request_code: code, tracking_token: token, flagged: dup.length > 0 });
  } catch (e) { await conn.rollback(); res.status(500).json({ error: 'Could not create request' }); } finally { conn.release(); }
});
// Token required; only non-private fields returned.
r.get('/requests/:code/status', async (req, res) => {
  const t = req.query.token; if (!t) return res.status(401).json({ error: 'Token required' });
  const [[row]] = await pool.query('SELECT b.request_code,b.blood_group,b.units_required,b.units_secured,b.status,b.priority,b.hospital_name,b.hospital_lat,b.hospital_lng,b.created_at,(b.escalated_at IS NOT NULL) AS escalated FROM blood_requests b JOIN tracking_tokens k ON k.request_id=b.id WHERE b.request_code=? AND k.token_hash=? AND k.expires_at>NOW()', [req.params.code, sha(String(t))]);
  if (!row) return res.status(404).json({ error: 'Not found' });
  const [donors] = await pool.query("SELECT m.id match_id,d.latitude lat,d.longitude lng FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN blood_requests b ON b.id=m.request_id WHERE b.request_code=? AND m.status='ON_THE_WAY' AND d.latitude IS NOT NULL", [req.params.code]);
  const [pg] = await pool.query("SELECT m.status,COUNT(*) c FROM donor_matches m JOIN blood_requests b ON b.id=m.request_id WHERE b.request_code=? GROUP BY m.status", [req.params.code]);
  const n = k => pg.find(x => x.status === k)?.c || 0;
  res.json({ ...row, escalated: !!row.escalated, donors_on_the_way: donors, progress: { accepted: n('ACCEPTED'), on_the_way: n('ON_THE_WAY'), arrived_awaiting_confirmation: n('ARRIVED'), confirmed: n('DONATED') } });
});
export default r;
