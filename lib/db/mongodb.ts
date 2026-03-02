import mongoose from 'mongoose';

/**
 * MongoDB connection helper with singleton pattern
 * Reuses existing connection if available
 */

type MongooseGlobal = typeof mongoose;

declare global {
  var mongoose: {
    conn: MongooseGlobal | null;
    promise: Promise<MongooseGlobal> | null;
  } | undefined;
}

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

async function connectDB() {
  const MONGODB_URI = process.env.MONGODB_URI;

  if (!MONGODB_URI) {
    // Debug: Log available env vars (without sensitive data)
    console.error('MONGODB_URI not found. Available env vars:', Object.keys(process.env).filter(k => k.includes('MONGO') || k.includes('REDDIT')));
    throw new Error('Please define the MONGODB_URI environment variable inside .env');
  }

  // Ensure global cache is set (defensive programming)
  if (!global.mongoose) {
    global.mongoose = { conn: null, promise: null };
  }

  // Use local constant for type safety
  const cached = global.mongoose;

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 5000, // 5 seconds timeout (Fail fast)
      maxPoolSize: 10,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongooseInstance) => {
      console.log('✅ MongoDB Connected Successfully');
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e: any) {
    cached.promise = null;
    console.error('❌ MongoDB Connection Error:', {
      name: e.name,
      message: e.message,
      code: e.code
    });
    if (e.message.includes('Could not connect to any servers')) {
      console.error('👉 FIX: Please ensure your IP is whitelisted in MongoDB Atlas (Network Access tab).');
      console.error('👉 FIX: Check your DNS settings (Try Google DNS 8.8.8.8).');
    }
    throw e;
  }

  return cached.conn;
}

// Add event listeners for visibility
if (process.env.NODE_ENV !== 'production') {
  mongoose.connection.on('connected', () => console.log('🟢 MongoDB: connected'));
  mongoose.connection.on('open', () => console.log('🟢 MongoDB: open'));
  mongoose.connection.on('disconnected', () => console.log('🔴 MongoDB: disconnected'));
  mongoose.connection.on('reconnected', () => console.log('🟡 MongoDB: reconnected'));
  mongoose.connection.on('disconnecting', () => console.log('🔴 MongoDB: disconnecting'));
  mongoose.connection.on('close', () => console.log('🔴 MongoDB: close'));
}

export default connectDB;
