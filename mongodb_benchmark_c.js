const fs = require('fs');
const { MongoClient } = require('mongodb');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129'; 
const MONGO_URL = `mongodb://${VM_IP}:27017`;

const DB_NAME = 'pdd_benchmark';
const COLLECTION_NAME = 'sensor_data';

async function runMongoWorkloadC() {
    console.log('Loading dataset IDs into memory');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    const recordIds = data.map(doc => doc._id);
    const totalOps = 100000;

    console.log(`Connecting to MongoDB at ${MONGO_URL}`);
    const client = new MongoClient(MONGO_URL);

    try {
        await client.connect();
        console.log('Connected successfully to MongoDB server!');
        const collection = client.db(DB_NAME).collection(COLLECTION_NAME);

        console.log(`Starting Workload C (50% Read, 50% Update) for ${totalOps} operations`);
        const startTime = performance.now();
        const batchSize = 1000;
        
        for (let i = 0; i < totalOps; i += batchSize) {
            const promises = [];
            
            for (let j = 0; j < batchSize; j++) {
                // 50/50 chance for Read vs Update
                const isUpdate = Math.random() < 0.5; 
                const randomId = recordIds[Math.floor(Math.random() * recordIds.length)];

                if (isUpdate) {
                    promises.push(collection.updateOne(
                        { _id: randomId },
                        { $set: { isActive: Math.random() > 0.5, lastModified: new Date().toISOString() } }
                    ));
                } else {
                    promises.push(collection.findOne({ _id: randomId }));
                }
            }
            await Promise.all(promises);
            if ((i + batchSize) % 20000 === 0) console.log(`...completed ${i + batchSize} operations`);
        }
        
        const endTime = performance.now();
        
        const executionTimeSec = (endTime - startTime) / 1000;
        console.log('\nMongoDB Balanced Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${(totalOps / executionTimeSec).toFixed(2)} OPS`);
        console.log(`Avg Latency:    ${((endTime - startTime) / totalOps).toFixed(2)} ms per operation`);
        console.log('\n');

    } catch (error) {
        console.error('Error:', error);
    } finally {
        await client.close();
        console.log('Connection closed.');
    }
}
runMongoWorkloadC();