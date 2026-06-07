/**
 * Tiny IndexedDB wrapper for offline cache of packages + bookings.
 *
 * Used in two places:
 *   - HomePage caches the package list on a successful fetch so the next
 *     visit shows something even if the network is dead.
 *   - MyBookings does the same for the user's bookings.
 *
 * Read-then-write pattern: components try the network first, fall back to
 * the cache on failure, and refresh the cache on success.
 */
const DB_NAME = 'ShutterStack';
const DB_VERSION = 1;
const STORES = ['bookings', 'packages'];

let dbPromise = null;

// open() is idempotent — caches the Promise so concurrent callers share one connection.
const open = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    // Runs once on first open per browser. Creates object stores keyed by Mongo _id.
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      STORES.forEach((name) => {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: '_id' });
        }
      });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
};

const tx = async (store, mode) => {
  const db = await open();
  return db.transaction(store, mode).objectStore(store);
};

// Upsert a batch — used on successful API fetches.
export const cacheAll = async (storeName, items) => {
  try {
    const store = await tx(storeName, 'readwrite');
    items.forEach((item) => {
      if (item._id) store.put(item);
    });
  } catch (e) {
    console.warn(`[idb] cacheAll(${storeName}) failed:`, e.message);
  }
};

// Return everything in a store — used as the offline fallback.
export const getCached = async (storeName) => {
  try {
    const store = await tx(storeName, 'readonly');
    return await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    console.warn(`[idb] getCached(${storeName}) failed:`, e.message);
    return [];
  }
};

export const clearStore = async (storeName) => {
  try {
    const store = await tx(storeName, 'readwrite');
    store.clear();
  } catch (e) {
    console.warn(`[idb] clearStore(${storeName}) failed:`, e.message);
  }
};
