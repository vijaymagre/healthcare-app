
pipeline {
    agent any

    environment {
        AWS_REGION      = 'ap-south-1'
        AWS_ACCOUNT_ID  = '937934926018'
        ECR_REPOSITORY  = 'healthcare-app'
        IMAGE_TAG       = "${BUILD_NUMBER}"
        ECR_URL         = "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

        // SonarQube Cloud Configuration
        SONAR_HOST_URL     = 'https://sonarcloud.io'
        SONAR_PROJECT_KEY  = 'healthcare-devops_healthcare-app'
        SONAR_ORGANIZATION = 'healthcare-devops'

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

        stage('Install Dependencies') {
            steps {
                sh '''
                    if [ -f package-lock.json ]; then
                        npm ci
                    else
                        npm install
                    fi
                '''
            }
        }

        stage('Unit Testing') {
            steps {
                sh 'npm test'
            }
        }

       
stage('SonarQube Scan') {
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
                          -Dsonar.projectKey=healthcare-devops_healthcare-app \
                          -Dsonar.organization=healthcare-devops \
                          -Dsonar.projectName=healthcare-app \
                          -Dsonar.sources=src \
                          -Dsonar.tests=tests \
                          -Dsonar.test.inclusions=tests/**/*.test.js \
                          -Dsonar.sourceEncoding=UTF-8 \
                          -Dsonar.host.url=https://sonarcloud.io \
                          -Dsonar.nodejs.executable=/usr/bin/node \
                          -Dsonar.javascript.node.maxspace=512 \
                          -Dsonar.token="$SONAR_TOKEN"
                          
                    '''
                }
            }
        }
    }
}


        stage('Docker Build') {
            steps {
                sh 'docker build -t healthcare-app:${IMAGE_TAG} .'
            }
        }

        stage('ECR Login') {
            steps {
                sh '''
                    aws ecr get-login-password --region "$AWS_REGION" |
                    docker login --username AWS --password-stdin "$ECR_URL"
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

        stage('Update GitOps Repository') {
            when {
                expression { return env.GITOPS_REPO?.trim() }
            }
            steps {
                sshagent(credentials: ['gitops-credentials']) {
                    sh '''
                        rm -rf gitops
                        git clone "$GITOPS_REPO" gitops
                        cd gitops/helm/healthcare

                        if [ ! -f values.yaml ]; then
                            echo "ERROR: values.yaml not found."
                            exit 1
                        fi

                        sed -i "s/^\\([[:space:]]*tag:[[:space:]]*\\).*/\\1\\"${IMAGE_TAG}\\"/" values.yaml

                        git config user.email "jenkins@example.com"
                        git config user.name "Jenkins"
                        git add values.yaml

                        if git diff --cached --quiet; then
                            echo "No GitOps changes to commit."
                        else
                            git commit -m "Update healthcare image ${IMAGE_TAG}"
                            git push
                        fi
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'Healthcare CI/CD pipeline completed successfully.'
        }

        failure {
            echo 'Healthcare CI/CD pipeline failed. Check Console Output.'
        }

        always {
            sh 'docker image prune -f || true'
        }
    }
}
