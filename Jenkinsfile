pipeline {
    agent any
    stages {
        stage('Instalar dependencias') {
            steps {
                bat 'npm install'
            }
        }
        stage('Instalar Chromium') {
            steps {
                bat 'npx playwright install chromium'
            }
        }
        stage('Pruebas') {
            steps {
                bat 'npm test'
            }
        }
    }
    post {
        always {
            archiveArtifacts artifacts: 'playwright-report/**', allowEmptyArchive: true
        }
    }
}