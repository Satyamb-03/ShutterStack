/**
 * Application entry point.
 * Loads environment variables, opens the MongoDB connection, then starts the
 * Express HTTP listener. Kept intentionally thin — the actual app wiring
 * lives in src/app.js.
 */
import dotenv from 'dotenv';
dotenv.config();

import app from './src/app.js';
import { connectDB } from './src/config/database.js';

const PORT = process.env.PORT || 5000;

// Connect to MongoDB first; if that fails we exit before binding the port so
// nothing races against a half-initialised app.
const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`ShutterStack API running on http://localhost:${PORT}`);
  });
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
