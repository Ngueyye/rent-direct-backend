import Listing from '../models/listing.js';

const km = (a, b, c, d) => {
  const r = (x) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

export const getMapListings = async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = Number(req.query.radius_km) || 5;
    const near = Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat !== undefined && req.query.lng !== undefined;

    const filter = { status: 'active', 'location.lat': { $ne: null }, 'location.lng': { $ne: null } };
    if (near) {
      const d = radius / 111;
      filter['location.lat'] = { $gte: lat - d, $lte: lat + d };
      filter['location.lng'] = { $gte: lng - d, $lte: lng + d };
    }
    const found = await Listing.find(filter).limit(200);
    let rows = found.map((l) => ({
      listing_id: l._id,
      title: l.title,
      property_type: l.property_type,
      annual_rent_ngn: l.cost_items.find((i) => i.type === 'annual_rent')?.amount_ngn ?? 0,
      location: l.location,
      cover_image_url: l.images?.[0]?.url ?? null,
      ...(near && { distance_km: Number(km(lat, lng, l.location.lat, l.location.lng).toFixed(2)) }),
    }));
    if (near) rows = rows.filter((r) => r.distance_km <= radius).sort((a, b) => a.distance_km - b.distance_km);
    res.status(200).json({ status: 'success', data: rows });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};