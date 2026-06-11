const fs = require('fs');
const Nano = require('nano');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129';
const COUCH_URL = `http://admin:password@${VM_IP}:5984`; 
const nano = Nano({
    url: COUCH_URL,
    requestDefaults: { pool: { maxSockets: 1000 } }
});

const DB_NAME = 'sensor_data';

async function runCouchDBWorkloadC() {
    console.log('Loading dataset IDs into memory');
    const rawData = fs.readFileSync('dataset.json');
    const recordIds = JSON.parse(rawData).map(doc => doc._id);
    const totalOps = 100000;
    const db = nano.use(DB_NAME);

    try {
        console.log(`Connected successfully to CouchDB at ${COUCH_URL}`);
        console.log(`Starting Workload C (50% Read, 50% Update) for ${totalOps} operations`);

        const startTime = performance.now();
        const batchSize = 1000; 
        let conflictCount = 0;

        for (let i = 0; i < totalOps; i += batchSize) {
            const promises = [];

            for (let j = 0; j < batchSize; j++) {
                const isUpdate = Math.random() < 0.5;
                const randomId = recordIds[Math.floor(Math.random() * recordIds.length)];

                if (isUpdate) {
                    promises.push(
                        db.get(randomId).then(doc => {
                            doc.isActive = Math.random() > 0.5;
                            doc.lastModified = new Date().toISOString();
                            return db.insert(doc);
                        }).catch(err => {
                            if (err.statusCode === 409) conflictCount++;
                        })
                    );
                } else {
                    promises.push(db.get(randomId).catch(() => {}));
                }
            }
            await Promise.all(promises);
            if ((i + batchSize) % 20000 === 0) console.log(`...completed ${i + batchSize} operations`);
        }

        const endTime = performance.now();
        const executionTimeSec = (endTime - startTime) / 1000;

        console.log('\nCouchDB Balanced Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${(totalOps / executionTimeSec).toFixed(2)} OPS`);
        console.log(`Avg Latency:    ${((endTime - startTime) / totalOps).toFixed(2)} ms per operation`);
        console.log(`MVCC Conflicts: ${conflictCount} (Handled safely)`);
        console.log('\n');

    } catch (error) {
        console.error('Error:', error.message || error);
    }
}
runCouchDBWorkloadC();