const GitService = require('./GitService');
const ProjectAnalysisService = require('./ProjectAnalysisService');
const TestRunnerService = require('./TestRunnerService');
const LLMService = require('./LLMService');
const fs = require('fs');
const path = require('path');

class Agent {
    constructor(workspaceDir) {
        this.gitService = new GitService(workspaceDir);
        this.projectAnalysis = new ProjectAnalysisService();
        this.testRunner = new TestRunnerService();
        this.llmService = new LLMService();
    }

    async run(repoUrl, jobId, updateStatusCallback) {
        const repoName = repoUrl.split('/').pop().replace('.git', '');

        try {
            updateStatusCallback('cloning', 'Cloning repository...');
            const repoPath = path.join(this.gitService.workspaceDir, `${repoName}-${jobId}`);
            await this.gitService.clone(repoUrl, repoPath);

            updateStatusCallback('analyzing', 'Analyzing project structure...');
            const projectInfo = this.projectAnalysis.analyze(repoPath);

            if (projectInfo.type === 'unknown') {
                throw new Error('Unknown project type');
            }

            if (projectInfo.installCommand) {
                updateStatusCallback('installing', 'Installing dependencies...');
                await this.testRunner.installDependencies(repoPath, projectInfo.installCommand);
            }

            // Create a fix branch
            const branchName = `ai-fix-${jobId}`;
            await this.gitService.createBranch(repoPath, branchName);

            // Run tests
            updateStatusCallback('testing', 'Running initial tests...');
            let testResult = await this.testRunner.runTests(repoPath, projectInfo.testCommand);

            let attempts = 0;
            const maxAttempts = 3;

            while (!testResult.success && attempts < maxAttempts) {
                attempts++;
                updateStatusCallback('fixing', `Attempt ${attempts}: Tests failed. Analyzing logs...`);

                // Identify failing file (simplified: just look for main test file or source file)
                // For demo, we assume we fix the file mentioned in logs or a known file.
                // REAL WORLD: Parse logs to find line numbers and files.

                // Heuristic: specific file for demo
                // We'll search for 'test' files.
                const testFile = this.findTestFile(repoPath, projectInfo.type);
                if (!testFile) {
                    throw new Error('Could not verify test file to fix');
                }

                const fileContent = fs.readFileSync(testFile, 'utf8');

                updateStatusCallback('generating', `Generating fix for ${path.basename(testFile)}...`);
                const fixedContent = await this.llmService.analyzeAndFix(
                    testFile,
                    fileContent,
                    testResult.logs,
                    projectInfo.type
                );

                if (fixedContent === fileContent) {
                    updateStatusCallback('failed', 'LLM could not generate a new fix.');
                    break;
                }

                fs.writeFileSync(testFile, fixedContent);

                updateStatusCallback('testing', `Re-running tests after Attempt ${attempts}...`);
                testResult = await this.testRunner.runTests(repoPath, projectInfo.testCommand);
            }

            if (testResult.success) {
                updateStatusCallback('committing', 'Tests passed! Committing changes...');
                await this.gitService.commitChanges(repoPath, `[AI-AGENT] Fixed failing tests`);

                try {
                    updateStatusCallback('pushing', 'Pushing changes...');
                    await this.gitService.pushChanges(repoPath, branchName);
                } catch (pushError) {
                    console.warn('Push failed:', pushError.message);
                    updateStatusCallback('warning', 'Changes committed but push failed (Auth/Network).');
                }

                updateStatusCallback('success', 'Process completed successfully!');
            } else {
                updateStatusCallback('failed', 'Could not fix tests after max attempts.');
            }

        } catch (error) {
            console.error(error);
            updateStatusCallback('error', `Error: ${error.message}`);
        }
    }

    findTestFile(repoPath, type) {
        // Primitive search for a "test" file to fix.
        // In a real agent, this would be determined by log parsing.
        // We'll list files and grab the first one that looks like a test or the main file.

        const files = this.getAllFiles(repoPath);
        if (type === 'node') {
            return files.find(f => f.endsWith('.test.js') || f.endsWith('.spec.js') || f.endsWith('test.js'));
        } else if (type === 'python') {
            return files.find(f => f.startsWith('test_') && f.endsWith('.py'));
        }
        return files[0];
    }

    getAllFiles(dirPath, arrayOfFiles) {
        const files = fs.readdirSync(dirPath);

        arrayOfFiles = arrayOfFiles || [];

        files.forEach((file) => {
            if (fs.statSync(dirPath + "/" + file).isDirectory()) {
                if (file !== 'node_modules' && file !== '.git' && file !== '__pycache__') {
                    arrayOfFiles = this.getAllFiles(dirPath + "/" + file, arrayOfFiles);
                }
            } else {
                arrayOfFiles.push(path.join(dirPath, "/", file));
            }
        });

        return arrayOfFiles;
    }
}

module.exports = Agent;
