import nodemailer from 'nodemailer';
import { log } from './logger.js';

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for email delivery.`);
  return value;
}

const SMTP_HOST = () => requireEnv('SMTP_HOST');
const SMTP_PORT = () => Number(process.env.SMTP_PORT) || 587;
const SMTP_USER = () => requireEnv('SMTP_USER');
const SMTP_PASS = () => requireEnv('SMTP_PASS');
const SMTP_FROM = () => process.env.SMTP_FROM?.trim() || '"BetterRoads" <auth@betterroads.org>';

type MailTransporter = ReturnType<typeof nodemailer.createTransport>;
let transporter: MailTransporter | null = null;

function getTransporter(): MailTransporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST(),
      port: SMTP_PORT(),
      secure: false, // port 587 with STARTTLS
      auth: {
        user: SMTP_USER(),
        pass: SMTP_PASS(),
      },
      tls: {
        rejectUnauthorized: false, // accommodate internal NetBird routing
      },
    });
  }
  return transporter;
}

export interface SendOtpEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export async function sendEmailOtp(toEmail: string, otp: string): Promise<SendOtpEmailResult> {
  const normalizedEmail = toEmail.trim().toLowerCase();
  try {
    const transport = getTransporter();

    const subject = `Your BetterRoads Verification Code: ${otp}`;
    const text = `Your BetterRoads verification code is: ${otp}

This code is valid for 10 minutes. Enter it in the app to complete your sign in.

If you did not request this verification code, please disregard this email.

Tip: If you do not see our emails in your inbox, please check your spam or junk folder.
`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0d1117; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #e6edf3;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0d1117; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 480px; background-color: #161b22; border: 1px solid #30363d; border-radius: 12px; overflow: hidden; padding: 32px;">
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <span style="display: inline-block; font-size: 20px; font-weight: 700; color: #38bdf8; letter-spacing: 0.5px;">BetterRoads</span>
              <p style="margin: 6px 0 0 0; font-size: 13px; color: #8b949e;">Road Intelligence &amp; Sensor Network</p>
            </td>
          </tr>
          <tr>
            <td>
              <h1 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 600; color: #f0f6fc; text-align: center;">Your Verification Code</h1>
              <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.6; color: #c9d1d9; text-align: center;">
                Use the 6-digit code below to securely sign in or create your contributor account:
              </p>
              
              <div style="background-color: #0d1117; border: 1px solid #38bdf8; border-radius: 8px; padding: 18px 0; text-align: center; margin: 0 0 24px 0;">
                <span style="font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #38bdf8; display: inline-block; padding-left: 8px;">${otp}</span>
              </div>

              <p style="margin: 0 0 16px 0; font-size: 13px; color: #8b949e; line-height: 1.5; text-align: center;">
                This one-time passcode will expire in <strong>10 minutes</strong>.
              </p>

              <div style="background-color: #21262d; border-radius: 6px; padding: 12px 16px; margin: 24px 0 0 0;">
                <p style="margin: 0; font-size: 12px; color: #e3b341; line-height: 1.5;">
                  <strong>Note:</strong> If you don't see future communications in your inbox, please make sure to <strong>check your spam or junk folder</strong> and mark BetterRoads as safe.
                </p>
              </div>

              <p style="margin: 24px 0 0 0; font-size: 12px; color: #6e7681; text-align: center; line-height: 1.4;">
                If you did not request this verification, no action is needed. Your account remains safe.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

    const info = await transport.sendMail({
      from: SMTP_FROM(),
      to: normalizedEmail,
      subject,
      text,
      html,
    });

    log.info('EMAIL_OTP', `Dispatched OTP email to ${normalizedEmail}, messageId=${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    log.error('EMAIL_OTP', `Failed to send OTP email to ${normalizedEmail}`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send OTP email',
    };
  }
}
