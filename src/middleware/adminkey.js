const keyList = () => {
  const entries = [];
  const list = process.env.ADMIN_KEYS;
  if (list) {
    for (const part of list.split(',')) {
      const [name, ...rest] = part.trim().split(':');
      const key = rest.join(':');
      if (name && key) entries.push({ name, key });
    }
  }
  if (process.env.ADMIN_KEY) entries.push({ name: 'default', key: process.env.ADMIN_KEY });
  return entries;
};

export const requireAdminKey = (req, res, next) => {
  const given = req.get('x-admin-key');
  const match = given ? keyList().find((e) => e.key === given) : null;
  if (!match) {
    return res.status(403).json({ status: 'error', message: 'Admin access only' });
  }
  req.adminName = match.name;
  next();
};