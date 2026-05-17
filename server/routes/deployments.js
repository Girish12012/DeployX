import express from 'express';
import Deployment from '../models/Deployment.js';
import { seedDeploymentsFor } from '../services/deploymentSeeds.js';

const router = express.Router();

function normalizeId(value) {
  return String(value || '').trim().toLowerCase();
}

function formatRelativeTime(date) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return `${seconds}s ago`;
}

function serializeDeployment(deployment) {
  return {
    _id: deployment._id,
    ownerId: deployment.ownerId,
    project: deployment.project,
    branch: deployment.branch,
    status: deployment.status,
    time: formatRelativeTime(deployment.deployedAt),
    url: deployment.url,
    dot: deployment.dot,
    deployedAt: deployment.deployedAt,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const ownerId = normalizeId(req.query.ownerId);

    if (!ownerId) {
      return res.status(400).json({ message: 'ownerId is required.' });
    }

    await seedDeploymentsFor(ownerId);

    const deployments = await Deployment.find({ ownerId }).sort({ deployedAt: -1 });

    return res.json({ deployments: deployments.map(serializeDeployment) });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const ownerId = normalizeId(req.body.ownerId);
    const project = String(req.body.project || '').trim();

    if (!ownerId || !project) {
      return res.status(400).json({ message: 'ownerId and project are required.' });
    }

    const deployment = await Deployment.create({
      ownerId,
      project,
      branch: String(req.body.branch || 'main').trim(),
      status: req.body.status || 'success',
      url: req.body.url || null,
      dot: req.body.dot || 'blue',
      deployedAt: new Date(),
    });

    return res.status(201).json({ deployment: serializeDeployment(deployment) });
  } catch (error) {
    return next(error);
  }
});

export default router;
