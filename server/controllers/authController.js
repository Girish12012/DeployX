import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import User from '../models/User.js';
import PasswordOtp from '../models/PasswordOtp.js';
import { sendOtpEmail } from '../services/emailService.js';

const MAX_ATTEMPTS = 5;       // lock OTP after this many bad guesses
const OTP_TTL_MS   = 8 * 60 * 1000; // 8 minutes

// ── Helpers ──────────────────────────────────────────────────────────────────

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(pw) {
  // min 8 chars, at least one letter and one digit
  return pw.length >= 8 && /[a-zA-Z]/.test(pw) && /\d/.test(pw);
}

// ── POST /api/auth/forgot-password ──────────────────────────────────────────
export async function forgotPassword(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }

    // ── Always respond the same way whether email exists or not (no enumeration)
    const genericMsg = 'If an account with that email exists, an OTP has been sent.';

    const user = await User.findOne({ email });

    // Silently succeed even if user not found — prevents email enumeration
    if (!user) {
      return res.status(200).json({ message: genericMsg });
    }

    // Invalidate any previous unexpired OTPs for this email
    await PasswordOtp.updateMany(
      { id: email, usedAt: null },
      { usedAt: new Date() },
    );

    // Generate cryptographically-random 6-digit OTP
    const otp      = crypto.randomInt(100_000, 999_999).toString();
    const codeHash = await bcrypt.hash(otp, 12);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await PasswordOtp.create({ id: email, codeHash, expiresAt });

    // Send email — fallback to dev-console OTP when email is not configured
    const isProduction = process.env.NODE_ENV === 'production';
    let emailSent = false;

    try {
      await sendOtpEmail(email, otp, user.name);
      emailSent = true;
    } catch (mailErr) {
      console.error('[OTP] Email send failed:', mailErr.message);
      if (!isProduction) {
        // Print to server console so developer can test without a real inbox
        console.log(`\n🔑 [DEV ONLY] OTP for ${email}: ${otp}\n`);
      }
    }

    const devOtp = !isProduction && !emailSent ? otp : undefined;

    return res.status(200).json({
      message: emailSent
        ? genericMsg
        : isProduction
          ? genericMsg // hide failure details in production
          : `Email service not configured. Dev OTP: ${otp}`,
      expiresAt,
      // Only exposed in development when email send failed
      otp: devOtp,
    });
  } catch (error) {
    return next(error);
  }
}

// ── POST /api/auth/verify-otp ────────────────────────────────────────────────
export async function verifyOtp(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp   = String(req.body.otp   || '').trim();

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }
    if (!otp || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'A 6-digit OTP is required.' });
    }

    const otpRecord = await PasswordOtp.findOne({
      id: email,
      usedAt: null,
      verified: false,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({ message: 'OTP is invalid or has expired. Please request a new one.' });
    }

    // Brute-force guard
    if (otpRecord.attempts >= MAX_ATTEMPTS) {
      otpRecord.usedAt = new Date(); // burn it
      await otpRecord.save();
      return res.status(429).json({
        message: 'Too many incorrect attempts. Please request a new OTP.',
      });
    }

    const isValid = await bcrypt.compare(otp, otpRecord.codeHash);

    if (!isValid) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      const remaining = MAX_ATTEMPTS - otpRecord.attempts;
      return res.status(400).json({
        message: remaining > 0
          ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new OTP.',
      });
    }

    // Mark as verified — password reset endpoint will check this
    otpRecord.verified = true;
    await otpRecord.save();

    return res.status(200).json({
      message: 'OTP verified successfully. You may now reset your password.',
    });
  } catch (error) {
    return next(error);
  }
}

// ── POST /api/auth/reset-password ────────────────────────────────────────────
export async function resetPassword(req, res, next) {
  try {
    const email    = String(req.body.email    || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const confirm  = String(req.body.confirmPassword || '');

    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: 'A valid email address is required.' });
    }
    if (!password || !isStrongPassword(password)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include at least one letter and one number.',
      });
    }
    if (password !== confirm) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    // Find a verified (but not yet used) OTP for this email
    const otpRecord = await PasswordOtp.findOne({
      id: email,
      verified: true,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({
        message: 'OTP verification not found or expired. Please restart the reset flow.',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Account not found.' });
    }

    // Hash new password and persist
    const passwordHash = await bcrypt.hash(password, 12);
    await User.findByIdAndUpdate(user._id, { password: passwordHash });

    // Consume OTP — prevent reuse
    otpRecord.usedAt = new Date();
    await otpRecord.save();

    return res.status(200).json({
      message: 'Password reset successfully. You can now log in with your new password.',
    });
  } catch (error) {
    return next(error);
  }
}
