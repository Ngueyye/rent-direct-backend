const op = (summary, tag, extra = {}) => ({
  summary,
  tags: [tag],
  responses: { '2XX': { description: 'Success' }, '4XX': { description: 'Error (read the message field)' } },
  ...extra,
});
const str = { type: 'string' };
const idParam = { name: 'id', in: 'path', required: true, schema: str };
const query = (name, description) => ({ name, in: 'query', schema: str, description });
const json = (properties, required = []) => ({
  required: true,
  content: { 'application/json': { schema: { type: 'object', required, properties } } },
});
const adminKey = [{ adminKey: [] }];

const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'RentDirect API',
    version: '1.0.0',
    description: 'Direct landlord rental platform. Base path /v1. Admin routes need the x-admin-key header.',
  },
  servers: [
    { url: 'http://localhost:5000/v1', description: 'Local' },
    { url: 'https://YOUR-RENDER-URL.onrender.com/v1', description: 'Live (replace after hosting)' },
  ],
  components: { securitySchemes: { adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key' } } },
  paths: {
    '/landlords/verifications': {
      post: op('Upload government ID and ownership proof', 'Verification', {
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['gov_id', 'ownership_proof'],
                properties: {
                  gov_id: { type: 'string', format: 'binary' },
                  ownership_proof: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
      }),
    },
    '/listings': {
      get: op('Search listings', 'Listings', {
        parameters: [
          query('neighbourhood_id', 'Area'),
          query('property_type', 'Property type'),
          query('max_total', 'Maximum total move-in cost (NGN)'),
          query('sort', 'newest, price_asc or price_desc'),
          query('page', 'Page number'),
        ],
      }),
      post: op('Create a listing with cost breakdown', 'Listings', {
        requestBody: json({ title: str, property_type: str, neighbourhood_id: str, cost_items: { type: 'array', items: { type: 'object' } } }),
      }),
    },
    '/listings/{id}/status': {
      patch: op('Change listing status (Let = rented)', 'Listings', { parameters: [idParam], requestBody: json({ status: str }, ['status']) }),
    },
    '/listings/{id}/slots': {
      post: op('Landlord creates viewing slots', 'Viewings', { parameters: [idParam], requestBody: json({ slots: { type: 'array', items: { type: 'object' } } }, ['slots']) }),
      get: op('List viewing slots', 'Viewings', { parameters: [idParam] }),
    },
    '/bookings': {
      post: op('Tenant books a slot (409 if taken)', 'Viewings', { requestBody: json({ listing_id: str, slot_id: str }, ['listing_id', 'slot_id']) }),
    },
    '/bookings/{id}': {
      patch: op('Confirm or decline a booking', 'Viewings', { parameters: [idParam], requestBody: json({ action: str }, ['action']) }),
    },
    '/bookings/{id}/feedback': {
      post: op('Record attendance and listing accuracy', 'Viewings', { parameters: [idParam], requestBody: json({ attended: { type: 'boolean' }, listing_accuracy: { type: 'number' }, comment: str }, ['attended']) }),
    },
    '/messages': {
      post: op('Send a message', 'Messages', { requestBody: json({ sender: str, receiver: str, text: str }, ['receiver', 'text']) }),
      get: op('Get a conversation', 'Messages', { parameters: [query('me', 'Your user id'), query('with', 'Other user id')] }),
    },
    '/tenancies/verify': {
      post: op('Past tenant submits proof of tenancy', 'Reviews', { requestBody: json({ listing_id: str, proof_note: str }, ['listing_id', 'proof_note']) }),
    },
    '/tenancies/{id}': {
      patch: op('Admin approves or rejects a tenancy', 'Reviews', { security: adminKey, parameters: [idParam], requestBody: json({ action: str }, ['action']) }),
    },
    '/reviews': {
      post: op('Submit a review (six criteria, 1 to 5)', 'Reviews', { requestBody: json({ tenancy_id: str, listing_id: str, ratings: { type: 'object' }, comment: str }, ['tenancy_id', 'listing_id', 'ratings']) }),
    },
    '/reviews/{id}/moderation': {
      patch: op('Admin approves or rejects a review', 'Reviews', { security: adminKey, parameters: [idParam], requestBody: json({ action: str }, ['action']) }),
    },
    '/reviews/{id}/responses': {
      post: op('Landlord replies to a published review', 'Reviews', { parameters: [idParam], requestBody: json({ text: str }, ['text']) }),
    },
    '/listings/{id}/reviews': {
      get: op('Published reviews with average ratings', 'Reviews', { parameters: [idParam] }),
    },
    '/reports': {
      post: op('Report a fake or misleading listing', 'Reports', { requestBody: json({ listing_id: str, reason: str, details: str }, ['listing_id', 'reason']) }),
    },
    '/admin/verifications': {
      get: op('Verification queue', 'Admin', { security: adminKey, parameters: [query('status', 'pending, approved or rejected')] }),
    },
    '/admin/verifications/{id}': {
      patch: op('Approve or reject landlord documents', 'Admin', { security: adminKey, parameters: [idParam], requestBody: json({ action: str, note: str }, ['action']) }),
    },
    '/admin/listings/{id}': {
      patch: op('Approve or suspend a listing', 'Admin', { security: adminKey, parameters: [idParam], requestBody: json({ action: str }, ['action']) }),
    },
    '/admin/reports': {
      get: op('Report queue', 'Admin', { security: adminKey, parameters: [query('status', 'open, resolved or dismissed')] }),
    },
    '/admin/reports/{id}': {
      patch: op('Suspend the listing or dismiss the report', 'Admin', { security: adminKey, parameters: [idParam], requestBody: json({ action: str, note: str }, ['action']) }),
    },
    '/admin/analytics': {
      get: op('Dashboard numbers', 'Admin', { security: adminKey }),
    },
  },
};

export default swaggerSpec;