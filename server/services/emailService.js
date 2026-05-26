import nodemailer from 'nodemailer';

const PLACEHOLDER = 'REPLACE_WITH_16_CHAR_APP_PASSWORD';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

// ── Verify SMTP on startup ────────────────────────────────────────────────────
const gmailUser = process.env.GMAIL_USER;
const gmailPass = process.env.GMAIL_APP_PASSWORD;

if (!gmailUser || !gmailPass || gmailPass === PLACEHOLDER) {
  console.warn(
    '\n⚠️  [EmailService] Gmail credentials are NOT configured.\n' +
    '   OTP emails and deployment notifications will NOT be sent.\n' +
    '   Fix: Set GMAIL_USER and GMAIL_APP_PASSWORD in your .env file.\n' +
    '   Get an App Password at: https://myaccount.google.com/apppasswords\n',
  );
} else {
  transporter.verify((error) => {
    if (error) {
      console.error(
        `\n❌ [EmailService] SMTP verification failed: ${error.message}\n` +
        '   Check that GMAIL_APP_PASSWORD is a valid 16-character App Password\n' +
        '   (not your Gmail login password). Get one at:\n' +
        '   https://myaccount.google.com/apppasswords\n',
      );
    } else {
      console.log(`✅ [EmailService] Gmail SMTP ready — sending from ${gmailUser}`);
    }
  });
}

