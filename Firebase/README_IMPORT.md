# Firestore Import Kit (Option C)

This kit lets you load **sample data** (events, sessions, speakers, announcements) into your Firebase Firestore in seconds.

## Files
- `sample-data.json` – data to import (you can edit or add more)
- `upload.js` – Node script using Firebase Admin SDK
- (Optional) `serviceAccount.json` – your service account key (NOT included)

## Prereqs
- Node 18+
- A Firebase project (Project ID handy)

## Steps
1. **Create a Service Account key** (one time):
   - Firebase Console → **Project settings (gear)** → **Service accounts**
   - Click **Generate new private key** → save the file as `serviceAccount.json` next to `upload.js`

2. **Install dependencies**:
   ```bash
   npm init -y
   npm i firebase-admin minimist
   ```

3. **Run the upload**:
   ```bash
   node upload.js --data sample-data.json --project YOUR_PROJECT_ID --cred serviceAccount.json
   ```
   Add `--dry-run` to preview without writing.

4. **Verify in Console**:
   - Firestore → Data
   - You should see:
     - `events/event1`
       - `sessions/session1`, `sessions/session2`
     - `speakers/speaker1`, `speakers/speaker2`
     - `announcements/ann1`, `announcements/ann2`

## Customizing
- Edit `sample-data.json` or add new blocks. Use keys as **collection paths**:
  - `"events": { "eventId": { ... } }`
  - `"events/eventId/sessions": { "sessionId": { ... } }`
  - `"speakers": { "speakerId": { ... } }`
- Timestamp fields can be plain ISO strings or Firestore-serialized objects:
  ```json
  { "_seconds": 1736472000, "_nanoseconds": 0 }
  ```

## Safety
- Keep `serviceAccount.json` **private**. Do not commit to repos.
- For production, tighten your **Firestore Security Rules**.
