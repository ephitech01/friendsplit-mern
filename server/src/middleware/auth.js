import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function readToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim();
}

// Rejects the request unless a valid JWT is present. Sets req.user.
export async function requireAuth(req, res, next) {
  const token = readToken(req);
  if (!token) {
    return res.status(401).json({ error: 'You need to sign in first.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.userId);
    if (!user) {
      return res.status(401).json({ error: 'That account no longer exists.' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}
