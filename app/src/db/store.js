const DB_NAME = 'RotaSyncOfflineDB';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'root';

const DEFAULT_STATE = {
  app_meta: {
    onboarded: false,
    model_cached: false,
    model_version: 'qwen2.5-0.5b-rota-q4-v1',
  },
  workplaces: {}, // { [wpId]: { id, location_label, calibration_examples: [], alias_lookup: {} } }
  people: {},     // { [personId]: { person_id, display_name, is_me, aliases: [] } }
  shifts: [],     // [{ shift_id, workplace_id, location, person_id, date, start_time, end_time, crosses_midnight }]
};

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAppState() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
    req.onsuccess = () => resolve(req.result || structuredClone(DEFAULT_STATE));
    req.onerror = () => reject(req.error);
  });
}

export async function saveAppState(state) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).put(state, STATE_KEY);
    req.onsuccess = () => resolve(state);
    req.onerror = () => reject(req.error);
  });
}