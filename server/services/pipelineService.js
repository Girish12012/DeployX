import { NodeSSH } from 'node-ssh';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { exec } from 'child_process';
import os from 'os';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function runLocalCommand(cmd, logFn) {
  logFn(`> ${cmd}`);
  try {
    const { stdout, stderr } = await execAsync(cmd);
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

// Port range for deployed apps: 3001 - 8999
let portCounter = 3001;

function getNextPort() {
  return portCounter++;
}

async function createSSH() {
  const ssh = new NodeSSH();
  
  let privateKeyContent;
  try {
    const buf = fs.readFileSync(path.resolve(process.cwd(), PEM_PATH));
    if (buf[0] === 0xff && buf[1] === 0xfe) {
      privateKeyContent = buf.toString('utf16le');
    } else {
      privateKeyContent = buf.toString('utf8');
    }
    // Ensure proper line endings and trailing newline for ssh2 parser
    privateKeyContent = privateKeyContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim() + '\n';
    
    if (privateKeyContent && !privateKeyContent.includes('PRIVATE KEY')) {
      console.error(`[WARNING] Private key may be invalid or in an unsupported format (e.g. PPK). First 30 chars: ${privateKeyContent.slice(0, 30).replace(/\n/g, ' ')}`);
    }
  } catch (err) {
    throw new Error(`Failed to read SSH private key at ${PEM_PATH}: ${err.message}`);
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

export async function ensureDockerInstalled(logFn = console.log) {
  const ssh = await createSSH();
  try {
    const check = await ssh.execCommand('docker --version');
    if (check.code !== 0) {
      logFn('Docker not found, installing...');
      await runCommand(ssh, 'sudo apt-get update -y', logFn);
      await runCommand(ssh, 'sudo apt-get install -y docker.io', logFn);
      await runCommand(ssh, 'sudo systemctl start docker', logFn);
      await runCommand(ssh, 'sudo systemctl enable docker', logFn);
      await runCommand(ssh, `sudo usermod -aG docker ${EC2_USER}`, logFn);
      logFn('Docker installed successfully.');
    } else {
      logFn(`Docker ready: ${check.stdout.trim()}`);
    }
  } finally {
    ssh.dispose();
  }
}

/**
 * Full pipeline: clone → build → push to DockerHub → run on EC2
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
  const port = getNextPort();

  try {
    // Step 1: Clone locally
    onStatus && onStatus('cloning');
    log(`📦 Cloning ${githubRepoUrl} (branch: ${branch}) locally...`);
    if (fs.existsSync(workDir)) {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
    await runLocalCommand(`git clone --depth 1 --branch ${branch} ${githubRepoUrl} "${workDir}"`, log);
    log('✅ Repository cloned locally');

    // Step 2: Auto-generate Dockerfile if missing
    if (!fs.existsSync(path.join(workDir, 'Dockerfile'))) {
      log('⚠️  No Dockerfile found — auto-generating for Node.js app...');
      const dockerfile = [
        'FROM node:20-alpine',
        'WORKDIR /app',
        'COPY package*.json ./',
        'RUN npm install --production 2>/dev/null || npm install',
        'COPY . .',
        'RUN npm run build 2>/dev/null || true',
        `EXPOSE ${port}`,
        'CMD ["sh", "-c", "npm start 2>/dev/null || node index.js 2>/dev/null || npx serve -s dist -l ' + port + '"]',
      ].join('\n');
      fs.writeFileSync(path.join(workDir, 'Dockerfile'), dockerfile);
      log('✅ Dockerfile auto-generated');
    }

    // Step 3: Docker login locally
    log('🔐 Logging into DockerHub locally...');
    await runLocalCommand(`docker login -u "${DOCKERHUB_USER}" -p "${DOCKERHUB_TOKEN}"`, log);

    // Step 4: Build locally
    onStatus && onStatus('building');
    log(`🔨 Building Docker image: ${imageTag}...`);
    await runLocalCommand(`docker build -t ${imageTag} "${workDir}"`, log);
    log('✅ Docker image built');

    // Step 5: Push to DockerHub locally
    onStatus && onStatus('pushing');
    log(`📤 Pushing image to DockerHub...`);
    await runLocalCommand(`docker push ${imageTag}`, log);
    log('✅ Image pushed to DockerHub');

    // Cleanup local temp dir
    if (fs.existsSync(workDir)) {
      fs.rmSync(workDir, { recursive: true, force: true });
    }

    // Step 6: Deploy on EC2
    onStatus && onStatus('deploying');
    const ssh = await createSSH();
    log('✅ SSH connected to EC2');

    try {
      log(`📥 Pulling image on EC2...`);
      await runCommand(ssh, `sudo docker pull ${imageTag}`, log);

      log(`🚀 Deploying container on port ${port}...`);
      await ssh.execCommand(`sudo docker stop ${containerName} 2>/dev/null; sudo docker rm ${containerName} 2>/dev/null`);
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
    log(`🌐 Public URL: ${publicUrl}`);

    return { publicUrl, dockerImage: imageTag, port };
  } catch (err) {
    log(`❌ Pipeline error: ${err.message}`);
    // Cleanup local temp dir on failure if exists
    if (fs.existsSync(workDir)) {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch (e) {}
    }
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
  if (!token) return null;

  const match = repoUrl.match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?$/);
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
      return data.id;
    }
  } catch (_) {
    // Webhook registration is optional, don't fail deployment
  }
  return null;
}
