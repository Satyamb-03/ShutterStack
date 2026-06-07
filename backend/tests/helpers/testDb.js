/**
 * In-memory MongoDB lifecycle helpers for integration tests.
 *
 * Why an in-memory server (instead of pointing tests at the real Mongo):
 *   - Tests get a guaranteed-empty DB on every run.
 *   - No risk of trampling on dev data.
 *   - Cleanup is instant (just kill the process), no DROP DATABASE plumbing.
 *
 * Each test file calls connectTestDB() in beforeAll, disconnectTestDB() in
 * afterAll, and clearTestDB() between tests to isolate state.
 */
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer = null;

// Idempotent — only spins up once per test file.
export const connectTestDB = async () => {
  if (mongoServer) return;
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
};

// Tears down the Mongoose connection and the in-memory mongod.
export const disconnectTestDB = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
};

// Wipe every collection between tests so each test starts from a clean slate
// without paying the cost of restarting mongod.
export const clearTestDB = async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
};
