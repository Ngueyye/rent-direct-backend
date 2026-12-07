import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (!transporter) {
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    if (!user || !pass) {
      throw new Error('Missing EMAIL_USER or EMAIL_PASS in environment variables.');
    }

    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });
  }
  return transporter;
}

export async function sendOtpEmail(toEmail, otpCode) {
  const provider = (process.env.OTP_PROVIDER || 'console').toLowerCase();
  const cleanEmail = String(toEmail).trim().toLowerCase();

  if (provider !== 'resend') {
    console.log(`[OTP EMAIL DEV] To: ${cleanEmail} | Code: ${otpCode}`);
    return { delivered: false, provider: 'console' };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'RentDirect <onboarding@resend.dev>';

  if (!apiKey) {
    throw new Error('Missing RESEND_API_KEY in environment variables.');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [cleanEmail],
      subject: 'Your RentDirect Verification Code',
      text: `Your RentDirect verification code is ${otpCode}. It expires in 5 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
          <h2 style="margin-top: 0; color: #111827;">RentDirect Verification Code</h2>
          <p style="color: #374151; font-size: 15px;">Use the code below to complete your sign-in. This code expires in <strong>5 minutes</strong>.</p>
          <div style="margin: 24px 0; padding: 14px; background: #f3f4f6; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #111827; border-radius: 6px;">
            ${otpCode}
          </div>
          <p style="color: #6b7280; font-size: 13px; margin-bottom: 0;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      `,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.message || 'Failed to send email via Resend.');
  }

  return {
    delivered: true,
    provider: 'resend',
    messageId: data.id,
  };
}