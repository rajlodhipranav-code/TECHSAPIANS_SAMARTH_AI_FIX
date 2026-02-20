const fs = require('fs');
const path = require('path');

class ProjectAnalysisService {
    analyze(repoPath) {
        console.log(`Analyzing project at ${repoPath}`);

        if (fs.existsSync(path.join(repoPath, 'package.json'))) {
            return this.analyzeNodeProject(repoPath);
        } else if (fs.existsSync(path.join(repoPath, 'requirements.txt')) || fs.existsSync(path.join(repoPath, 'setup.py'))) {
            return this.analyzePythonProject(repoPath);
        } else {
            return {
                type: 'unknown',
                testCommand: null
            };
        }
    }

    analyzeNodeProject(repoPath) {
        const packageJsonPath = path.join(repoPath, 'package.json');
        const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        const scripts = packageJson.scripts || {};

        // Detect package manager
        let installCommand = 'npm install';
        if (fs.existsSync(path.join(repoPath, 'yarn.lock'))) {
            installCommand = 'yarn install';
        } else if (fs.existsSync(path.join(repoPath, 'pnpm-lock.yaml'))) {
            installCommand = 'pnpm install';
        }

        // Detect test command priority
        let testCommand = null;
        const testScripts = ['test:ci', 'test', 'test:unit', 'test:e2e'];
        for (const script of testScripts) {
            if (scripts[script]) {
                testCommand = `${installCommand.split(' ')[0]} run ${script}`;
                break;
            }
        }

        return {
            type: 'node',
            testCommand,
            installCommand
        };
    }

    analyzePythonProject(repoPath) {
        return {
            type: 'python',
            testCommand: 'pytest',
            installCommand: 'pip install -r requirements.txt'
        };
    }
}

module.exports = ProjectAnalysisService;
