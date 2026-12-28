
pipeline {
    agent any

    environment {
        AWS_REGION      = 'ap-south-1'
        AWS_ACCOUNT_ID  = '937934926018'
        ECR_REPOSITORY  = 'healthcare-app'
        IMAGE_TAG       = "${BUILD_NUMBER}"
        ECR_URL         = "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

        SONAR_PROJECT_KEY  = 'healthcare-devops_healthcare-app'
        SONAR_ORGANIZATION = 'healthcare-devops'
        SONAR_HOST_URL     = 'https://sonarcloud.io'

        GITOPS_REPO = ''
    }

    stages {

        stage('Git Checkout') {
            steps {
                checkout scm
            }
        }

        stage('AWS Authentication') {
            steps {
                sh 'aws sts get-caller-identity'
            }
        }

        stage('Backend Install') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Backend Unit Testing') {
            steps {
                sh 'npm test -- --ci'
            }
        }

        stage('Frontend Install and Build') {
            steps {
                dir('frontend') {
                    sh '''
                        npm ci
                        npm run build
                        npm run lint
                    '''
                }
            }
        }

        stage('SonarCloud Scan') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withCredentials([
                        string(
                            credentialsId: 'sonar-token',
                            variable: 'SONAR_TOKEN'
                        )
                    ]) {
                        withEnv(["SCANNER_HOME=${scannerHome}"]) {
                            sh '''
                                set +x

                                "$SCANNER_HOME/bin/sonar-scanner" \
                                  -Dsonar.projectKey="$SONAR_PROJECT_KEY" \
                                  -Dsonar.organization="$SONAR_ORGANIZATION" \
                                  -Dsonar.projectName=healthcare-app \
                                  -Dsonar.sources=src,frontend/src \
                                  -Dsonar.tests=tests \
                                  -Dsonar.test.inclusions=tests/**/*.test.js \
                                  -Dsonar.sourceEncoding=UTF-8 \
                                  -Dsonar.host.url="$SONAR_HOST_URL" \
                                  -Dsonar.token="$SONAR_TOKEN"
                            '''
                        }
                    }
                }
            }
        }

        stage('Docker Build') {
            steps {
                sh '''
                    docker build \
                      -t healthcare-app:${IMAGE_TAG} .
                '''
            }
        }

        stage('ECR Login') {
            steps {
                sh '''
                    aws ecr get-login-password \
                      --region "$AWS_REGION" |
                    docker login \
                      --username AWS \
                      --password-stdin "$ECR_URL"
                '''
            }
        }

        stage('Docker Tag') {
            steps {
                sh '''
                    docker tag healthcare-app:${IMAGE_TAG} \
                      ${ECR_URL}/${ECR_REPOSITORY}:${IMAGE_TAG}
                '''
            }
        }

        stage('Push to ECR') {
            steps {
                sh '''
                    docker push \
                      ${ECR_URL}/${ECR_REPOSITORY}:${IMAGE_TAG}
                '''
            }
        }
    }

    post {
        success {
            echo 'Healthcare CI/CD Pipeline SUCCESS!'
        }

        failure {
            echo 'Healthcare CI/CD Pipeline FAILED. Check Console Output.'
        }

        always {
            sh 'docker image prune -f || true'
        }
    }
}

