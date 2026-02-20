const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Ensure workspace directory exists
const WORKSPACE_DIR = path.join(__dirname, 'workspace');
if (!fs.existsSync(WORKSPACE_DIR)) {
    fs.mkdirSync(WORKSPACE_DIR);
}

// Basic health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const Agent = require('./services/Agent');

// In-memory job store
const jobs = {};

// API Routes
app.post('/api/agent/start', async (req, res) => {
    const { repoUrl } = req.body;
    if (!repoUrl) {
        return res.status(400).json({ error: 'Repo URL is required' });
    }

    const jobId = Date.now().toString();
    jobs[jobId] = {
        id: jobId,
        status: 'pending',
        logs: [],
        repoUrl
    };

    console.log(`Starting agent for repo: ${repoUrl} (Job ID: ${jobId})`);

    // Start agent asynchronously
    const agent = new Agent(WORKSPACE_DIR);
    agent.run(repoUrl, jobId, (status, message) => {
        const job = jobs[jobId];
        if (job) {
            job.status = status;
            job.logs.push({ timestamp: new Date(), status, message });
            console.log(`[Job ${jobId}] ${status}: ${message}`);
        }
    });

    res.json({ message: 'Agent started', jobId });
});

app.get('/api/agent/status/:jobId', (req, res) => {
    const { jobId } = req.params;
    const job = jobs[jobId];

    if (!job) {
        return res.status(404).json({ error: 'Job not found' });
    }

    res.json(job);
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
