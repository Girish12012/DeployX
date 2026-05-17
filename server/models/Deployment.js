import mongoose from 'mongoose';

const deploymentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    project: {
      type: String,
      required: true,
      trim: true,
    },
    githubRepoUrl: {
      type: String,
      trim: true,
      default: null,
    },
    branch: {
      type: String,
      required: true,
      trim: true,
      default: 'main',
    },
    status: {
      type: String,
      enum: ['queued', 'cloning', 'building', 'pushing', 'deploying', 'success', 'failed'],
      default: 'queued',
    },
    dockerImage: {
      type: String,
      default: null,
    },
    publicUrl: {
      type: String,
      default: null,
    },
    port: {
      type: Number,
      default: null,
    },
    logs: {
      type: [String],
      default: [],
    },
    errorMessage: {
      type: String,
      default: null,
    },
    webhookId: {
      type: Number,
      default: null,
    },
    dot: {
      type: String,
      enum: ['blue', 'green', 'purple'],
      default: 'blue',
    },
    deployedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

export default mongoose.model('Deployment', deploymentSchema);
