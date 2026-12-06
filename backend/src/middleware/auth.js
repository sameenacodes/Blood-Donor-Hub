import jwt from 'jsonwebtoken';
export const sign = u => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
export const requireRole = (...roles) => (req, res, next) => {
  try {
    const t = (req.headers.authorization || '').replace('Bearer ', '');
    const p = jwt.verify(t, process.env.JWT_SECRET);
    if (!roles.includes(p.role)) return res.status(403).json({ error: 'Forbidden' });
    req.user = p; next();
  } catch { res.status(401).json({ error: 'Unauthorized' }); }
};
