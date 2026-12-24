
import groovy.json.JsonOutput

// Send pipeline events to the Flask monitoring dashboard.
def sendMonitoringEvent(eventType, description, status, errorMessage = null, details = [:]) {
    def payload = JsonOutput.toJson([
        event_type: eventType,
        description: description,
        status: status,
        error: errorMessage,
        details: details
    ])

    writeFile file: 'monitoring-event.json', text: payload

    // Monitoring failures must not interrupt the deployment pipeline.
    sh(
        script: '''
            if ! curl --fail --silent --show-error --max-time 5 \
                -X POST http://127.0.0.1:5000/api/events \
                -H "Content-Type: application/json" \
                --data-binary @monitoring-event.json; then
                echo "WARNING: Could not send event to monitoring dashboard."
            fi
        ''',
        returnStatus: true
    )
}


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
        DEPLOYMENT_STATUS = 'STARTED'
        ROLLBACK_STATUS = 'NOT_REQUIRED'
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

                    echo "Image: ${env.IMAGE_NAME}"
                    echo "Image Tag: ${env.IMAGE_TAG}"
                    echo "Action: ${params.ACTION}"
                    echo "Port: ${params.PORT}"
                    echo "Simulate Failure: ${params.SIMULATE_FAILURE}"
                }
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
                            script: 'docker inspect --format="{{.Image}}" "$CONTAINER_NAME"',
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
                script {
                    sendMonitoringEvent(
                        'BUILD',
                        "Build #${env.BUILD_NUMBER} started",
                        'SUCCESS',
                        null,
                        [build: env.BUILD_NUMBER, image: env.IMAGE_NAME]
                    )

                    sh """
                    docker build \
                      -t ${env.IMAGE_NAME}:${env.IMAGE_TAG} \
                      -t ${env.IMAGE_NAME}:latest .
                    """

                    sendMonitoringEvent(
                        'BUILD',
                        "Build #${env.BUILD_NUMBER} completed successfully",
                        'SUCCESS',
                        null,
                        [build: env.BUILD_NUMBER, image: "${env.IMAGE_NAME}:${env.IMAGE_TAG}"]
                    )
                }
            }
            post {
                failure {
                    script {
                        sendMonitoringEvent(
                            'BUILD',
                            "Build #${env.BUILD_NUMBER} failed",
                            'FAILED',
                            'Docker build stage failed',
                            [build: env.BUILD_NUMBER]
                        )
                    }
                }
            }
        }

        stage('Deploy') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                script {
                    env.DEPLOYMENT_STATUS = 'STARTED'

                    sendMonitoringEvent(
                        'DEPLOYMENT',
                        "Deployment #${env.BUILD_NUMBER} started",
                        'SUCCESS',
                        null,
                        [build: env.BUILD_NUMBER, port: params.PORT]
                    )

                    sh """
                    docker rm -f ${env.CONTAINER_NAME} || true

                    docker run -d --restart unless-stopped \
                      --name ${env.CONTAINER_NAME} \
                      -p ${params.PORT}:80 \
                      ${env.IMAGE_NAME}:${env.IMAGE_TAG}
                    """

                    sendMonitoringEvent(
                        'DEPLOYMENT',
                        "New application container started",
                        'SUCCESS',
                        null,
                        [build: env.BUILD_NUMBER, port: params.PORT]
                    )
                }
            }
        }

        stage('Health Check') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                script {
                    if (params.SIMULATE_FAILURE) {
                        error("Intentional failure for rollback testing.")
                    } else {
                        sh """
                        sleep 5

                        echo "Checking Docker container status..."

                        if [ "\$(docker inspect --format='{{.State.Running}}' "\$CONTAINER_NAME")" != "true" ]; then
                            echo "ERROR: Container is not running!"
                            exit 1
                        fi

                        echo "Container is running successfully!"

                        echo "Checking application HTTP response..."
                        curl --fail http://localhost:${params.PORT}/

                        echo "Application is healthy!"
                        """
                    }

                    env.DEPLOYMENT_STATUS = 'SUCCESS'

                    sendMonitoringEvent(
                        'DEPLOYMENT',
                        "Deployment #${env.BUILD_NUMBER} passed health checks",
                        'SUCCESS',
                        null,
                        [build: env.BUILD_NUMBER, port: params.PORT]
                    )
                }
            }
            post {
                failure {
                    script {
                        env.DEPLOYMENT_STATUS = 'FAILED'

                        sendMonitoringEvent(
                            'DEPLOYMENT',
                            "Deployment #${env.BUILD_NUMBER} failed health checks",
                            'FAILED',
                            'Application health check failed or simulated failure occurred',
                            [build: env.BUILD_NUMBER, port: params.PORT]
                        )

                        if (env.PREVIOUS_IMAGE?.trim()) {
                            env.ROLLBACK_STATUS = 'ROLLBACK_FAILED'

                            echo "Starting automatic rollback."

                            sendMonitoringEvent(
                                'ROLLBACK',
                                "Rollback started for build #${env.BUILD_NUMBER}",
                                'SUCCESS',
                                null,
                                [build: env.BUILD_NUMBER, previous_image: env.PREVIOUS_IMAGE, port: params.PORT]
                            )

                            try {
                                sh """
                                docker rm -f ${env.CONTAINER_NAME} || true

                                docker run -d --restart unless-stopped \
                                  --name ${env.CONTAINER_NAME} \
                                  -p ${params.PORT}:80 \
                                  ${env.PREVIOUS_IMAGE}

                                sleep 5

                                if [ "\$(docker inspect --format='{{.State.Running}}' "\$CONTAINER_NAME")" != "true" ]; then
                                    echo "Rollback container is not running!"
                                    exit 1
                                fi

                                curl --fail http://localhost:${params.PORT}/
                                """

                                env.ROLLBACK_STATUS = 'SUCCESS'
                                env.DEPLOYMENT_STATUS = 'ROLLED_BACK'

                                sendMonitoringEvent(
                                    'ROLLBACK',
                                    "Rollback completed successfully for build #${env.BUILD_NUMBER}",
                                    'SUCCESS',
                                    null,
                                    [build: env.BUILD_NUMBER, port: params.PORT]
                                )

                                echo "Previous version restored successfully."
                            } catch (rollbackError) {
                                env.ROLLBACK_STATUS = 'ROLLBACK_FAILED'

                                sendMonitoringEvent(
                                    'ROLLBACK',
                                    "Rollback failed for build #${env.BUILD_NUMBER}",
                                    'FAILED',
                                    rollbackError.toString(),
                                    [build: env.BUILD_NUMBER, port: params.PORT]
                                )

                                echo "ERROR: Rollback failed: ${rollbackError}"
                            }
                        } else {
                            env.ROLLBACK_STATUS = 'NO_PREVIOUS_VERSION'

                            sendMonitoringEvent(
                                'ROLLBACK',
                                'Rollback could not be performed: no previous version available',
                                'FAILED',
                                'No previous Docker image was saved',
                                [build: env.BUILD_NUMBER, port: params.PORT]
                            )

                            echo "No previous version available for rollback."
                        }
                    }
                }
            }
        }

        stage('Docker Cleanup') {
            when {
                expression { params.ACTION == 'deploy' }
            }
            steps {
                echo "Removing dangling Docker images..."

                sh 'docker image prune -f'

                echo "Docker cleanup completed successfully."
            }
        }
    }

    post {
        success {
            script {
                sendMonitoringEvent(
                    'PIPELINE',
                    "Jenkins pipeline #${env.BUILD_NUMBER} completed successfully",
                    'SUCCESS',
                    null,
                    [build: env.BUILD_NUMBER, action: params.ACTION]
                )
            }
        }

        failure {
            script {
                sendMonitoringEvent(
                    'PIPELINE',
                    "Jenkins pipeline #${env.BUILD_NUMBER} failed",
                    'FAILED',
                    'Jenkins pipeline finished with failure',
                    [build: env.BUILD_NUMBER, action: params.ACTION]
                )
            }
        }

        always {
            script {
                if (params.ACTION == 'deploy') {
                    if (env.DEPLOYMENT_STATUS == 'STARTED') {
                        env.DEPLOYMENT_STATUS = 'FAILED'
                    }

                    sh '''
                    echo "--------------------------------" >> deployment.log
                    echo "Timestamp: $(date -Is)" >> deployment.log
                    echo "Build: ${BUILD_NUMBER}" >> deployment.log
                    echo "Commit: ${IMAGE_TAG}" >> deployment.log
                    echo "Image: ${IMAGE_NAME}:${IMAGE_TAG}" >> deployment.log
                    echo "Deployment Status: ${DEPLOYMENT_STATUS}" >> deployment.log
                    echo "Rollback Status: ${ROLLBACK_STATUS}" >> deployment.log
                    echo "Port: ${PORT}" >> deployment.log
                    '''

                    archiveArtifacts artifacts: 'deployment.log', allowEmptyArchive: true

                    echo "Deployment log saved and archived."
                }
            }
        }
    }
}
