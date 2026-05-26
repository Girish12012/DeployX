import { NodeSSH } from 'node-ssh';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { exec } from 'child_process';
import os from 'os';
import { promisify } from 'util';
import Deployment from '../models/Deployment.js';

const execAsync = promisify(exec);

async function runLocalCommand(cmd, logFn) {
  logFn(`> ${cmd}`);
  try {
    const { stdout, stderr } = await execAsync(cmd, { maxBuffer: 50 * 1024 * 1024 });
    if (stdout) logFn(stdout.trim());
    if (stderr) logFn(`[stderr] ${stderr.trim()}`);
  } catch (error) {
    if (error.stdout) logFn(error.stdout.trim());
    if (error.stderr) logFn(`[stderr] ${error.stderr.trim()}`);
    throw new Error(`Local command failed: ${cmd}\n${error.message}`);
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PEM_PATH = process.env.EC2_PEM_PATH || path.join(__dirname, '../../deployx-key.pem');
const EC2_HOST = process.env.EC2_HOST;
const EC2_USER = process.env.EC2_USER || 'ubuntu';
const DOCKERHUB_USER = process.env.DOCKERHUB_USERNAME;
const DOCKERHUB_TOKEN = process.env.DOCKERHUB_TOKEN;

// ── Persistent port tracking via MongoDB ─────────────────────────────────────
const PORT_MIN = 3001;
const PORT_MAX = 8999;

async function getNextPort() {
  // Find the highest port currently in the DB
  const lastDep = await Deployment.findOne(
    { port: { $gte: PORT_MIN, $lte: PORT_MAX } },
    { port: 1 },
  ).sort({ port: -1 }).lean();

  const nextPort = lastDep ? lastDep.port + 1 : PORT_MIN;

  if (nextPort > PORT_MAX) {
    throw new Error(`Port pool exhausted (${PORT_MIN}-${PORT_MAX}). Please clean up old deployments.`);
  }
  return nextPort;
}

// ── Framework detection & Dockerfile generation ───────────────────────────────
function detectFramework(workDir) {
  const has = (file) => fs.existsSync(path.join(workDir, file));

  if (has('Dockerfile')) return 'custom';

  // Python
  if (has('requirements.txt') || has('Pipfile') || has('pyproject.toml')) return 'python';

  // Node / JS
  if (has('package.json')) {
    const pkg = JSON.parse(fs.readFileSync(path.join(workDir, 'package.json'), 'utf8'));
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
    const scripts = pkg.scripts || {};

    // React/Vite/Next static build
    if (allDeps.next) return 'nextjs';
    if (allDeps.vite || allDeps['@vitejs/plugin-react']) return 'vite';
    if (allDeps['react-scripts']) return 'cra'; // Create React App
    if (scripts.build && !scripts.start) return 'static-node';

    return 'node';
  }

  // Static HTML
  if (has('index.html')) return 'static';

  return 'node'; // fallback
}

function generateDockerfile(framework, port) {
  switch (framework) {
    case 'python':
      return [
        'FROM python:3.11-slim',
        'WORKDIR /app',
        'COPY requirements.txt* Pipfile* pyproject.toml* ./',
        'RUN pip install --no-cache-dir -r requirements.txt 2>/dev/null || pip install --no-cache-dir .',
        'COPY . .',
        `EXPOSE ${port}`,
        `CMD ["sh", "-c", "gunicorn app:app --bind 0.0.0.0:${port} 2>/dev/null || uvicorn main:app --host 0.0.0.0 --port ${port} 2>/dev/null || python app.py"]`,
      ].join('\n');

    case 'nextjs':
      return [
        'FROM node:20-alpine AS builder',
        'WORKDIR /app',
        'COPY package*.json ./',
        'RUN npm install',
        'COPY . .',
        'RUN npm run build',
        '',
        'FROM node:20-alpine',
        'WORKDIR /app',
        'COPY --from=builder /app/.next .next',
        'COPY --from=builder /app/node_modules node_modules',
        'COPY --from=builder /app/package.json package.json',
        'COPY --from=builder /app/public* public/',
        `EXPOSE ${port}`,
        `ENV PORT=${port}`,
        'CMD ["npm", "start"]',
      ].join('\n');

    case 'vite':
    case 'cra':
    case 'static-node':
      return [
        'FROM node:20-alpine AS builder',
        'WORKDIR /app',
        'COPY package*.json ./',
        'RUN npm install',
        'COPY . .',
        'RUN npm run build 2>/dev/null || true',
        '',
        'FROM node:20-alpine',
        'RUN npm install -g serve',
        'WORKDIR /app',
        'COPY --from=builder /app/dist ./dist',
        'COPY --from=builder /app/build ./build 2>/dev/null || true',
        `EXPOSE ${port}`,
        `CMD ["serve", "-s", "dist", "-l", "${port}"]`,
      ].join('\n');

    case 'static':
      return [
        'FROM nginx:alpine',
        'COPY . /usr/share/nginx/html',
        `RUN sed -i "s/listen  *80;/listen ${port};/g" /etc/nginx/conf.d/default.conf`,
        `EXPOSE ${port}`,
        `CMD ["nginx", "-g", "daemon off;"]`,
      ].join('\n');

    case 'node':
    default:
      return [
        'FROM node:20-alpine',
        'WORKDIR /app',
        'COPY package*.json ./',
        'RUN npm install --production 2>/dev/null || npm install',
        'COPY . .',
        'RUN npm run build 2>/dev/null || true',
        `EXPOSE ${port}`,
        `CMD ["sh", "-c", "npm start 2>/dev/null || node index.js 2>/dev/null || node server.js 2>/dev/null || node src/index.js"]`,
      ].join('\n');
  }
}

// ── SSH helpers ───────────────────────────────────────────────────────────────
async function createSSH() {
  if (!EC2_HOST) {
    throw new Error(
      'EC2_HOST is not set in your .env file. ' +
      'Add EC2_HOST=<your-ec2-ip> to .env and restart the server.',
    );
  }

  const ssh = new NodeSSH();

  let privateKeyContent;
  try {
    const buf = fs.readFileSync(path.resolve(process.cwd(), PEM_PATH));
    if (buf[0] === 0xff && buf[1] === 0xfe) {
      privateKeyContent = buf.toString('utf16le');
    } else {
      privateKeyContent = buf.toString('utf8');
    }
    privateKeyContent = privateKeyContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim() + '\n';

    if (privateKeyContent && !privateKeyContent.includes('PRIVATE KEY')) {
      console.error(`[WARNING] Private key may be invalid or in an unsupported format. First 30 chars: ${privateKeyContent.slice(0, 30).replace(/\n/g, ' ')}`);
    }
  } catch (err) {
    throw new Error(
      `Failed to read SSH private key at ${PEM_PATH}: ${err.message}\n` +
      'Make sure the .pem file exists and EC2_PEM_PATH is set correctly in .env',
    );
  }

  await ssh.connect({
    host: EC2_HOST,
    username: EC2_USER,
    privateKey: privateKeyContent,
    readyTimeout: 30000,
  });
  return ssh;
}

async function runCommand(ssh, cmd, logFn) {
  logFn(`$ ${cmd}`);
  const result = await ssh.execCommand(cmd, {
    onStdout: (chunk) => logFn(chunk.toString().trim()),
    onStderr: (chunk) => logFn(`[stderr] ${chunk.toString().trim()}`),
  });
  if (result.code !== 0 && result.code !== null) {
    throw new Error(`Command failed (exit ${result.code}): ${cmd}\n${result.stderr}`);
  }
  return result;
}

// ── Ensure Docker is installed on EC2 ────────────────────────────────────────
export async function ensureDockerInstalled(logFn = console.log) {
  const ssh = await createSSH();
  try {
    const check = await ssh.execCommand('docker --version');
    if (check.code !== 0) {
      logFn('Docker not found on EC2, installing...');
      await runCommand(ssh, 'sudo apt-get update -y', logFn);
      await runCommand(ssh, 'sudo apt-get install -y docker.io', logFn);
      await runCommand(ssh, 'sudo systemctl start docker', logFn);
      await runCommand(ssh, 'sudo systemctl enable docker', logFn);
      await runCommand(ssh, `sudo usermod -aG docker ${EC2_USER}`, logFn);
      logFn('✅ Docker installed on EC2');
    } else {
      logFn(`✅ Docker ready on EC2: ${check.stdout.trim()}`);
    }
  } finally {
    ssh.dispose();
  }
}

/**
 * Full pipeline: clone → detect framework → build → push to DockerHub → run on EC2
 * @param {Object} opts
 * @param {string} opts.githubRepoUrl  - e.g. https://github.com/user/repo
 * @param {string} opts.branch         - e.g. main
 * @param {string} opts.deploymentId   - MongoDB deployment _id
 * @param {Function} opts.onLog        - called with each log line
 * @param {Function} opts.onStatus     - called with status string
 * @returns {{ publicUrl: string, dockerImage: string, port: number }}
 */
export async function runPipeline({ githubRepoUrl, branch = 'main', deploymentId, onLog, onStatus }) {
  const log = (msg) => {
    const line = `[${new Date().toISOString().slice(11, 19)}] ${msg}`;
    console.log(line);
    if (onLog) onLog(line);
  };

  // Validate required env vars before starting
  if (!DOCKERHUB_USER || !DOCKERHUB_TOKEN) {
    throw new Error('DOCKERHUB_USERNAME and DOCKERHUB_TOKEN must be set in .env');
  }

  // Extract repo name from URL
  const repoName = githubRepoUrl
    .replace(/\.git$/, '')
    .split('/')
    .slice(-1)[0]
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');

  const imageTag = `${DOCKERHUB_USER}/${repoName}:${deploymentId.slice(-8)}`;
  const containerName = `deployx-${repoName}-${deploymentId.slice(-6)}`;
  const workDir = path.join(os.tmpdir(), `deployx-${deploymentId}`);

  // Get a port that persists across restarts
  const port = await getNextPort();

  try {
    // ── Step 1: Clone locally ────────────────────────────────────────────────
    onStatus && onStatus('cloning');
    log(`📦 Cloning ${githubRepoUrl} (branch: ${branch})...`);
    if (fs.existsSync(workDir)) {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
    await runLocalCommand(
      `git clone --depth 1 --branch ${branch} ${githubRepoUrl} "${workDir}"`,
      log,
    );
    log('✅ Repository cloned');

    // ── Step 2: Auto-detect framework & generate Dockerfile if missing ───────
    const framework = detectFramework(workDir);
    if (framework === 'custom') {
      log('✅ Dockerfile found — using existing configuration');
    } else {
      log(`🔍 Detected framework: ${framework} — auto-generating Dockerfile...`);
      const dockerfile = generateDockerfile(framework, port);
      fs.writeFileSync(path.join(workDir, 'Dockerfile'), dockerfile);
      log(`✅ Dockerfile auto-generated for ${framework} app`);
    }

    // ── Step 3: Verify Docker daemon is running ──────────────────────────────
    log('🐳 Checking Docker daemon...');
    try {
      await execAsync('docker info --format "{{.ServerVersion}}"');
      log('✅ Docker daemon is running');
    } catch (dockerErr) {
      throw new Error(
        'Docker Desktop is not running on this machine.\n' +
        'Please start Docker Desktop and wait for it to fully load, then try again.\n' +
        '(On Windows: search for "Docker Desktop" in the Start menu and open it)',
      );
    }

    // ── Step 4: Docker login locally ─────────────────────────────────────────
    log('🔐 Logging into DockerHub...');
    await runLocalCommand(`docker login -u "${DOCKERHUB_USER}" -p "${DOCKERHUB_TOKEN}"`, log);

    // ── Step 4: Build image locally ──────────────────────────────────────────
    onStatus && onStatus('building');
    log(`🔨 Building Docker image: ${imageTag}...`);
    await runLocalCommand(`docker build -t ${imageTag} "${workDir}"`, log);
    log('✅ Docker image built');

    // ── Step 5: Push to DockerHub ────────────────────────────────────────────
    onStatus && onStatus('pushing');
    log('📤 Pushing image to DockerHub...');
    await runLocalCommand(`docker push ${imageTag}`, log);
    log('✅ Image pushed to DockerHub');

    // Cleanup local temp dir
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}

    // ── Step 6: Deploy on EC2 via SSH ────────────────────────────────────────
    onStatus && onStatus('deploying');
    log('🔌 Connecting to EC2...');
    const ssh = await createSSH();
    log(`✅ SSH connected to ${EC2_HOST}`);

    try {
      // Ensure Docker is installed on EC2
      log('🐳 Checking Docker on EC2...');
      const dockerCheck = await ssh.execCommand('docker --version');
      if (dockerCheck.code !== 0) {
        log('📦 Docker not found on EC2. Installing...');
        await runCommand(ssh, 'sudo apt-get update -y', log);
        await runCommand(ssh, 'sudo apt-get install -y docker.io', log);
        await runCommand(ssh, 'sudo systemctl start docker', log);
        await runCommand(ssh, 'sudo systemctl enable docker', log);
        await runCommand(ssh, `sudo usermod -aG docker ${EC2_USER}`, log);
        log('✅ Docker installed successfully on EC2');
      }

      log('📥 Pulling image on EC2...');
      await runCommand(ssh, `sudo docker pull ${imageTag}`, log);

      log(`🚀 Deploying container on port ${port}...`);
      // Stop/remove any existing container with this name
      await ssh.execCommand(
        `sudo docker stop ${containerName} 2>/dev/null; sudo docker rm ${containerName} 2>/dev/null`,
      );
      await runCommand(
        ssh,
        `sudo docker run -d --name ${containerName} --restart unless-stopped -p ${port}:${port} -e PORT=${port} ${imageTag}`,
        log,
      );
      log(`✅ Container running on port ${port}`);
    } finally {
      ssh.dispose();
    }

    const publicUrl = `http://${EC2_HOST}:${port}`;
    log(`🌐 Live at: ${publicUrl}`);
    log('🎉 Deployment complete!');

    return { publicUrl, dockerImage: imageTag, port };
  } catch (err) {
    log(`❌ Pipeline error: ${err.message}`);
    // Cleanup local temp dir on failure
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (_) {}
    throw err;
  }
}

/**
 * Re-run pipeline for an existing deployment (webhook trigger)
 */
export async function redeployPipeline({ githubRepoUrl, branch, deploymentId, onLog, onStatus }) {
  return runPipeline({ githubRepoUrl, branch, deploymentId, onLog, onStatus });
}

/**
 * Register a GitHub webhook so pushes re-trigger the pipeline
 */
export async function registerGithubWebhook(repoUrl, deploymentId) {
  const token = process.env.GITHUB_ACCESS_TOKEN;
  if (!token) {
    console.warn('[Webhook] GITHUB_ACCESS_TOKEN not set — skipping webhook registration.');
    return null;
  }

  const match = repoUrl.match(/github\.com[/:]([\\w.-]+)\/([\\w.-]+?)(?:\.git)?$/);
  if (!match) return null;

  const [, owner, repo] = match;
  const webhookUrl = `${process.env.APP_BASE_URL}/api/webhook/github`;

  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/hooks`, {
      method: 'POST',
      headers: {
        Authorization: `token ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/vnd.github.v3+json',
      },
      body: JSON.stringify({
        name: 'web',
        active: true,
        events: ['push'],
        config: {
          url: webhookUrl,
          content_type: 'json',
          secret: process.env.WEBHOOK_SECRET || 'deployx-secret',
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      console.log(`[Webhook] Registered on ${owner}/${repo} (id: ${data.id})`);
      return data.id;
    } else {
      const err = await res.json().catch(() => ({}));
      console.warn(`[Webhook] Registration failed (${res.status}): ${err.message || 'unknown error'}`);
    }
  } catch (err) {
    console.warn(`[Webhook] Registration error: ${err.message}`);
  }
  return null;
}
