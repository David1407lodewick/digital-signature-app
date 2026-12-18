import jwt from 'jsonwebtoken';
import { config } from '../config.js';
export function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  try { req.user = jwt.verify(token, config.jwtSecret); next(); }
  catch { return res.status(401).json({ error: 'Token tidak valid atau kedaluwarsa.' }); }
}
