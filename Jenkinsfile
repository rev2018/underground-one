
import groovy.json.JsonOutput

def sendMonitoringEvent(eventType, description, status, errorMessage = null, details = [:]) {
    def payload = JsonOutput.toJson([
        event_type: eventType,
        description: description,
        status: status,
        error: errorMessage,
        details: details
    ])

    writeFile file: 'monitoring-event.json', text: payload

    sh(
        script: '''
            if ! curl --fail --silent --show-error --max-time 5 \
                -X POST http://127.0.0.1:5000/api/events \
                -H "Content-Type: application/json" \
                --data-binary @monitoring-event.json; then
                echo "WARNING: Monitoring server unavailable."
            fi
        ''',
        returnStatus: true
    )
}

pipeline {
    agent any

    parameters {
        choice(
            name: 'ACTION',
            choices: ['build', 'deploy'],
            description: 'Pipeline action'
        )

        choice(
            name: 'PORT',
            choices: ['8080', '8082'],
            description: 'Deployment port'
        )

        booleanParam(
            name: 'SIMULATE_FAILURE',
            defaultValue: false,
            description: 'Test automatic rollback'
        )
    }

    environment {
        IMAGE_NAME = 'underground-one'
        CONTAINER_NAME = 'underground-one-container'
        IMAGE_TAG = ''
        PREVIOUS_IMAGE = ''
        DEPLOYMENT_STATUS = 'NOT_STARTED'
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

                    if (!env.IMAGE_TAG) {
                        error('Could not determine Git commit image tag.')
                    }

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
                    def backupResult = sh(
                        script: 'docker inspect --format="{{.Image}}" "$CONTAINER_NAME"',
                        returnStatus: true
                    )

                    if (backupResult == 0) {
                        env.PREVIOUS_IMAGE = sh(
                            script: 'docker inspect --format="{{.Image}}" "$CONTAINER_NAME"',
                            returnStdout: true
                        ).trim()

                        if (!env.PREVIOUS_IMAGE) {
                            error('Previous Docker image ID was empty.')
                        }

                        echo "Previous image saved: ${env.PREVIOUS_IMAGE}"

                        sendMonitoringEvent(
                            'BACKUP',
                            'Previous Docker image saved successfully',
                            'SUCCESS',
                            null,
                            [previous_image: env.PREVIOUS_IMAGE]
                        )

                    } else {
                        env.PREVIOUS_IMAGE = ''
                        echo 'No previous deployment found.'

                        sendMonitoringEvent(
                            'BACKUP',
                            'No previous deployment was available',
                            'WARNING'
                        )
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
                        [
                            build: env.BUILD_NUMBER,
                            image_tag: env.IMAGE_TAG
                        ]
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
                        [
                            build: env.BUILD_NUMBER,
                            image: "${env.IMAGE_NAME}:${env.IMAGE_TAG}"
                        ]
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
                        [
                            build: env.BUILD_NUMBER,
                            port: params.PORT
                        ]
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
                        'New application container started',
                        'SUCCESS',
                        null,
                        [
                            build: env.BUILD_NUMBER,
                            port: params.PORT
                        ]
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
                        error('Intentional failure for rollback testing.')
                    }

                    sh """
                        sleep 5

                        if [ "\$(docker inspect --format='{{.State.Running}}' "\$CONTAINER_NAME")" != "true" ]; then
                            echo "ERROR: Container is not running!"
                            exit 1
                        fi

                        curl --fail http://localhost:${params.PORT}/
                    """

                    env.DEPLOYMENT_STATUS = 'SUCCESS'

                    sendMonitoringEvent(
                        'DEPLOYMENT',
                        "Deployment #${env.BUILD_NUMBER} passed health checks",
                        'SUCCESS',
                        null,
                        [
                            build: env.BUILD_NUMBER,
                            port: params.PORT
                        ]
                    )
                }
            }

            post {
                failure {
                    script {
                        env.DEPLOYMENT_STATUS = 'FAILED'

                        sendMonitoringEvent(
                            'DEPLOYMENT',
                            "Deployment #${env.BUILD_NUMBER} failed",
                            'FAILED',
                            'Health check failed or simulated failure occurred',
                            [
                                build: env.BUILD_NUMBER,
                                port: params.PORT
                            ]
                        )

                        if (env.PREVIOUS_IMAGE?.trim()) {
                            env.ROLLBACK_STATUS = 'ROLLBACK_STARTED'

                            sendMonitoringEvent(
                                'ROLLBACK',
                                "Rollback started for build #${env.BUILD_NUMBER}",
                                'WARNING',
                                null,
                                [
                                    previous_image: env.PREVIOUS_IMAGE,
                                    build: env.BUILD_NUMBER
                                ]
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
                                    'Previous application version restored successfully',
                                    'SUCCESS',
                                    null,
                                    [
                                        build: env.BUILD_NUMBER,
                                        restored_image: env.PREVIOUS_IMAGE,
                                        port: params.PORT
                                    ]
                                )

                                echo "Rollback successful: ${env.PREVIOUS_IMAGE}"

                            } catch (rollbackError) {
                                env.ROLLBACK_STATUS = 'ROLLBACK_FAILED'

                                sendMonitoringEvent(
                                    'ROLLBACK',
                                    'Automatic rollback failed',
                                    'FAILED',
                                    rollbackError.toString(),
                                    [
                                        build: env.BUILD_NUMBER,
                                        attempted_image: env.PREVIOUS_IMAGE,
                                        port: params.PORT
                                    ]
                                )

                                echo "ROLLBACK ERROR: ${rollbackError}"
                            }

                        } else {
                            env.ROLLBACK_STATUS = 'NO_PREVIOUS_VERSION'

                            sendMonitoringEvent(
                                'ROLLBACK',
                                'Rollback unavailable: no previous image',
                                'FAILED',
                                'No previous Docker image was saved',
                                [build: env.BUILD_NUMBER]
                            )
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
                echo 'Removing dangling Docker images...'
                sh 'docker image prune -f'
                echo 'Docker cleanup completed.'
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
                    [
                        build: env.BUILD_NUMBER,
                        action: params.ACTION
                    ]
                )
            }
        }

        failure {
            script {
                sendMonitoringEvent(
                    'PIPELINE',
                    "Jenkins pipeline #${env.BUILD_NUMBER} failed",
                    'FAILED',
                    'Jenkins pipeline execution failed',
                    [
                        build: env.BUILD_NUMBER,
                        action: params.ACTION
                    ]
                )
            }
        }

        always {
            script {
                if (params.ACTION == 'deploy') {
                    sh """
                        echo "--------------------------------" >> deployment.log
                        echo "Timestamp: \$(date -Is)" >> deployment.log
                        echo "Build: ${env.BUILD_NUMBER}" >> deployment.log
                        echo "Commit: ${env.IMAGE_TAG}" >> deployment.log
                        echo "Image: ${env.IMAGE_NAME}:${env.IMAGE_TAG}" >> deployment.log
                        echo "Deployment Status: ${env.DEPLOYMENT_STATUS}" >> deployment.log
                        echo "Rollback Status: ${env.ROLLBACK_STATUS}" >> deployment.log
                        echo "Previous Image: ${env.PREVIOUS_IMAGE}" >> deployment.log
                        echo "Port: ${params.PORT}" >> deployment.log
                    """

                    archiveArtifacts(
                        artifacts: 'deployment.log',
                        allowEmptyArchive: true
                    )

                    echo 'Deployment log saved and archived.'
                }
            }
        }
    }
}
