
pipeline {
    agent any

    parameters {
        choice(name: 'ACTION', choices: ['build', 'deploy'], description: 'Pipeline action')
        choice(name: 'PORT', choices: ['8080', '8082'], description: 'Deployment port')
        booleanParam(name: 'SIMULATE_FAILURE', defaultValue: false, description: 'Test automatic rollback')
    }

    environment {
        IMAGE_NAME = 'underground-one'
        CONTAINER_NAME = 'underground-one-container'
        PREVIOUS_IMAGE = ''
        IMAGE_TAG = ''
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
                script {
                    env.IMAGE_TAG = sh(
                        script: 'git rev-parse --short=12 HEAD',
                        returnStdout: true
                    ).trim()
                }

                echo "Image: ${IMAGE_NAME}"
                echo "Image Tag: ${env.IMAGE_TAG}"
                echo "Action: ${params.ACTION}"
                echo "Port: ${params.PORT}"
                echo "Simulate Failure: ${params.SIMULATE_FAILURE}"
            }
        }

        stage('Backup Previous Version') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                script {
                    def exists = sh(
                        script: 'docker inspect "$CONTAINER_NAME" >/dev/null 2>&1',
                        returnStatus: true
                    ) == 0

                    if (exists) {
                        env.PREVIOUS_IMAGE = sh(
                            script: "docker inspect --format='{{.Image}}' \"${env.CONTAINER_NAME}\"",
                            returnStdout: true
                        ).trim()

                        echo "Previous image saved: ${env.PREVIOUS_IMAGE}"
                    } else {
                        echo "No previous deployment found."
                    }
                }
            }
        }

        stage('Build') {
            steps {
                sh '''
                docker build \
                  -t "$IMAGE_NAME:$IMAGE_TAG" \
                  -t "$IMAGE_NAME:latest" .
                '''
                echo "Docker image tagged with commit: ${IMAGE_TAG}"
            }
        }

        stage('Deploy') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                sh '''
                docker rm -f "$CONTAINER_NAME" || true

                docker run -d --restart unless-stopped \
                  --name "$CONTAINER_NAME" \
                  -p ${PORT}:80 "$IMAGE_NAME:$IMAGE_TAG"
                '''
            }
        }

        stage('Health Check') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                script {
                    if (params.SIMULATE_FAILURE) {
                        echo "Simulating health check failure."
                        error("Intentional failure for rollback testing.")
                    } else {
                        sh '''
                        sleep 5
                        curl --fail http://localhost:${PORT}/
                        echo "Application is healthy!"
                        '''
                    }
                }
            }
            post {
                failure {
                    script {
                        if (env.PREVIOUS_IMAGE?.trim()) {
                            echo "Health check failed. Starting automatic rollback."

                            sh '''
                            docker rm -f "$CONTAINER_NAME" || true

                            docker run -d --restart unless-stopped \
                              --name "$CONTAINER_NAME" \
                              -p ${PORT}:80 "$PREVIOUS_IMAGE"

                            sleep 5
                            curl --fail http://localhost:${PORT}/
                            '''

                            echo "Previous version restored successfully."
                        } else {
                            echo "No previous version available for rollback."
                        }
                    }
                }
            }
        }
    }
}
