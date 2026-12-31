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

export async function sendInvitationEmail(
  email: string,
  orgName: string,
  inviterName: string | null,
  acceptUrl: string,
) {
  const smtpConfigured = !!(
    process.env.SMTP_HOST &&
    process.env.SMTP_PASS &&
    process.env.SMTP_PASS !== "your-api-key"
  );
  if (!smtpConfigured) {
    console.log(`\n[DEV] Invitation for ${email}: ${acceptUrl}\n`);
    return;
  }
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: `You've been invited to join ${orgName}`,
    text: `${inviterName ?? "Someone"} has invited you to join ${orgName}.\n\nAccept your invitation: ${acceptUrl}\n\nThis link expires in 7 days.`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#440066">You've been invited to ${orgName}</h2>
        <p>${inviterName ?? "Someone"} has invited you to join their organization on AOWP.</p>
        <a href="${acceptUrl}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#440066;color:#fff;border-radius:6px;text-decoration:none;font-weight:600">
          Accept Invitation
        </a>
        <p style="color:#766D7D;font-size:14px">This invitation expires in 7 days. If you weren't expecting this, you can ignore it.</p>
      </div>
    `,
  });
}

export async function sendNotificationEmail(
  recipientEmail: string,
  title: string,
  body: string | null | undefined,
  link: string | null | undefined,
) {
  const smtpConfigured = !!(
    process.env.SMTP_HOST &&
    process.env.SMTP_PASS &&
    process.env.SMTP_PASS !== "your-api-key"
  );
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const fullLink = link
    ? link.startsWith("http") ? link : `${appUrl}${link}`
    : appUrl;

  if (!smtpConfigured) {
    console.log(`\n[DEV] Email notification → ${recipientEmail}: ${title}\n`);
    return;
  }

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: recipientEmail,
    subject: title,
    text: `${title}${body ? `\n\n${body}` : ""}\n\nView: ${fullLink}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#440066">${title}</h2>
        ${body ? `<p style="color:#1a1a1a">${body}</p>` : ""}
        <a href="${fullLink}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#440066;color:#fff;border-radius:6px;text-decoration:none;font-weight:600">
          View in AOWP
        </a>
        <p style="color:#766D7D;font-size:12px">You're receiving this because you have notifications enabled.</p>
      </div>
    `,
  });
}

export async function sendScheduledReportEmail(
  recipientEmail: string,
  recipientName: string | null,
  reportName: string,
  schedule: string,
  reportPath: string,
) {
  const smtpConfigured = !!(
    process.env.SMTP_HOST &&
    process.env.SMTP_PASS &&
    process.env.SMTP_PASS !== "your-api-key"
  );
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const fullLink = `${appUrl}${reportPath}`;
  const greeting = recipientName ? `Hi ${recipientName},` : "Hi,";
  const scheduleLabel =
    schedule === "DAILY" ? "daily" : schedule === "WEEKLY" ? "weekly" : "monthly";

  if (!smtpConfigured) {
    console.log(`\n[DEV] Scheduled report email → ${recipientEmail}: ${reportName} (${scheduleLabel})\n`);
    return;
  }

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: recipientEmail,
    subject: `Your ${scheduleLabel} report: ${reportName}`,
    text: `${greeting}\n\nYour ${scheduleLabel} report "${reportName}" is ready.\n\nView it here: ${fullLink}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#440066">Your ${scheduleLabel} report is ready</h2>
        <p>${greeting}</p>
        <p>Your report <strong>${reportName}</strong> has been generated.</p>
        <a href="${fullLink}" style="display:inline-block;margin:16px 0;padding:12px 24px;background:#440066;color:#fff;border-radius:6px;text-decoration:none;font-weight:600">
          View Report
        </a>
        <p style="color:#766D7D;font-size:12px">You're receiving this because you have scheduled reports enabled.</p>
      </div>
    `,
  });
}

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
