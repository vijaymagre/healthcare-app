pipeline {
    agent any

    stages {
        stage('Git Checkout') {
            steps {
                echo 'Healthcare project checkout successful'
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Unit Testing') {
            steps {
                sh 'npm test'
            }
        }

        stage('Build Complete') {
            steps {
                echo 'Healthcare CI Pipeline completed successfully!'
            }
        }
    }

    post {
        success {
            echo 'Pipeline executed successfully'
        }
        failure {
            echo 'Pipeline failed. Check console output'
        }
    }
}
