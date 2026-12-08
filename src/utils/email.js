/**
 * Sends a 6-digit OTP verification email.
 * - OTP_PROVIDER=console (default): logs the OTP in the terminal for local development.
 * - OTP_PROVIDER=brevo: sends a real email via Brevo's HTTPS REST API (port 443, Render-safe).
 */
export async function sendOtpEmail(toEmail, otpCode) {
  const provider = (process.env.OTP_PROVIDER || 'console').trim().toLowerCase();
  const cleanEmail = String(toEmail).trim().toLowerCase();

  if (provider !== 'brevo') {
    console.log(`[OTP EMAIL DEV] To: ${cleanEmail} | Code: ${otpCode}`);
    return {
      delivered: false,
      provider: 'console',
    };
  }

  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.EMAIL_USER?.trim();
  const senderName = (process.env.EMAIL_FROM_NAME || 'RentDirect').trim();

  if (!apiKey || !senderEmail) {
    throw new Error(
      'Missing BREVO_API_KEY or EMAIL_USER in environment variables.'
    );
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to: [
        {
          email: cleanEmail,
        },
      ],
      subject: 'Your RentDirect Verification Code',
      textContent: `Your RentDirect verification code is ${otpCode}. It expires in 10 minutes. If you did not request this code, please ignore this email.`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
          <h2 style="color: #111827; margin-bottom: 12px;">RentDirect Verification</h2>
          <p style="color: #374151; font-size: 15px;">Your 6-digit verification code is:</p>
          <div style="background: #f3f4f6; padding: 14px; text-align: center; border-radius: 6px; margin: 16px 0;">
            <span style="font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #2563eb;">${otpCode}</span>
          </div>
          <p style="color: #4b5563; font-size: 14px;">This code will expire in <strong>10 minutes</strong>.</p>
          <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">If you did not request this code, you can safely ignore this email.</p>
        </div>
      `,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg =
      data?.message || `Brevo API error (HTTP ${response.status})`;
    throw new Error(errorMsg);
  }

  return {
    delivered: true,
    provider: 'brevo',
    messageId: data.messageId || null,
  };
}