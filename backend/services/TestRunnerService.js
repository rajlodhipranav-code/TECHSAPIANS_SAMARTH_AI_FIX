const { exec } = require('child_process');

class TestRunnerService {
    async runTests(repoPath, testCommand) {
        return new Promise((resolve) => {
            console.log(`Running tests in ${repoPath}: ${testCommand}`);

            exec(testCommand, { cwd: repoPath }, (error, stdout, stderr) => {
                const logs = stdout + '\n' + stderr;
                const success = !error;

                resolve({
                    success,
                    logs
                });
            });
        });
    }

    async installDependencies(repoPath, installCommand) {
        return new Promise((resolve, reject) => {
            console.log(`Installing dependencies in ${repoPath}: ${installCommand}`);

            exec(installCommand, { cwd: repoPath }, (error, stdout, stderr) => {
                if (error) {
                    console.error(`Installation failed: ${stderr}`);
                    reject(new Error(`Installation failed: ${stderr}`));
                } else {
                    console.log(`Installation successful`);
                    resolve(stdout);
                }
            });
        });
    }
}

module.exports = TestRunnerService;
