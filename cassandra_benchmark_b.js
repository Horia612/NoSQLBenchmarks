const fs = require('fs');
const cassandra = require('cassandra-driver');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129';

const client = new cassandra.Client({
    contactPoints: [VM_IP],
    localDataCenter: 'datacenter1',
    keyspace: 'pdd_benchmark' 
});

async function runCassandraWorkloadB() {
    console.log('Loading dataset IDs into memory');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    
    // IDs for querying
    const recordIds = data.map(doc => doc._id);
    const totalOps = 100000;

    try {
        await client.connect();
        console.log(`Connected successfully to Cassandra at ${VM_IP}`);

        console.log(`Starting Workload B (95% Read, 5% Update) for ${totalOps} operations`);

        // CQL queries
        const readQuery = 'SELECT * FROM sensor_data WHERE id = ?';
        const updateQuery = 'UPDATE sensor_data SET is_active = ?, created_at = ? WHERE id = ?';

        const startTime = performance.now();
        const batchSize = 1000;

        for (let i = 0; i < totalOps; i += batchSize) {
            const promises = [];

            for (let j = 0; j < batchSize; j++) {
                const isUpdate = Math.random() < 0.05;
                const randomId = recordIds[Math.floor(Math.random() * recordIds.length)];

                if (isUpdate) {
                    promises.push(client.execute(updateQuery, [Math.random() > 0.5, new Date().toISOString(), randomId], { prepare: true }));
                } else {
                    promises.push(client.execute(readQuery, [randomId], { prepare: true }));
                }
            }

            // Wait for the concurrent batch to finish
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

        console.log('\nCassandra Read-Heavy Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${throughput.toFixed(2)} Operations Per Second (OPS)`);
        console.log(`Avg Latency:    ${averageLatency.toFixed(2)} ms per operation`);
        console.log('\n');

    } catch (error) {
        console.error('Error during benchmark:', error);
    } finally {
        await client.shutdown();
        console.log('Connection closed.');
    }
}

runCassandraWorkloadB();