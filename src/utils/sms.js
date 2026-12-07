function normalizePhone(phone) {
  return String(phone || '').trim().replace(/[\s()-]/g, '');
}

export async function sendSms(phone, message) {
  const cleanPhone = normalizePhone(phone);
  console.log(`[SMS STUB] To: ${cleanPhone} | Message: ${message}`);
  return {
    delivered: false,
    provider: 'console',
    to: cleanPhone,
  };
}