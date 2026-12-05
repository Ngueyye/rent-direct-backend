import { Contiguity, ContiguityError } from 'contiguity';

const contiguityClient = process.env.CONTIGUITY_API_KEY
  ? new Contiguity(process.env.CONTIGUITY_API_KEY)
  : null;

function normalizeE164(phone) {
  return String(phone).trim().replace(/[\s()-]/g, '');
}

export async function sendSms(phone, message) {
  const provider = (process.env.SMS_PROVIDER || 'console').toLowerCase();
  const formattedPhone = normalizeE164(phone);

  if (provider !== 'contiguity') {
    console.log(`[SMS DEV] To: ${formattedPhone} | Message: ${message}`);
    return { delivered: false, provider: 'console' };
  }

  if (!contiguityClient) {
    throw new Error('Missing CONTIGUITY_API_KEY in environment.');
  }

  try {
    const result = await contiguityClient.text.send({
      to: formattedPhone,
      message,
    });

    return {
      delivered: true,
      provider: 'contiguity',
      messageId: result.message_id,
      data: result,
    };
  } catch (err) {
    if (err instanceof ContiguityError) {
      throw new Error(err.message || 'Contiguity SMS delivery failed');
    }
    throw err;
  }
}