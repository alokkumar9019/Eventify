/**
 * Firestore Import Script (Option C)
 * - Reads a JSON file with collections and docs
 * - Supports nested paths like "events/event1/sessions"
 * - Converts Firestore Timestamps { _seconds, _nanoseconds } to admin.firestore.Timestamp
 *
 * Usage:
 *   1) Create a service account JSON in Firebase Console:
 *      - Settings (gear) → Service accounts → Generate new private key → save as serviceAccount.json
 *   2) Install deps:  npm i firebase-admin
 *   3) Run:
 *      node upload.js --data sample-data.json --project YOUR_PROJECT_ID --cred serviceAccount.json
 *
 * Notes:
 * - You can also set GOOGLE_APPLICATION_CREDENTIALS env var instead of --cred
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

// --------- CLI args ---------
const args = require('minimist')(process.argv.slice(2));
const DATA_PATH = args.data || 'sample-data.json';
const PROJECT_ID = args.project || process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
const CRED_PATH = args.cred || process.env.GOOGLE_APPLICATION_CREDENTIALS;
const DRY_RUN = !!args['dry-run'];

if (!PROJECT_ID) {
  console.error('Missing --project PROJECT_ID (or set GCLOUD_PROJECT).');
  process.exit(1);
}

if (!CRED_PATH && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.warn('No --cred provided. If running locally, set GOOGLE_APPLICATION_CREDENTIALS env var to your service account JSON.');
}

// --------- Init Admin ---------
const appOptions = { projectId: PROJECT_ID };
if (CRED_PATH) {
  const serviceAccount = require(path.resolve(CRED_PATH));
  appOptions.credential = admin.credential.cert(serviceAccount);
} else {
  appOptions.credential = admin.credential.applicationDefault();
}

admin.initializeApp(appOptions);
const db = admin.firestore();
const { Timestamp } = admin.firestore;

// --------- Helpers ---------
function reviveTimestamps(obj) {
  if (Array.isArray(obj)) return obj.map(reviveTimestamps);
  if (obj && typeof obj === 'object') {
    if (Object.keys(obj).length === 2 && '_seconds' in obj && '_nanoseconds' in obj) {
      return new Timestamp(obj._seconds, obj._nanoseconds);
    }
    const out = {};
    for (const [k, v] of Object.entries(obj)) out[k] = reviveTimestamps(v);
    return out;
  }
  return obj;
}

async function writeCollection(collPath, docs) {
  const entries = Object.entries(docs || {});
  for (const [docId, data] of entries) {
    const refPath = `${collPath}/${docId}`;
    const ref = db.doc(refPath);
    const payload = reviveTimestamps(data);
    if (DRY_RUN) {
      console.log('[DRY RUN] would write:', refPath, JSON.stringify(payload).slice(0,200)+'...');
    } else {
      await ref.set(payload, { merge: true });
      console.log('Wrote:', refPath);
    }
  }
}

(async () => {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      console.error('Data file not found:', DATA_PATH);
      process.exit(1);
    }
    const json = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
    // top-level keys are collection paths (e.g., "events", "events/event1/sessions")
    for (const [collPath, docs] of Object.entries(json)) {
      console.log('Processing collection path:', collPath);
      await writeCollection(collPath, docs);
    }
    console.log('Done.');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
