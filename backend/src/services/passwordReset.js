import crypto from 'crypto';
import { pool } from '../config/db.js';
export const sha = s => crypto.createHash('sha256').update(s).digest('hex');
// Single-use, 30 minute reset link. Only the hash of the token is stored.
export async function issueResetLink(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO password_resets (user_id,token_hash,expires_at) VALUES (?,?,NOW() + INTERVAL 30 MINUTE)', [userId, sha(token)]);
  return `${process.env.CLIENT_URL}/reset-password?token=${token}`;
}
