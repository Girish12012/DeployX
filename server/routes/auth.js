import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import passport from 'passport';
import User from '../models/User.js';
import PasswordOtp from '../models/PasswordOtp.js';
import { seedDeploymentsFor } from '../services/deploymentSeeds.js';
import { sendOtpEmail } from '../services/emailService.js';

const router = express.Router();

function createPublicUser(user) {
  return {
    id: user._id,
    email: user.email,
    name: user.name || '',
    avatar: user.avatar || '',
    authProvider: user.authProvider || 'local',
  };
}

// ─── Local Signup ─────────────────────────────────────────────────────────────
router.post('/signup', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || password.length < 8) {
      return res.status(400).json({ message: 'Email and a password of at least 8 characters are required.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: passwordHash, authProvider: 'local' });

    await seedDeploymentsFor(user._id.toString());

    req.session.userId = user._id.toString();
    return res.status(201).json({ user: createPublicUser(user) });
  } catch (error) {
    return next(error);
  }
});

// ─── Local Login ──────────────────────────────────────────────────────────────
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !user.password) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    await seedDeploymentsFor(user._id.toString());

    req.session.userId = user._id.toString();
    return res.json({ user: createPublicUser(user) });
  } catch (error) {
    return next(error);
  }
});

// ─── Forgot Password: Request OTP ─────────────────────────────────────────────
router.post('/request-password-otp', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email.' });
    }

    // Expire any existing OTPs
    await PasswordOtp.updateMany({ id: email, usedAt: null }, { usedAt: new Date() });

    const otp = crypto.randomInt(100000, 999999).toString();
    const codeHash = await bcrypt.hash(otp, 12);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await PasswordOtp.create({ id: email, codeHash, expiresAt });

    // Try sending email — fallback to showing OTP in dev mode
    let emailSent = false;
    try {
      await sendOtpEmail(email, otp, user.name);
      emailSent = true;
    } catch (mailErr) {
      console.error('Email send failed:', mailErr.message);
    }

    const isDev = process.env.NODE_ENV !== 'production';

    return res.json({
      message: emailSent
        ? `OTP sent to ${email}. Check your inbox (expires in 5 min).`
        : 'OTP generated. Check server logs or use the displayed code.',
      expiresAt,
      otp: (isDev || !emailSent) ? otp : undefined,
    });
  } catch (error) {
    return next(error);
  }
});

// ─── Change Password with OTP ─────────────────────────────────────────────────
router.post('/change-password', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    const password = String(req.body.password || '');

    if (!email || !otp || password.length < 8) {
      return res.status(400).json({ message: 'Email, OTP, and a password of at least 8 characters are required.' });
    }

    const otpRecord = await PasswordOtp.findOne({
      id: email,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({ message: 'OTP is invalid or expired.' });
    }

    const isValidOtp = await bcrypt.compare(otp, otpRecord.codeHash);
    if (!isValidOtp) {
      return res.status(400).json({ message: 'OTP is invalid or expired.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const updatedUser = await User.findOneAndUpdate({ email }, { password: passwordHash }, { returnDocument: 'after' });

    if (!updatedUser) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    otpRecord.usedAt = new Date();
    await otpRecord.save();

    return res.json({ message: 'Password changed successfully. You can now log in.' });
  } catch (error) {
    return next(error);
  }
});

// ─── GitHub OAuth ─────────────────────────────────────────────────────────────
router.get('/github', passport.authenticate('github', { scope: ['user:email'] }));

router.get(
  '/github/callback',
  passport.authenticate('github', { failureRedirect: '/login?error=github_failed', session: false }),
  (req, res) => {
    // Store user in session, redirect to dashboard
    req.session.userId = req.user._id.toString();
    const userData = encodeURIComponent(JSON.stringify(createPublicUser(req.user)));
    res.redirect(`${process.env.CLIENT_ORIGIN}/dashboard?oauthUser=${userData}`);
  },
);

// ─── Get current session user ─────────────────────────────────────────────────
router.get('/me', async (req, res) => {
  if (!req.session?.userId) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  const user = await User.findById(req.session.userId);
  if (!user) return res.status(401).json({ message: 'User not found' });
  return res.json({ user: createPublicUser(user) });
});

// ─── Logout ───────────────────────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out' });
});

export default router;
