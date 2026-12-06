import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { pool } from '../config/db.js';
const r = Router(), base = () => process.env.AI_SERVICE_URL;
const proxy = path => async (req, res) => {
  try { const x = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req.body) }); res.status(x.status).json(await x.json()); }
  catch { res.status(503).json({ error: 'AI service unavailable' }); }
};
r.post('/extract-emergency', proxy('/api/extract-emergency')); // public: patients use voice without login
r.post('/predict-eta', requireRole('ADMIN', 'DONOR'), proxy('/api/predict-eta'));
r.post('/predict-acceptance', requireRole('ADMIN', 'DONOR'), proxy('/api/predict-acceptance'));
const BG = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
// Historical counts are REAL (from blood_requests); the model itself is trained on synthetic data.
r.post('/predict-demand', requireRole('ADMIN'), async (req, res) => {
  const bg = req.body.blood_group; if (!BG.includes(bg)) return res.status(400).json({ error: 'Invalid blood_group' });
  const [hist] = await pool.query("SELECT DATE_FORMAT(created_at,'%Y-%m-%d') date, COUNT(*) count FROM blood_requests WHERE blood_group=? AND created_at>=CURDATE()-INTERVAL 14 DAY GROUP BY date ORDER BY date", [bg]);
  const [[{ recent }]] = await pool.query('SELECT COUNT(*) recent FROM blood_requests WHERE blood_group=? AND created_at>=NOW()-INTERVAL 7 DAY', [bg]);
  const days = [...Array(7)].map((_, i) => { const d = new Date(Date.now() + (i + 1) * 864e5); return { date: d.toISOString().slice(0, 10), day_of_week: (d.getDay() + 6) % 7, month: d.getMonth() + 1 }; });
  try {
    const x = await fetch(base() + '/api/predict-demand', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blood_group: bg, recent_requests_7d: recent, days }) });
    const j = await x.json(); if (!x.ok) return res.status(x.status).json(j);
    const predicted = days.map((d, i) => ({ date: d.date, units: j.predictions[i] }));
    for (const p of predicted) await pool.query('INSERT INTO demand_prediction_logs (blood_group,city,period_start,predicted_units,model_name,is_synthetic) VALUES (?,?,?,?,?,1)', [bg, req.body.city ?? null, p.date, p.units, j.model.model]);
    res.json({ historical: hist, predicted, model: j.model });
  } catch { res.status(503).json({ error: 'AI service unavailable' }); }
});
export default r;
