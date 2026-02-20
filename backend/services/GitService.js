const simpleGit = require('simple-git');
const path = require('path');
const fs = require('fs');

class GitService {
    constructor(workspaceDir) {
        this.workspaceDir = workspaceDir;
    }

    async clone(repoUrl, targetPath) {
        if (fs.existsSync(targetPath)) {
            console.log(`Directory ${targetPath} already exists. Cleaning up...`);
            fs.rmSync(targetPath, { recursive: true, force: true });
        }

        console.log(`Cloning ${repoUrl} to ${targetPath}`);
        await simpleGit().clone(repoUrl, targetPath);
        return targetPath;
    }

    async createBranch(repoPath, branchName) {
        const git = simpleGit(repoPath);
        console.log(`Creating branch ${branchName} in ${repoPath}`);
        await git.checkoutLocalBranch(branchName);
    }

    async commitChanges(repoPath, message) {
        const git = simpleGit(repoPath);
        console.log(`Committing changes in ${repoPath}`);
        await git.add('.');
        await git.commit(message);
    }

    async pushChanges(repoPath, branchName) {
        const git = simpleGit(repoPath);
        console.log(`Pushing changes to ${branchName}`);
        // Note: This requires credentials to be set up in the environment or SSH keys
        try {
            await git.push('origin', branchName);
        } catch (error) {
            console.error('Failed to push changes:', error);
            throw error;
        }
    }
}

module.exports = GitService;
