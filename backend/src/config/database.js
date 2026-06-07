/**
 * MongoDB connection helper.
 * Wraps mongoose.connect so callers get a single import and consistent error
 * handling. We exit the process on failure because the app has nothing useful
 * to do without a database.
 */
import mongoose from 'mongoose';

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI not set');
    process.exit(1);
  }
  try {
    await mongoose.connect(uri);
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  }
};

// Used by integration tests to tear down the connection cleanly.
export const disconnectDB = async () => {
  await mongoose.disconnect();
};
