export const requireAdminKey = (req, res, next) => {
  const key = process.env.ADMIN_KEY;
  if (!key || req.get('x-admin-key') !== key) {
    return res.status(403).json({ status: 'error', message: 'Admin access only' });
  }
  next();
};