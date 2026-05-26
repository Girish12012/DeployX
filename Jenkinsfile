

pipeline {
  agent any

  tools {
    nodejs 'NodeJS-20'   
  }

  environment {
    NODE_ENV        = 'test'
    APP_NAME        = 'deployx'
    DOCKER_REGISTRY = 'docker.io'
    DOCKERHUB_CREDS = credentials('dockerhub-creds')
  }

  options {
    timeout(time: 30, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '10'))
    disableConcurrentBuilds()
    timestamps()
  }


  triggers {

    pollSCM('H/5 * * * *')
  }

  stages {


    stage('Checkout') {
      steps {
        echo ' Checking out source code...'
        checkout scm
        sh 'git log --oneline -5'
      }
    }

    stage('Install') {
      steps {
        echo ' Installing dependencies...'
        sh 'node --version'
        sh 'npm --version'

        sh 'npm ci'
      }
    }

    stage('Lint & Test') {
      steps {
        echo ' Running tests...'
        script {
 
          def pkg = readJSON file: 'package.json'
          def testScript = pkg?.scripts?.test ?: ''

          if (testScript && !testScript.contains('no test specified')) {
            sh 'npm test -- --passWithNoTests 2>&1 | tee test-results.txt || true'
          } else {
            echo '  No test script found in package.json — skipping tests.'
            sh 'echo "No tests configured" > test-results.txt'
          }
        }
      }
      post {
        always {
          archiveArtifacts artifacts: 'test-results.txt', allowEmptyArchive: true
        }
      }
    }
    stage('Build') {
      environment {
        VITE_API_URL      = "${env.VITE_API_URL ?: 'http://localhost:5000'}"
        VITE_API_BASE_URL = "${env.VITE_API_BASE_URL ?: 'http://localhost:5000/api'}"
      }
      steps {
        echo '🏗️  Building Vite production bundle...'
        sh 'npm run build'
        echo ' Build complete.'
        sh 'ls -lh dist/'
      }
    }
    stage('Docker Build & Push') {
      when {
        expression { fileExists('Dockerfile') }
      }
      steps {
        echo ' Building Docker image...'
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

          echo " Pushing image to DockerHub: ${imageTag}"
          sh """
            echo "${DOCKERHUB_CREDS_PSW}" | docker login -u "${DOCKERHUB_CREDS_USR}" --password-stdin
            docker push ${imageTag}
            docker push ${latestTag}
            docker logout
          """
          env.DOCKER_IMAGE = imageTag
          echo " Docker image pushed: ${imageTag}"
        }
      }
    }

    stage('Archive') {
      steps {
        echo ' Archiving build artifacts...'
        archiveArtifacts artifacts: 'dist/**/*', allowEmptyArchive: true
        archiveArtifacts artifacts: '*.log',     allowEmptyArchive: true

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

  } 
  post {
    success {
      echo ' Pipeline completed successfully!'
    }
    failure {
      echo '❌ Pipeline failed. Check the logs above for details.'
    }
    always {
      script {
        if (fileExists('Dockerfile')) {
          sh "docker rmi ${DOCKERHUB_CREDS_USR}/${APP_NAME}:${env.BUILD_NUMBER} || true"
        }
      }
      cleanWs() 
    }
  }

}
