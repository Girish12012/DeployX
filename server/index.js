import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import passport from 'passport';
import { connectDb } from './db.js';
import authRoutes from './routes/auth.js';
import deploymentRoutes from './routes/deployments.js';
import pipelineRoutes from './routes/pipeline.js';
import webhookRoutes from './routes/webhook.js';
import { configurePassport } from './services/passport.js';

const app = express();
const port = process.env.PORT || 5000;
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

// ── CORS ────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: clientOrigin,
  credentials: true,
}));

// ── Webhook route needs raw body BEFORE json parser ─────────────────────────
app.use('/api/webhook', webhookRoutes);

// ── Body parsers ─────────────────────────────────────────────────────────────
app.use(express.json());

// ── Session ──────────────────────────────────────────────────────────────────
app.use(session({
  secret: process.env.SESSION_SECRET || 'deployx-super-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false, // set true when behind HTTPS
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  },
}));

// ── Passport ──────────────────────────────────────────────────────────────────
configurePassport();
app.use(passport.initialize());
app.use(passport.session());

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/deployments', deploymentRoutes);
app.use('/api/pipeline', pipelineRoutes);

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Server error. Please try again.' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
try {
  await connectDb();
  app.listen(port, () => {
    console.log(`✅ API server running on http://localhost:${port}`);
    console.log(`   EC2 target: ${process.env.EC2_HOST || '(not set)'}`);
  });
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
