const fs = require('fs');
const Nano = require('nano');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129';
// add maxSockets to prevent Node.js from crashing under thousands of HTTP requests
const COUCH_URL = `http://admin:password@${VM_IP}:5984`; 
const nano = Nano({
    url: COUCH_URL,
    requestDefaults: { pool: { maxSockets: 1000 } }
});

const DB_NAME = 'sensor_data';

async function runCouchDBWorkloadB() {
    console.log('Loading dataset IDs into memory');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    
    // Extract IDs for querying
    const recordIds = data.map(doc => doc._id);
    const totalOps = 100000;

    const db = nano.use(DB_NAME);

    try {
        console.log(`Connected successfully to CouchDB at ${COUCH_URL}`);
        console.log(`Starting Workload B (95% Read, 5% Update) for ${totalOps} operations`);

        const startTime = performance.now();
        const batchSize = 1000;

        for (let i = 0; i < totalOps; i += batchSize) {
            const promises = [];

            for (let j = 0; j < batchSize; j++) {
                const isUpdate = Math.random() < 0.05;
                const randomId = recordIds[Math.floor(Math.random() * recordIds.length)];

                if (isUpdate) {
                    // CouchDB requires latest `_rev` token
                    promises.push(
                        db.get(randomId).then(doc => {
                            doc.isActive = Math.random() > 0.5;
                            doc.lastModified = new Date().toISOString();
                            return db.insert(doc);
                        }).catch(err => {
                            // Ignore document update conflicts if they happen simultaneously
                        })
                    );
                } else {
                    // Read Operation
                    promises.push(db.get(randomId).catch(() => {}));
                }
            }

            // Wait for the concurrent batch of 1000 HTTP requests to finish
            await Promise.all(promises);

            if ((i + batchSize) % 20000 === 0) {
                console.log(`...completed ${i + batchSize} operations`);
            }
        }

        const endTime = performance.now();

        // Calculate Evaluation Metrics
        const executionTimeMs = endTime - startTime;
        const executionTimeSec = executionTimeMs / 1000;
        const throughput = totalOps / executionTimeSec;
        const averageLatency = executionTimeMs / totalOps;

        console.log('\nCouchDB Read-Heavy Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${throughput.toFixed(2)} Operations Per Second (OPS)`);
        console.log(`Avg Latency:    ${averageLatency.toFixed(2)} ms per operation`);
        console.log('\n');

    } catch (error) {
        console.error('Error during benchmark:', error.message || error);
    }
}

runCouchDBWorkloadB();