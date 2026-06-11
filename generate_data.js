const fs = require('fs');
const crypto = require('crypto');

// volume large enough to test disk I/O
const TOTAL_RECORDS = 100000; 
const FILENAME = 'dataset.json';

console.log(`Starting data generation for ${TOTAL_RECORDS} records`);
const stream = fs.createWriteStream(FILENAME);

// start the JSON array
stream.write('[\n');

for (let i = 0; i < TOTAL_RECORDS; i++) {
    // standardized JSON document structure
    const record = {
        _id: crypto.randomUUID(), // identifier for Read/Update/Delete operations
        username: `user_${i}_${crypto.randomBytes(4).toString('hex')}`,
        age: Math.floor(Math.random() * 60) + 18, // Integer
        isActive: Math.random() > 0.5, // Boolean
        tags: ["sensor_data", "benchmark", "nosql"], // Array
        createdAt: new Date().toISOString() // Timestamp
    };

    const jsonString = JSON.stringify(record);
    
    // comma placement for the JSON array
    if (i === TOTAL_RECORDS - 1) {
        stream.write(`  ${jsonString}\n`);
    } else {
        stream.write(`  ${jsonString},\n`);
    }
}

// close the JSON array
stream.write(']\n');
stream.end();

stream.on('finish', () => {
    console.log(`Successfully generated ${TOTAL_RECORDS} records in ${FILENAME}!`);
});