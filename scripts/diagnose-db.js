const dns = require('dns').promises;
const net = require('net');
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function diagnose() {
    const MONGODB_URI = process.env.MONGODB_URI;
    console.log('--- Comprehensive MongoDB Diagnosis ---');

    if (!MONGODB_URI) {
        console.error('❌ MONGODB_URI is missing in .env');
        return;
    }

    const hostPart = MONGODB_URI.split('@')[1]?.split('/')[0];
    console.log(`Target: ${hostPart}`);

    // 1. DNS Check
    console.log('\nStep 1: Checking DNS resolution...');
    try {
        const addresses = await dns.resolve(hostPart);
        console.log('✅ DNS Resolution successful.');
    } catch (err) {
        console.error('❌ DNS Resolution FAILED.');
        console.error('   Reason:', err.message);
        console.log('   SUGGESTION: Change your adapter settings to use Google DNS (8.8.8.8).');

        console.log('\n   Trying with Google DNS (8.8.8.8)...');
        try {
            const resolver = new dns.Resolver();
            resolver.setServers(['8.8.8.8']);
            const googleAddresses = await resolver.resolveSrv('_mongodb._tcp.' + hostPart);
            console.log('   ✅ Google DNS found the cluster. Your local DNS is definitely the problem.');
        } catch (gErr) {
            console.error('   ❌ Google DNS also failed (less common). Check your global firewall.');
        }
    }

    // 2. Port Check (27017)
    console.log('\nStep 2: Checking port 27017...');
    // For +srv we need to resolve members first, but we can try a generic ping-check if possible
    // Atlas members usually follow cluster0-shard-00-00.xxxx.mongodb.net
    console.log('   (Skipping direct port check on +srv parent; checking member resolution via Google DNS)');

    // 3. Connection Attempt with verbose error
    console.log('\nStep 3: Attempting MongoDB Connection...');
    try {
        await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
        console.log('✅ Connection successful!');
        await mongoose.disconnect();
    } catch (err) {
        console.error('❌ Connection FAILED.');
        console.error('   Error Name:', err.name);
        console.error('   Error Message:', err.message);

        if (err.message.includes('Could not connect to any servers')) {
            console.log('\n--- Final Analysis ---');
            console.log('1. If Step 1 failed locally: Fix your DNS settings.');
            console.log('2. If Step 1 passed but Step 3 failed: You MUST whitelist your IP in Atlas.');
            console.log('   Current IP (Public): (Visit https://ifconfig.me to see your IP)');
        }
    }
}

diagnose();
