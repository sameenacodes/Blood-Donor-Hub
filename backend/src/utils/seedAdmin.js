import 'dotenv/config';
import bcrypt from 'bcrypt';
import { pool } from '../config/db.js';
const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
await pool.query("INSERT INTO users (role,name,email,password_hash) VALUES ('ADMIN','Administrator',?,?) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash)", [process.env.ADMIN_EMAIL, hash]);
if (process.env.HOSPITAL_EMAIL && process.env.HOSPITAL_PASSWORD) {
  await pool.query("INSERT INTO users (role,name,email,password_hash,hospital_name,hospital_lat,hospital_lng,hospital_radius_m) VALUES ('HOSPITAL','Hospital Staff',?,?,?,?,?,?) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),hospital_name=VALUES(hospital_name),hospital_lat=VALUES(hospital_lat),hospital_lng=VALUES(hospital_lng),hospital_radius_m=VALUES(hospital_radius_m)",
    [process.env.HOSPITAL_EMAIL, await bcrypt.hash(process.env.HOSPITAL_PASSWORD, 12), process.env.HOSPITAL_NAME || 'Government Hospital, Kovilpatti (demo)', +(process.env.HOSPITAL_LAT || 9.172), +(process.env.HOSPITAL_LNG || 77.868), +(process.env.HOSPITAL_RADIUS_M || 1500)]);
  console.log('Hospital staff ready:', process.env.HOSPITAL_EMAIL);
}
if (process.env.BANK_EMAIL && process.env.BANK_PASSWORD) {
  await pool.query("INSERT INTO users (role,name,email,password_hash,blood_bank_id) VALUES ('BANK','Blood Bank Staff',?,?,?) ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),blood_bank_id=VALUES(blood_bank_id)", [process.env.BANK_EMAIL, await bcrypt.hash(process.env.BANK_PASSWORD, 12), +(process.env.BANK_ID || 1)]);
  console.log('Blood bank staff ready:', process.env.BANK_EMAIL);
}
console.log('Admin ready:', process.env.ADMIN_EMAIL); process.exit(0);
