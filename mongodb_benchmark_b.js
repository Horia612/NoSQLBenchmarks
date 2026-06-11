const fs = require('fs');
const { MongoClient } = require('mongodb');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129'; 
const MONGO_URL = `mongodb://${VM_IP}:27017`;

const DB_NAME = 'pdd_benchmark';
const COLLECTION_NAME = 'sensor_data';

async function runMongoWorkloadB() {
    console.log('Loading dataset IDs into memory...');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    
    const recordIds = data.map(doc => doc._id);
    const totalOps = 100000;

    console.log(`Connecting to MongoDB at ${MONGO_URL}`);
    const client = new MongoClient(MONGO_URL);

    try {
        await client.connect();
        console.log('Connected successfully to MongoDB server!');
        const db = client.db(DB_NAME);
        const collection = db.collection(COLLECTION_NAME);

        console.log(`Starting Workload B (95% Read, 5% Update) for ${totalOps} operations`);
        
        const startTime = performance.now();
        
        // process operations in chunks of 1000
        const batchSize = 1000;
        
        for (let i = 0; i < totalOps; i += batchSize) {
            const promises = [];
            
            for (let j = 0; j < batchSize; j++) {
                // 5% chance to be an update, 95% chance to be a read
                const isUpdate = Math.random() < 0.05; 
                // random document ID from our dataset
                const randomId = recordIds[Math.floor(Math.random() * recordIds.length)];

                if (isUpdate) {
                    // Update Operation: Change the 'isActive' status and timestamp
                    promises.push(collection.updateOne(
                        { _id: randomId },
                        { $set: { isActive: Math.random() > 0.5, lastModified: new Date().toISOString() } }
                    ));
                } else {
                    // Read Operation: Retrieve the document
                    promises.push(collection.findOne({ _id: randomId }));
                }
            }
            
            // Wait for the chunk of 1000 concurrent operations to finish before sending the next batch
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

        console.log('\nMongoDB Read-Heavy Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${throughput.toFixed(2)} Operations Per Second (OPS)`);
        console.log(`Avg Latency:    ${averageLatency.toFixed(2)} ms per operation`);
        console.log('\n');

    } catch (error) {
        console.error('Error during benchmark:', error);
    } finally {
        await client.close();
        console.log('Connection closed.');
    }
}

runMongoWorkloadB();