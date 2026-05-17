import express from 'express';
import crypto from 'crypto';
import Deployment from '../models/Deployment.js';
import { redeployPipeline } from '../services/pipelineService.js';

const router = express.Router();

// ─── POST /api/webhook/github ─────────────────────────────────────────────────
// GitHub sends push events here → re-trigger pipeline for matching deployment
router.post('/github', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const secret = process.env.WEBHOOK_SECRET || 'deployx-secret';
    const signature = req.headers['x-hub-signature-256'];

    // Verify GitHub signature
    if (signature) {
      const expected = `sha256=${crypto.createHmac('sha256', secret).update(req.body).digest('hex')}`;
      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
        return res.status(401).json({ message: 'Invalid signature.' });
      }
    }

    const payload = JSON.parse(req.body.toString());
    const repoUrl = payload?.repository?.html_url || payload?.repository?.clone_url;
    const branch = (payload?.ref || 'refs/heads/main').replace('refs/heads/', '');

    if (!repoUrl) {
      return res.status(400).json({ message: 'No repository URL in payload.' });
    }

    // Find the latest successful deployment for this repo
    const existingDeployment = await Deployment.findOne({
      githubRepoUrl: { $regex: repoUrl.replace('https://github.com/', ''), $options: 'i' },
      status: 'success',
    }).sort({ deployedAt: -1 });

    if (!existingDeployment) {
      return res.status(404).json({ message: 'No matching deployment found for this repo.' });
    }

    // Create a new deployment record for the re-deploy
    const newDeployment = await Deployment.create({
      ownerId: existingDeployment.ownerId,
      project: existingDeployment.project,
      githubRepoUrl: existingDeployment.githubRepoUrl,
      branch,
      status: 'queued',
      dot: existingDeployment.dot,
      logs: [`[${new Date().toISOString().slice(11,19)}] 🔔 Webhook triggered by push to ${branch}`],
    });

    res.json({ message: 'Webhook received. Re-deploying...', deploymentId: newDeployment._id });

    // Run pipeline async
    (async () => {
      const logs = newDeployment.logs.slice();
      const addLog = (line) => {
        logs.push(line);
        if (logs.length % 5 === 0) {
          Deployment.findByIdAndUpdate(newDeployment._id, { logs }).catch(() => {});
        }
      };

      try {
        const { publicUrl, dockerImage, port } = await redeployPipeline({
          githubRepoUrl: existingDeployment.githubRepoUrl,
          branch,
          deploymentId: newDeployment._id.toString(),
          onLog: addLog,
          onStatus: (status) => Deployment.findByIdAndUpdate(newDeployment._id, { status }).catch(() => {}),
        });

        await Deployment.findByIdAndUpdate(newDeployment._id, {
          status: 'success',
          publicUrl,
          dockerImage,
          port,
          logs,
        });
      } catch (err) {
        logs.push(`[${new Date().toISOString().slice(11,19)}] ❌ ${err.message}`);
        await Deployment.findByIdAndUpdate(newDeployment._id, {
          status: 'failed',
          errorMessage: err.message,
          logs,
        });
      }
    })();
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ message: 'Webhook processing failed.' });
  }
});

export default router;
