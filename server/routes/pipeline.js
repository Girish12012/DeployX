import express from 'express';
import Deployment from '../models/Deployment.js';
import { runPipeline, registerGithubWebhook } from '../services/pipelineService.js';
import { sendDeploymentEmail } from '../services/emailService.js';
import User from '../models/User.js';

const router = express.Router();

// In-memory log store (keyed by deploymentId) for live streaming
const liveLogs = new Map();

function getUserId(req) {
  // Support both session and localStorage token (legacy)
  if (req.session?.userId) return req.session.userId;
  const raw = req.headers['x-user-id'];
  return raw ? String(raw).trim() : null;
}

// ─── POST /api/pipeline/deploy ────────────────────────────────────────────────
// Kick off a full deployment pipeline for a GitHub repo
router.post('/deploy', async (req, res, next) => {
  try {
    const ownerId = getUserId(req);
    if (!ownerId) return res.status(401).json({ message: 'Not authenticated.' });

    const githubRepoUrl = String(req.body.githubRepoUrl || '').trim();
    const branch = String(req.body.branch || 'main').trim();

    if (!githubRepoUrl || !githubRepoUrl.includes('github.com')) {
      return res.status(400).json({ message: 'A valid GitHub repository URL is required.' });
    }

    const repoName = githubRepoUrl
      .replace(/\.git$/, '')
      .split('/')
      .slice(-1)[0];

    // Create deployment record with 'queued' status
    const deployment = await Deployment.create({
      ownerId,
      project: repoName,
      githubRepoUrl,
      branch,
      status: 'queued',
      dot: ['blue', 'green', 'purple'][Math.floor(Math.random() * 3)],
      logs: [`[${new Date().toISOString().slice(11,19)}] 🚀 Deployment queued for ${repoName}`],
    });

    const deploymentId = deployment._id.toString();
    liveLogs.set(deploymentId, deployment.logs.slice());

    // Respond immediately with deployment record (pipeline runs async)
    res.status(202).json({
      deployment: {
        _id: deploymentId,
        project: repoName,
        status: 'queued',
        branch,
        githubRepoUrl,
      },
      message: 'Pipeline started. Use /api/pipeline/logs/:id to stream logs.',
    });

    // ── Run pipeline async ──────────────────────────────────────────────────
    (async () => {
      const addLog = (line) => {
        const logs = liveLogs.get(deploymentId) || [];
        logs.push(line);
        liveLogs.set(deploymentId, logs);
        // Persist every 5 lines to MongoDB
        if (logs.length % 5 === 0) {
          Deployment.findByIdAndUpdate(deploymentId, { logs }).catch(() => {});
        }
      };

      const setStatus = (status) => {
        Deployment.findByIdAndUpdate(deploymentId, { status }).catch(() => {});
      };

      try {
        const { publicUrl, dockerImage, port } = await runPipeline({
          githubRepoUrl,
          branch,
          deploymentId,
          onLog: addLog,
          onStatus: setStatus,
        });

        // Register GitHub webhook for auto re-deploy
        const webhookId = await registerGithubWebhook(githubRepoUrl, deploymentId);

        const finalLogs = liveLogs.get(deploymentId) || [];
        await Deployment.findByIdAndUpdate(deploymentId, {
          status: 'success',
          publicUrl,
          dockerImage,
          port,
          webhookId,
          logs: finalLogs,
        });

        // Send success email
        try {
          const user = await User.findById(ownerId);
          if (user?.email && !user.email.includes('@github.noemail')) {
            await sendDeploymentEmail(user.email, user.name, repoName, publicUrl, 'success');
          }
        } catch (_) {}
      } catch (err) {
        const finalLogs = liveLogs.get(deploymentId) || [];
        finalLogs.push(`[${new Date().toISOString().slice(11,19)}] ❌ ${err.message}`);
        await Deployment.findByIdAndUpdate(deploymentId, {
          status: 'failed',
          errorMessage: err.message,
          logs: finalLogs,
        });

        // Send failure email
        try {
          const user = await User.findById(ownerId);
          if (user?.email && !user.email.includes('@github.noemail')) {
            await sendDeploymentEmail(user.email, user.name, repoName, null, 'failed');
          }
        } catch (_) {}
      } finally {
        // Keep logs in memory for 10 minutes then clean up
        setTimeout(() => liveLogs.delete(deploymentId), 10 * 60 * 1000);
      }
    })();
  } catch (error) {
    return next(error);
  }
});

// ─── GET /api/pipeline/logs/:id ───────────────────────────────────────────────
// Server-Sent Events stream for live build logs
router.get('/logs/:id', async (req, res) => {
  const deploymentId = req.params.id;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  let lastIndex = 0;

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  // Send existing logs immediately
  const existing = liveLogs.get(deploymentId) || [];
  existing.forEach((line) => send({ type: 'log', line }));
  lastIndex = existing.length;

  const interval = setInterval(async () => {
    // Send new live logs
    const current = liveLogs.get(deploymentId) || [];
    if (current.length > lastIndex) {
      current.slice(lastIndex).forEach((line) => send({ type: 'log', line }));
      lastIndex = current.length;
    }

    // Check deployment status
    try {
      const dep = await Deployment.findById(deploymentId).select('status publicUrl');
      if (dep) {
        send({ type: 'status', status: dep.status, publicUrl: dep.publicUrl });
        if (['success', 'failed'].includes(dep.status)) {
          clearInterval(interval);
          res.end();
        }
      }
    } catch (_) {}
  }, 1000);

  req.on('close', () => clearInterval(interval));
});

// ─── GET /api/pipeline/deployments ────────────────────────────────────────────
router.get('/deployments', async (req, res, next) => {
  try {
    const ownerId = getUserId(req);
    if (!ownerId) return res.status(401).json({ message: 'Not authenticated.' });

    const deployments = await Deployment.find({ ownerId })
      .sort({ deployedAt: -1 })
      .limit(50);

    return res.json({ deployments });
  } catch (error) {
    return next(error);
  }
});

export default router;
