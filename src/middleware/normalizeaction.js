const MAP = {
  approve: 'approve', approved: 'approve', accept: 'approve', accepted: 'approve', verify: 'approve', verified: 'approve',
  reject: 'reject', rejected: 'reject', decline: 'reject', declined: 'reject', deny: 'reject', denied: 'reject',
  suspend: 'suspend', suspended: 'suspend',
  dismiss: 'dismiss', dismissed: 'dismiss',
  suspend_listing: 'suspend_listing',
};
const SCOPE = /^\/v1\/(admin|tenancies|reviews)(\/|$)/;

export const normalizeAction = (req, res, next) => {
  if (req.method === 'PATCH' && SCOPE.test(req.originalUrl.split('?')[0]) && req.body && typeof req.body === 'object') {
    const raw = String(req.body.action ?? req.body.status ?? req.body.decision ?? '').trim().toLowerCase();
    if (MAP[raw]) req.body.action = MAP[raw];
    const reason = req.body.note ?? req.body.reason ?? req.body.rejection_reason ?? req.body.rejectionReason;
    if (typeof reason === 'string' && reason) req.body.note = reason;
  }
  next();
};