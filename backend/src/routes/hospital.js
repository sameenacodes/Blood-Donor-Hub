import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { decideMatch } from '../services/donations.js';
import { haversineKm } from '../utils/geo.js';
// Hospital staff can only see/confirm donors of THEIR hospital (registered location + radius). Admins can act for any hospital.
const r = Router(); r.use(requireRole('HOSPITAL', 'ADMIN'), rateLimit({ windowMs: 60000, max: 40 })); // limiter also slows code guessing
const norm = v => String(v || '').trim().toUpperCase(), ok = c => /^[0-9A-F]{8}$/.test(c);
async function scopeOf(req) {
  if (req.user.role === 'ADMIN') return { all: true, name: 'All hospitals (administrator)' };
  const [[u]] = await pool.query('SELECT hospital_name,hospital_lat,hospital_lng,hospital_radius_m FROM users WHERE id=?', [req.user.id]);
  if (!u || u.hospital_lat == null || u.hospital_lng == null) return { error: 'Your account has no hospital location configured. Ask the administrator to set it.' };
  return { name: u.hospital_name, lat: +u.hospital_lat, lng: +u.hospital_lng, radiusM: u.hospital_radius_m || 1000 };
}
const inScope = (sc, lat, lng) => sc.all || (lat != null && lng != null && haversineKm(sc.lat, sc.lng, +lat, +lng) * 1000 <= sc.radiusM);
r.get('/me', async (q, s) => { const sc = await scopeOf(q); sc.error ? s.status(403).json({ error: sc.error }) : s.json({ hospital_name: sc.name, radius_m: sc.radiusM ?? null }); });
r.post('/lookup', async (q, s) => {
  const c = norm(q.body.code); if (!ok(c)) return s.status(400).json({ error: 'Invalid code' });
  const sc = await scopeOf(q); if (sc.error) return s.status(403).json({ error: sc.error });
  const [[m]] = await pool.query("SELECT m.status,b.request_code,b.blood_group,b.hospital_name,b.hospital_lat,b.hospital_lng,SUBSTRING_INDEX(u.name,' ',1) donor_first_name FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN users u ON u.id=d.user_id JOIN blood_requests b ON b.id=m.request_id WHERE m.checkin_code=?", [c]);
  if (!m || !inScope(sc, m.hospital_lat, m.hospital_lng)) return s.status(404).json({ error: 'Code not found' }); // same answer for "other hospital": no information leak
  const { hospital_lat, hospital_lng, ...safe } = m; s.json(safe);
});
const act = confirm => async (q, s) => {
  const c = norm(q.body.code); if (!ok(c)) return s.status(400).json({ error: 'Invalid code' });
  const sc = await scopeOf(q); if (sc.error) return s.status(403).json({ error: sc.error });
  const [[m]] = await pool.query('SELECT b.id request_id,b.hospital_lat,b.hospital_lng FROM donor_matches m JOIN blood_requests b ON b.id=m.request_id WHERE m.checkin_code=?', [c]);
  if (!m) return s.status(404).json({ error: 'Code not found' });
  if (!inScope(sc, m.hospital_lat, m.hospital_lng)) {
    await pool.query("INSERT INTO request_audit_logs (request_id,actor_type,actor_id,action) VALUES (?,'HOSPITAL',?,'HOSPITAL_SCOPE_DENIED')", [m.request_id, q.user.id]);
    return s.status(404).json({ error: 'Code not found' });
  }
  const o = await decideMatch({ code: c }, { id: q.user.id, type: q.user.role }, confirm); s.status(o.code).json(o.body);
};
r.post('/confirm', act(true)); r.post('/reject', act(false));
r.get('/pending', async (q, s) => {
  const sc = await scopeOf(q); if (sc.error) return s.status(403).json({ error: sc.error });
  const [rows] = await pool.query("SELECT b.request_code,b.blood_group,b.hospital_name,b.hospital_lat,b.hospital_lng,SUBSTRING_INDEX(u.name,' ',1) donor_first_name,m.arrived_at FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN users u ON u.id=d.user_id JOIN blood_requests b ON b.id=m.request_id WHERE m.status='ARRIVED' ORDER BY m.arrived_at");
  s.json(rows.filter(x => inScope(sc, x.hospital_lat, x.hospital_lng)).map(({ hospital_lat, hospital_lng, ...x }) => x));
});
export default r;
