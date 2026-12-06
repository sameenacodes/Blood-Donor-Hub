import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { pool } from '../config/db.js';
let io;
export function initSockets(server) {
  io = new Server(server, { cors: { origin: process.env.CLIENT_URL } });
  io.on('connection', async socket => {
    // Donors/admins authenticate with JWT; patients join a request room using code + tracking token.
    const { token, requestCode, trackingToken } = socket.handshake.auth || {};
    try {
      if (token) { const p = jwt.verify(token, process.env.JWT_SECRET); socket.join(`user:${p.id}`); if (p.role === 'ADMIN') socket.join('admins'); }
      if (requestCode && trackingToken) {
        const h = crypto.createHash('sha256').update(String(trackingToken)).digest('hex');
        const [[ok]] = await pool.query('SELECT 1 ok FROM blood_requests b JOIN tracking_tokens k ON k.request_id=b.id WHERE b.request_code=? AND k.token_hash=?', [requestCode, h]);
        if (ok) socket.join(`request:${requestCode}`);
      }
    } catch { socket.disconnect(true); }
  });
  return io;
}
export const emit = (room, event, data) => io?.to(room).emit(event, data);
