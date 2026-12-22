
pipeline {
    agent any

    parameters {
        choice(name: 'ACTION', choices: ['build', 'deploy'], description: 'Pipeline action')
        choice(name: 'PORT', choices: ['8080', '8082'], description: 'Deployment port')
    }

    environment {
        IMAGE_NAME = 'underground-one'
        CONTAINER_NAME = 'underground-one-container'
    }

    triggers {
        githubPush()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Variables') {
            steps {
                echo "Image: ${IMAGE_NAME}"
                echo "Action: ${params.ACTION}"
                echo "Port: ${params.PORT}"
            }
        }

        stage('Build') {
            steps {
                sh 'docker build -t underground-one:latest .'
            }
        }

        stage('Deploy') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                sh '''
                docker rm -f ${CONTAINER_NAME} || true
                docker run -d --restart unless-stopped \
                  --name ${CONTAINER_NAME} \
                  -p ${PORT}:80 ${IMAGE_NAME}:latest
                '''
            }
        }

        stage('Health Check') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                sh '''
                sleep 5
                curl --fail http://localhost:${PORT}/
                echo "Application is healthy!"
                '''
            }
        }
    }
}
