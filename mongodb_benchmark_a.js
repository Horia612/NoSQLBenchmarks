const fs = require('fs');
const { MongoClient } = require('mongodb');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129'; 
const MONGO_URL = `mongodb://${VM_IP}:27017`;

const DB_NAME = 'pdd_benchmark';
const COLLECTION_NAME = 'sensor_data';

async function runMongoBenchmark() {
    console.log('Loading dataset into memory');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    const totalRecords = data.length;

    console.log(`Connecting to MongoDB at ${MONGO_URL}`);
    // Connect to the remote database
    const client = new MongoClient(MONGO_URL);

    try {
        await client.connect();
        console.log('Connected to MongoDB server!');
        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        // Clear any previous test data so we have a clean slate
        await collection.deleteMany({});

        console.log(`Starting Workload A (Write-Heavy) for ${totalRecords} records`);
        
        // Start the timer
        const startTime = performance.now();
        
        // Execute the Create (Write) operation
        await collection.insertMany(data);
        
        // Stop the timer
        const endTime = performance.now();
        
        // Calculate Evaluation Metrics
        const executionTimeMs = endTime - startTime; 
        const executionTimeSec = executionTimeMs / 1000;
        const throughput = totalRecords / executionTimeSec;
        const averageLatency = executionTimeMs / totalRecords;

        console.log('\nMongoDB Write Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${throughput.toFixed(2)} Operations Per Second (OPS)`);
        console.log(`Avg Latency:    ${averageLatency.toFixed(2)} ms per record`);
        console.log('\n');

    } catch (error) {
        console.error('Error during benchmark:', error);
    } finally {
        await client.close();
        console.log('Connection closed.');
    }
}

runMongoBenchmark();