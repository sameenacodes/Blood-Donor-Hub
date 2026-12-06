import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import PDFDocument from 'pdfkit';
import { requireRole } from '../middleware/auth.js';
const r = Router(); r.use(requireRole('DONOR'));
const gapSql = "IF(d.gender='FEMALE',120,90)";
const BADGES = [[1, 'First Drop'], [3, 'Life Saver'], [5, 'Hero'], [10, 'Champion']];
r.get('/profile', async (req, res) => {
  const [[p]] = await pool.query(`SELECT u.name,u.email,u.phone,d.id donor_id,d.blood_group,d.city,d.travel_radius_km,d.is_available,d.latitude,d.longitude,d.total_donations,d.successful_donations,d.last_donation_date,d.gender,
    DATE_FORMAT(DATE_ADD(d.last_donation_date, INTERVAL ${gapSql} DAY),'%Y-%m-%d') AS next_eligible_date,
    (d.last_donation_date IS NULL OR d.last_donation_date <= CURDATE() - INTERVAL ${gapSql} DAY) AS eligible_now,
    GREATEST(0, DATEDIFF(DATE_ADD(d.last_donation_date, INTERVAL ${gapSql} DAY), CURDATE())) AS days_until_eligible
    FROM donors d JOIN users u ON u.id=d.user_id WHERE u.id=?`, [req.user.id]);
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json({ ...p, eligible_now: !!p.eligible_now, badges: BADGES.filter(([n]) => p.successful_donations >= n).map(([, name]) => name) });
});
r.get('/history', async (req, res) => {
  const [rows] = await pool.query("SELECT h.id,h.units,h.donated_at,b.request_code,b.blood_group,b.hospital_name FROM donation_history h JOIN donors d ON d.id=h.donor_id JOIN blood_requests b ON b.id=h.request_id WHERE d.user_id=? ORDER BY h.donated_at DESC", [req.user.id]);
  res.json(rows);
});
// Certificate of appreciation (PDF). No patient details are included.
r.get('/certificate/:id', async (req, res) => {
  const [[h]] = await pool.query("SELECT h.id,h.units,h.donated_at,b.blood_group,u.name FROM donation_history h JOIN donors d ON d.id=h.donor_id JOIN users u ON u.id=d.user_id JOIN blood_requests b ON b.id=h.request_id WHERE h.id=? AND u.id=?", [req.params.id, req.user.id]);
  if (!h) return res.status(404).json({ error: 'Donation not found' });
  const name = String(h.name).replace(/[^\x20-\x7E]/g, '').trim() || 'Valued Donor'; // built-in PDF font supports Latin characters only
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf'); res.setHeader('Content-Disposition', `attachment; filename="UrgentAlert-certificate-${h.id}.pdf"`); doc.pipe(res);
  const W = doc.page.width, H = doc.page.height;
  doc.rect(20, 20, W - 40, H - 40).lineWidth(3).stroke('#DC202B'); doc.rect(30, 30, W - 60, H - 60).lineWidth(1).stroke('#111827');
  doc.fillColor('#DC202B').font('Helvetica-Bold').fontSize(34).text('Certificate of Appreciation', 0, 90, { align: 'center' });
  doc.fillColor('#111827').font('Helvetica').fontSize(16).text('This certificate is proudly presented to', 0, 160, { align: 'center' });
  doc.font('Helvetica-Bold').fontSize(38).text(name, 0, 195, { align: 'center' });
  doc.font('Helvetica').fontSize(16).text(`for donating ${h.units} unit(s) of ${h.blood_group} blood in response to an emergency request`, 0, 265, { align: 'center' });
  doc.text(`Donation confirmed on ${new Date(h.donated_at).toISOString().slice(0, 10)}`, 0, 292, { align: 'center' });
  doc.fontSize(14).fillColor('#DC202B').text('Thank you for helping save a life.', 0, 340, { align: 'center' });
  doc.fillColor('#6B7280').fontSize(10).text(`Certificate No. UA-C-${String(h.id).padStart(6, '0')}  |  Issued by UrgentAlert (demonstration platform)`, 0, H - 70, { align: 'center' });
  doc.end();
});
const prof = z.object({ name: z.string().min(2).optional(), phone: z.string().min(8).optional(), city: z.string().optional(), travel_radius_km: z.number().int().min(1).max(100).optional() });
r.put('/profile', async (req, res) => {
  const p = prof.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid input' });
  const { name, phone, city, travel_radius_km } = p.data;
  await pool.query('UPDATE users SET name=COALESCE(?,name),phone=COALESCE(?,phone) WHERE id=?', [name ?? null, phone ?? null, req.user.id]);
  await pool.query('UPDATE donors SET city=COALESCE(?,city),travel_radius_km=COALESCE(?,travel_radius_km) WHERE user_id=?', [city ?? null, travel_radius_km ?? null, req.user.id]);
  res.json({ ok: true });
});
r.put('/availability', async (req, res) => {
  if (typeof req.body.is_available !== 'boolean') return res.status(400).json({ error: 'is_available must be boolean' });
  await pool.query('UPDATE donors SET is_available=? WHERE user_id=?', [req.body.is_available, req.user.id]); res.json({ ok: true });
});
const loc = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) });
r.put('/location', async (req, res) => {
  const p = loc.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid coordinates' });
  await pool.query('UPDATE donors SET latitude=?,longitude=? WHERE user_id=?', [p.data.latitude, p.data.longitude, req.user.id]); res.json({ ok: true });
});
// Requester phone is revealed only after the donor accepts.
r.get('/emergency-requests', async (req, res) => {
  const [rows] = await pool.query(`SELECT m.id match_id,m.status match_status,m.distance_km,m.expires_at,b.request_code,b.blood_group,b.units_required,b.priority,b.hospital_name,b.hospital_address,b.hospital_lat,b.hospital_lng,b.created_at,
    IF(m.status IN ('ACCEPTED','ON_THE_WAY','ARRIVED'),b.requester_phone,NULL) contact_phone,IF(m.status IN ('ACCEPTED','ON_THE_WAY','ARRIVED'),m.checkin_code,NULL) checkin_code
    FROM donor_matches m JOIN donors d ON d.id=m.donor_id JOIN blood_requests b ON b.id=m.request_id
    WHERE d.user_id=? AND m.status<>'QUEUED' ORDER BY b.created_at DESC LIMIT 50`, [req.user.id]);
  res.json(rows);
});
export default r;
