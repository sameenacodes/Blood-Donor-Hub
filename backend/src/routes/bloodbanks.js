import { Router } from 'express';
import { pool } from '../config/db.js';
import { haversineKm } from '../utils/geo.js';
const r = Router();
r.get('/', async (_q, s) => { const [rows] = await pool.query('SELECT id,name,address,phone,latitude,longitude FROM blood_banks WHERE is_active=1'); s.json(rows); });
r.get('/nearby', async (q, s) => {
  const lat = +q.query.lat, lng = +q.query.lng, bg = q.query.blood_group;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !bg) return s.status(400).json({ error: 'lat, lng, blood_group required' });
  const [rows] = await pool.query('SELECT b.id,b.name,b.address,b.phone,b.latitude,b.longitude,k.units_available FROM blood_banks b JOIN blood_bank_stock k ON k.blood_bank_id=b.id WHERE b.is_active=1 AND k.blood_group=? AND k.units_available>0', [bg]);
  s.json(rows.map(b => ({ ...b, distance_km: +haversineKm(lat, lng, b.latitude, b.longitude).toFixed(1) })).sort((a, b) => a.distance_km - b.distance_km).slice(0, 10));
});
r.get('/:id/stock', async (q, s) => { const [rows] = await pool.query('SELECT blood_group,units_available,updated_at FROM blood_bank_stock WHERE blood_bank_id=?', [q.params.id]); s.json(rows); });
export default r;
