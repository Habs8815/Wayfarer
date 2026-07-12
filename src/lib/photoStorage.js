/**
 * Photo storage using IndexedDB.
 * Photos are stored as base64 data URLs keyed by tripId.
 * This avoids localStorage's 5MB limit and works offline.
 *
 * When connecting to a real backend later, replace the functions below
 * with API calls — the interface stays identical.
 */

const DB_NAME = 'wayfarer-photos';
const DB_VERSION = 1;
const STORE = 'photos';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE)) {
        // Each record: { id, tripId, dataUrl, name, addedAt }
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('tripId', 'tripId', { unique: false });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

function makePhotoId() {
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Add one or more photos to a trip. Returns array of saved photo objects. */
export async function addPhotosToTrip(tripId, files) {
  const db = await openDB();
  const saved = [];

  for (const file of files) {
    const dataUrl = await fileToDataUrl(file);
    const photo = {
      id: makePhotoId(),
      tripId,
      dataUrl,
      name: file.name,
      addedAt: new Date().toISOString(),
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).add(photo);
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
    saved.push(photo);
  }

  return saved;
}

/** Get all photos for a trip, sorted oldest first. */
export async function getPhotosForTrip(tripId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const index = tx.objectStore(STORE).index('tripId');
    const req = index.getAll(tripId);
    req.onsuccess = () =>
      resolve((req.result || []).sort((a, b) => a.addedAt.localeCompare(b.addedAt)));
    req.onerror = (e) => reject(e.target.error);
  });
}

/** Delete a single photo by id. */
export async function deletePhoto(photoId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(photoId);
    tx.oncomplete = resolve;
    tx.onerror = (e) => reject(e.target.error);
  });
}

/** Delete all photos for a trip (called when a trip is removed). */
export async function deletePhotosForTrip(tripId) {
  const db = await openDB();
  const photos = await getPhotosForTrip(tripId);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    photos.forEach((p) => store.delete(p.id));
    tx.oncomplete = resolve;
    tx.onerror = (e) => reject(e.target.error);
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
