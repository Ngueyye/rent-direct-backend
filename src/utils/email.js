import nodemailer from 'nodemailer';

function createGmailTransporter() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new Error('Missing EMAIL_USER or EMAIL_PASS in environment variables.');
  }

  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    family: 4,
    auth: { user, pass },
  });
}

export async function sendOtpEmail(toEmail, otpCode) {
  const provider = (process.env.OTP_PROVIDER || 'console').toLowerCase();
  const cleanEmail = String(toEmail).trim().toLowerCase();

  if (provider !== 'gmail') {
    console.log(`[OTP EMAIL DEV] To: ${cleanEmail} | Code: ${otpCode}`);
    return { delivered: false, provider: 'console' };
  }

  const transporter = createGmailTransporter();
  const from = process.env.EMAIL_FROM || userFallback(process.env.EMAIL_USER);

  const info = await transporter.sendMail({
    from,
    to: cleanEmail,
    subject: 'Your RentDirect Verification Code',
    text: `Your RentDirect verification code is ${otpCode}. It expires in 10 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
        <h2>RentDirect Verification</h2>
        <p>Your verification code is:</p>
        <h1 style="letter-spacing: 8px; color: #2563eb;">${otpCode}</h1>
        <p>This code will expire in 10 minutes.</p>
        <p>If you did not request this code, please ignore this email.</p>
      </div>
    `,
  });

  return {
    delivered: true,
    provider: 'gmail',
    messageId: info.messageId,
  };
}

function userFallback(emailUser) {
  return emailUser ? `"RentDirect" <${emailUser}>` : 'RentDirect';
}