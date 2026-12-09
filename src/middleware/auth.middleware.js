import jwt from 'jsonwebtoken';
import User from '../models/user.js';

// Checks the login token and sets req.user = { id, _id, role, email, name, isVerified }
export const protect = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ status: 'error', message: 'Please log in' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const userId = payload.id || payload._id || payload.userId;
    const user = await User.findById(userId).select('role email name isVerified');

    if (!user) {
      return res.status(401).json({ status: 'error', message: 'User no longer exists' });
    }

    req.user = {
      id: user._id.toString(),
      _id: user._id,
      role: user.role || payload.role,
      email: user.email,
      name: user.name,
      isVerified: user.isVerified,
    };

    next();
  } catch (err) {
    return res.status(401).json({ status: 'error', message: 'Invalid or expired token' });
  }
};