const fs = require('fs');
const Nano = require('nano');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129';
const COUCH_URL = `http://admin:password@${VM_IP}:5984`; 
const nano = Nano(COUCH_URL);

const DB_NAME = 'sensor_data';

async function runCouchDBBenchmark() {
    console.log('Loading dataset into memory');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    const totalRecords = data.length;

    try {
        console.log(`Connecting to CouchDB at ${COUCH_URL}...`);
        
        // Setup the Database
        const dbList = await nano.db.list();
        if (dbList.includes(DB_NAME)) {
            await nano.db.destroy(DB_NAME); // Clear old data for a clean test
        }
        await nano.db.create(DB_NAME);
        const db = nano.use(DB_NAME);
        console.log('Connected successfully and database initialized!');

        console.log(`Starting Workload A (Write-Heavy) for ${totalRecords} records`);
        
        const startTime = performance.now();

        // Insert Data
        const chunkSize = 5000; 
        for (let i = 0; i < totalRecords; i += chunkSize) {
            const chunk = data.slice(i, i + chunkSize);
            await db.bulk({ docs: chunk });
        }

        const endTime = performance.now();

        // Calculate Metrics
        const executionTimeMs = endTime - startTime;
        const executionTimeSec = executionTimeMs / 1000;
        const throughput = totalRecords / executionTimeSec;
        const averageLatency = executionTimeMs / totalRecords;

        console.log('\nCouchDB Write Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${throughput.toFixed(2)} Operations Per Second (OPS)`);
        console.log(`Avg Latency:    ${averageLatency.toFixed(2)} ms per record`);
        console.log('\n');

    } catch (error) {
        console.error('Error during benchmark:', error.message || error);
    }
}

runCouchDBBenchmark();