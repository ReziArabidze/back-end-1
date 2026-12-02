const mongoose = require('mongoose');

/**
 * Connects to MongoDB (cluster1 -> portfolio database) using MONGODB_URI.
 * @returns {Promise<void>}
 */
async function connectDB() {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
        console.error('MONGODB_URI is not set in .env');
        process.exit(1);
    }

    const dbName = process.env.MONGODB_DB?.trim() || 'portfolio';

    try {
        const conn = await mongoose.connect(uri, { dbName });
        console.log(`MongoDB connected: ${conn.connection.host} (database: ${conn.connection.name})`);
    } catch (error) {
        console.error('MongoDB connection error:', error.message);
        process.exit(1);
    }
}

module.exports = connectDB;