// ── OTP Email ─────────────────────────────────────────────────────────────────
export async function sendOtpEmail(toEmail, otp, userName = '') {
  if (!gmailUser || !gmailPass || gmailPass === PLACEHOLDER) {
    throw new Error(
      'Email service not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD in your .env file. ' +
      'Get an App Password at: https://myaccount.google.com/apppasswords',
    );
  }

  const mailOptions = {
    from: `"DeployX" <${gmailUser}>`,
    to: toEmail,
    subject: 'Your DeployX Password Reset OTP',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { margin: 0; padding: 0; background: #080e18; font-family: 'Segoe UI', sans-serif; }
          .wrapper { max-width: 520px; margin: 40px auto; background: rgba(255,255,255,0.03); border: 1px solid rgba(0,212,255,0.15); border-radius: 16px; overflow: hidden; }
          .header { background: linear-gradient(135deg, #00d4ff22, #7b2ff722); padding: 36px 40px; text-align: center; border-bottom: 1px solid rgba(0,212,255,0.1); }
          .logo { display: inline-flex; align-items: center; gap: 10px; font-size: 22px; font-weight: 800; color: #fff; letter-spacing: -0.5px; }
          .logo-dot { width: 30px; height: 30px; background: linear-gradient(135deg, #00d4ff, #7b2ff7); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 900; color: #fff; font-size: 16px; }
          .body { padding: 40px; }
          .greeting { color: #8892a4; font-size: 14px; margin-bottom: 8px; }
          .title { color: #fff; font-size: 20px; font-weight: 700; margin-bottom: 24px; }
          .otp-box { background: rgba(0,212,255,0.06); border: 1px solid rgba(0,212,255,0.25); border-radius: 12px; padding: 28px; text-align: center; margin: 24px 0; }
          .otp-label { color: #8892a4; font-size: 12px; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 12px; }
          .otp-code { font-size: 42px; font-weight: 900; color: #00d4ff; letter-spacing: 8px; font-family: 'Courier New', monospace; }
          .otp-expiry { color: #8892a4; font-size: 12px; margin-top: 12px; }
          .note { background: rgba(255,193,7,0.06); border: 1px solid rgba(255,193,7,0.2); border-radius: 8px; padding: 14px 18px; color: #ffc107; font-size: 13px; margin-top: 20px; }
          .footer { padding: 20px 40px; border-top: 1px solid rgba(255,255,255,0.05); text-align: center; color: #484f58; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <div class="header">
            <div class="logo">
              <div class="logo-dot">⚡</div>
              Deploy<span style="color:#00d4ff">X</span>
            </div>
          </div>
          <div class="body">
            <div class="greeting">Hello${userName ? ` ${userName}` : ''},</div>
            <div class="title">Your password reset OTP</div>
            <p style="color:#8892a4; font-size:14px; line-height:1.6;">
              We received a request to reset your DeployX password. Use the OTP below to complete the process.
            </p>
            <div class="otp-box">
              <div class="otp-label">One-Time Password</div>
              <div class="otp-code">${otp}</div>
              <div class="otp-expiry">⏱ Expires in <strong style="color:#fff">5 minutes</strong></div>
            </div>
            <div class="note">
              🔒 If you didn't request this, ignore this email. Your account is safe.
            </div>
          </div>
          <div class="footer">
            © ${new Date().getFullYear()} DeployX · Your cloud deployment platform<br>
            This is an automated email, do not reply.
          </div>
        </div>
      </body>
      </html>
    `,
  };

  await transporter.sendMail(mailOptions);
}

// ── Deployment notification email ────────────────────────────────────────────
export async function sendDeploymentEmail(toEmail, userName, projectName, publicUrl, status) {
  if (!gmailUser || !gmailPass || gmailPass === PLACEHOLDER) {
    // Silently skip — deployment email is non-critical
    return;
  }

  const isSuccess = status === 'success';
  const mailOptions = {
    from: `"DeployX" <${gmailUser}>`,
    to: toEmail,
    subject: isSuccess
      ? `🚀 ${projectName} deployed successfully!`
      : `❌ Deployment failed: ${projectName}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { margin: 0; padding: 0; background: #080e18; font-family: 'Segoe UI', sans-serif; }
          .wrapper { max-width: 520px; margin: 40px auto; background: rgba(255,255,255,0.03); border: 1px solid rgba(0,212,255,0.15); border-radius: 16px; overflow: hidden; }
          .header { background: ${isSuccess ? 'linear-gradient(135deg, #00d4ff22, #00ff8822)' : 'linear-gradient(135deg, #ff444422, #ff000022)'}; padding: 36px 40px; text-align: center; border-bottom: 1px solid ${isSuccess ? 'rgba(0,212,255,0.1)' : 'rgba(255,68,68,0.1)'}; }
          .status-icon { font-size: 48px; margin-bottom: 12px; }
          .body { padding: 40px; color: #8892a4; font-size: 14px; line-height: 1.6; }
          .url-box { background: rgba(0,212,255,0.06); border: 1px solid rgba(0,212,255,0.2); border-radius: 10px; padding: 16px 20px; margin: 20px 0; }
          .url-link { color: #00d4ff; font-weight: 700; word-break: break-all; }
          .footer { padding: 20px 40px; border-top: 1px solid rgba(255,255,255,0.05); text-align: center; color: #484f58; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <div class="header">
            <div class="status-icon">${isSuccess ? '🚀' : '💥'}</div>
            <div style="font-size:22px; font-weight:800; color:#fff;">Deploy<span style="color:#00d4ff">X</span></div>
          </div>
          <div class="body">
            <p>Hi <strong style="color:#fff">${userName || 'there'}</strong>,</p>
            <p>Your project <strong style="color:#fff">${projectName}</strong> ${isSuccess ? 'was deployed successfully! 🎉' : 'failed to deploy. Please check your repository and try again.'}</p>
            ${isSuccess && publicUrl ? `
            <div class="url-box">
              <div style="color:#8892a4; font-size:12px; margin-bottom:6px;">YOUR LIVE URL</div>
              <a href="${publicUrl}" class="url-link">${publicUrl}</a>
            </div>` : ''}
          </div>
          <div class="footer">© ${new Date().getFullYear()} DeployX</div>
        </div>
      </body>
      </html>
    `,
  };
  await transporter.sendMail(mailOptions);
}
