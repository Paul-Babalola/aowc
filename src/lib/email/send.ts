import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 465),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendOtpEmail(email: string, otp: string) {
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Your sign-in code",
    text: `Your sign-in code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it.`,
    html: `
      <div style="font-family:sans-serif;max-width:400px;margin:0 auto">
        <h2 style="color:#440066">Sign in to AOWP</h2>
        <p>Your one-time sign-in code is:</p>
        <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#440066;padding:16px 0">${otp}</div>
        <p style="color:#766D7D;font-size:14px">This code expires in 10 minutes. Do not share it with anyone.</p>
      </div>
    `,
  });
}
