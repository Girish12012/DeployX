import rateLimit from 'express-rate-limit';

// ── Helper: shared JSON response for rate-limit hits ─────────────────────────
function rateLimitHandler(req, res) {
  res.status(429).json({
    message: 'Too many requests. Please wait a few minutes and try again.',
  });
}

// ── POST /api/auth/forgot-password ───────────────────────────────────────────
// 5 requests per IP per 15 minutes
export const forgotPasswordLimiter = rateLimit({
  windowMs:         15 * 60 * 1000,
  max:              5,
  standardHeaders:  true,  // Return rate limit info in `RateLimit-*` headers
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  keyGenerator:     (req) => req.ip,
  skipSuccessfulRequests: false,
});

// ── POST /api/auth/verify-otp ────────────────────────────────────────────────
// 10 attempts per IP per 15 minutes (broader — OTP re-sends count per-OTP anyway)
export const verifyOtpLimiter = rateLimit({
  windowMs:         15 * 60 * 1000,
  max:              10,
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  keyGenerator:     (req) => req.ip,
});

// ── POST /api/auth/reset-password ────────────────────────────────────────────
// 5 requests per IP per 15 minutes
export const resetPasswordLimiter = rateLimit({
  windowMs:         15 * 60 * 1000,
  max:              5,
  standardHeaders:  true,
  legacyHeaders:    false,
  handler:          rateLimitHandler,
  keyGenerator:     (req) => req.ip,
});
