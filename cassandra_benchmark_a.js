const fs = require('fs');
const cassandra = require('cassandra-driver');
const { performance } = require('perf_hooks');

const VM_IP = '192.168.152.129';

// Connect to the Cassandra cluster
const client = new cassandra.Client({
    contactPoints: [VM_IP],
    localDataCenter: 'datacenter1',
    keyspace: 'system'
});

async function runCassandraBenchmark() {
    console.log('Loading dataset into memory');
    const rawData = fs.readFileSync('dataset.json');
    const data = JSON.parse(rawData);
    const totalRecords = data.length;

    try {
        await client.connect();
        console.log(`Connected successfully to Cassandra at ${VM_IP}`);

        // Create Keyspace (Database) and Table
        console.log('Setting up schema');
        await client.execute(`
            CREATE KEYSPACE IF NOT EXISTS pdd_benchmark 
            WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1}
        `);
        
        await client.execute('USE pdd_benchmark');
        
        await client.execute(`
            CREATE TABLE IF NOT EXISTS sensor_data (
                id text PRIMARY KEY,
                username text,
                age int,
                is_active boolean,
                tags list<text>,
                created_at text
            )
        `);

        // Clear the table for a clean test
        await client.execute('TRUNCATE sensor_data');

        console.log(`Starting Workload A (Write-Heavy) for ${totalRecords} records...`);
        
        const query = 'INSERT INTO sensor_data (id, username, age, is_active, tags, created_at) VALUES (?, ?, ?, ?, ?, ?)';
        
        const startTime = performance.now();

        // Insert Data
        const chunkSize = 1000; 
        for (let i = 0; i < totalRecords; i += chunkSize) {
            const chunk = data.slice(i, i + chunkSize);
            const promises = chunk.map(record => {
                const params = [record._id, record.username, record.age, record.isActive, record.tags, record.createdAt];
                return client.execute(query, params, { prepare: true });
            });
            await Promise.all(promises);
        }

        const endTime = performance.now();

        // Calculate Metrics
        const executionTimeMs = endTime - startTime;
        const executionTimeSec = executionTimeMs / 1000;
        const throughput = totalRecords / executionTimeSec;
        const averageLatency = executionTimeMs / totalRecords;

        console.log('\nCassandra Write Performance Results');
        console.log(`Execution Time: ${executionTimeSec.toFixed(2)} seconds`);
        console.log(`Throughput:     ${throughput.toFixed(2)} Operations Per Second (OPS)`);
        console.log(`Avg Latency:    ${averageLatency.toFixed(2)} ms per record`);
        console.log('\n');

    } catch (error) {
        console.error('Error during benchmark:', error);
    } finally {
        await client.shutdown();
        console.log('Connection closed.');
    }
}

runCassandraBenchmark();