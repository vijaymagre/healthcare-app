pipeline {

    agent any

    environment {
        AWS_REGION = 'ap-south-1'
        AWS_ACCOUNT_ID = '937934926018'
        ECR_REPOSITORY = 'healthcare-app'
    }

    stages {

        stage('AWS Authentication') {
            steps {
                sh '''
                    aws sts get-caller-identity
                '''
            }
        }

        stage('ECR Login') {
            steps {
                sh '''
                    aws ecr get-login-password \
                    --region $AWS_REGION |
                    docker login \
                    --username AWS \
                    --password-stdin \
                    $AWS_ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com
                '''
            }
        }

    environment {
        AWS_REGION = 'ap-south-1'
        ECR_REPOSITORY = 'healthcare-app'
        AWS_ACCOUNT_ID = 'YOUR_ACCOUNT_ID'
        IMAGE_TAG = "${BUILD_NUMBER}"

        ECR_URL = "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"

        GITOPS_REPO = 'YOUR_GITOPS_REPOSITORY_URL'
    }

    stages {

        stage('Git Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Unit Testing') {
            steps {
                sh 'npm test -- --runInBand'
            }
        }

        stage('SonarQube Scan') {
            steps {
                withSonarQubeEnv('SonarQube') {
                    sh '''
                    sonar-scanner \
                    -Dsonar.projectKey=healthcare-app \
                    -Dsonar.sources=src
                    '''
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

        stage('Push to ECR') {
            steps {
                withCredentials([
                    [$class: 'AmazonWebServicesCredentialsBinding',
                     credentialsId: 'aws-credentials']
                ]) {
                    sh '''
                    aws ecr get-login-password \
                    --region ${AWS_REGION} |
                    docker login \
                    --username AWS \
                    --password-stdin ${ECR_URL}

                    docker tag healthcare-app:${IMAGE_TAG} \
                    ${ECR_URL}/${ECR_REPOSITORY}:${IMAGE_TAG}

                    docker push \
                    ${ECR_URL}/${ECR_REPOSITORY}:${IMAGE_TAG}
                    '''
                }
            }
        }

        stage('Update GitOps Repository') {
            steps {
                withCredentials([
                    gitUsernamePassword(
                        credentialsId: 'gitops-credentials',
                        gitToolName: 'Default'
                    )
                ]) {
                    sh '''
                    git clone ${GITOPS_REPO} gitops

                    cd gitops/helm/healthcare

                    sed -i "s/tag:.*/tag: \\"${IMAGE_TAG}\\"/" values.yaml

                    git config user.email "jenkins@example.com"
                    git config user.name "Jenkins"

                    git add values.yaml

                    git commit -m "Update healthcare image ${IMAGE_TAG}"

                    git push origin HEAD
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'CI Pipeline completed successfully!'
        }

        failure {
            echo 'CI Pipeline failed. Check Jenkins console output.'
        }
    }
}