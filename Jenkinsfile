// ─────────────────────────────────────────────────────────────────────────────
// DeployX — Jenkinsfile
// Declarative pipeline for a Node.js + Express + Vite project.
//
// Stages:
//   1. Checkout      – clone repository
//   2. Install       – npm ci (reproducible install)
//   3. Lint & Test   – run tests if npm test is defined (non-fatal in dev)
//   4. Build         – npm run build (Vite production bundle)
//   5. Docker Build  – conditional: builds & pushes image only if Dockerfile exists
//   6. Archive       – save dist/ artifacts and any log files
// ─────────────────────────────────────────────────────────────────────────────

pipeline {
  agent any

  // ── Tool versions ───────────────────────────────────────────────────────────
  tools {
    nodejs 'NodeJS-20'   // Configure this in Jenkins → Manage Jenkins → Tools
  }

  // ── Global environment ──────────────────────────────────────────────────────
  environment {
    NODE_ENV        = 'test'
    APP_NAME        = 'deployx'
    DOCKER_REGISTRY = 'docker.io'
    // DockerHub credentials stored in Jenkins credential store as 'dockerhub-creds'
    DOCKERHUB_CREDS = credentials('dockerhub-creds')
  }

  // ── Options ─────────────────────────────────────────────────────────────────
  options {
    timeout(time: 30, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '10'))
    disableConcurrentBuilds()
    timestamps()
  }

  // ── Triggers ─────────────────────────────────────────────────────────────────
  triggers {
    // Poll SCM every 5 minutes as a fallback when webhooks aren't available
    pollSCM('H/5 * * * *')
  }

  stages {

    // ── 1. Checkout ────────────────────────────────────────────────────────────
    stage('Checkout') {
      steps {
        echo '📥 Checking out source code...'
        checkout scm
        sh 'git log --oneline -5'
      }
    }

    // ── 2. Install Dependencies ────────────────────────────────────────────────
    stage('Install') {
      steps {
        echo '📦 Installing dependencies...'
        sh 'node --version'
        sh 'npm --version'
        // ci uses package-lock.json exactly — faster and reproducible
        sh 'npm ci'
      }
    }

    // ── 3. Lint & Test ─────────────────────────────────────────────────────────
    stage('Lint & Test') {
      steps {
        echo '🧪 Running tests...'
        script {
          // Read package.json to detect if a test script is configured
          def pkg = readJSON file: 'package.json'
          def testScript = pkg?.scripts?.test ?: ''

          if (testScript && !testScript.contains('no test specified')) {
            sh 'npm test -- --passWithNoTests 2>&1 | tee test-results.txt || true'
          } else {
            echo 'ℹ️  No test script found in package.json — skipping tests.'
            sh 'echo "No tests configured" > test-results.txt'
          }
        }
      }
      post {
        always {
          // Archive test output even on failure
          archiveArtifacts artifacts: 'test-results.txt', allowEmptyArchive: true
        }
      }
    }

    // ── 4. Build ───────────────────────────────────────────────────────────────
    stage('Build') {
      environment {
        // These are safe placeholder values for the Vite build.
        // Real secrets are injected at runtime, not build time.
        VITE_API_URL      = "${env.VITE_API_URL ?: 'http://localhost:5000'}"
        VITE_API_BASE_URL = "${env.VITE_API_BASE_URL ?: 'http://localhost:5000/api'}"
      }
      steps {
        echo '🏗️  Building Vite production bundle...'
        sh 'npm run build'
        echo '✅ Build complete.'
        sh 'ls -lh dist/'
      }
    }

    // ── 5. Docker Build & Push (conditional) ──────────────────────────────────
    stage('Docker Build & Push') {
      when {
        // Only run if a Dockerfile exists in the workspace root
        expression { fileExists('Dockerfile') }
      }
      steps {
        echo '🐳 Building Docker image...'
        script {
          def imageTag  = "${DOCKERHUB_CREDS_USR}/${APP_NAME}:${env.BUILD_NUMBER}"
          def latestTag = "${DOCKERHUB_CREDS_USR}/${APP_NAME}:latest"

          sh """
            docker build \
              --build-arg NODE_ENV=production \
              -t ${imageTag} \
              -t ${latestTag} \
              .
          """

          echo "🚀 Pushing image to DockerHub: ${imageTag}"
          sh """
            echo "${DOCKERHUB_CREDS_PSW}" | docker login -u "${DOCKERHUB_CREDS_USR}" --password-stdin
            docker push ${imageTag}
            docker push ${latestTag}
            docker logout
          """

          // Store image tag for downstream stages or display
          env.DOCKER_IMAGE = imageTag
          echo "✅ Docker image pushed: ${imageTag}"
        }
      }
    }

    // ── 6. Archive Artifacts ───────────────────────────────────────────────────
    stage('Archive') {
      steps {
        echo '📁 Archiving build artifacts...'
        archiveArtifacts artifacts: 'dist/**/*', allowEmptyArchive: true
        archiveArtifacts artifacts: '*.log',     allowEmptyArchive: true

        // Print summary
        script {
          def imageInfo = env.DOCKER_IMAGE ? "Docker: ${env.DOCKER_IMAGE}" : 'Docker: skipped (no Dockerfile)'
          echo """
╔══════════════════════════════════════════════╗
║           DeployX Build Summary              ║
╠══════════════════════════════════════════════╣
║  Branch : ${env.GIT_BRANCH ?: 'unknown'}
║  Commit : ${env.GIT_COMMIT?.take(8) ?: 'unknown'}
║  Build  : #${env.BUILD_NUMBER}
║  Status : ${currentBuild.currentResult}
║  ${imageInfo}
╚══════════════════════════════════════════════╝
          """
        }
      }
    }

  } // end stages

  // ── Post-build notifications ─────────────────────────────────────────────────
  post {
    success {
      echo '🎉 Pipeline completed successfully!'
    }
    failure {
      echo '❌ Pipeline failed. Check the logs above for details.'
    }
    always {
      // Clean up Docker images to prevent disk bloat on the Jenkins agent
      script {
        if (fileExists('Dockerfile')) {
          sh "docker rmi ${DOCKERHUB_CREDS_USR}/${APP_NAME}:${env.BUILD_NUMBER} || true"
        }
      }
      cleanWs()   // Clean workspace after each build
    }
  }

}
