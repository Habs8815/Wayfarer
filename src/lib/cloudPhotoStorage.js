import { supabase } from './supabaseClient';

/**
 * Photo storage backed by Supabase Storage + the trip_photos table.
 * Files are stored under a per-user folder: {userId}/{tripId}/{filename}
 * so the storage security policy keeps each user's photos private.
 *
 * Interface matches the old IndexedDB photoStorage so components are unchanged,
 * except functions now need the userId (passed from the logged-in session).
 */

const BUCKET = 'trip-photos';

function makeFileName(original) {
  const ext = original.includes('.') ? original.split('.').pop() : 'jpg';
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
}

/** Upload files for a trip. Returns saved photo records with signed preview URLs. */
export async function addPhotosToTrip(userId, tripId, files) {
  const saved = [];

  for (const file of files) {
    const path = `${userId}/${tripId}/${makeFileName(file.name)}`;

    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, { cacheControl: '3600', upsert: false });
    if (upErr) { console.error('Upload failed:', upErr); continue; }

    const { data: row, error: dbErr } = await supabase
      .from('trip_photos')
      .insert({ user_id: userId, trip_id: tripId, storage_path: path, name: file.name })
      .select().single();
    if (dbErr) { console.error('DB insert failed:', dbErr); continue; }

    const dataUrl = await signedUrl(path);
    saved.push({ id: row.id, tripId, dataUrl, name: file.name, storagePath: path });
  }

  return saved;
}

/** Get all photos for a trip, each with a temporary signed URL for display. */
export async function getPhotosForTrip(_userId, tripId) {
  const { data, error } = await supabase
    .from('trip_photos')
    .select('*')
    .eq('trip_id', tripId)
    .order('added_at', { ascending: true });

  if (error || !data) return [];

  const withUrls = await Promise.all(
    data.map(async (row) => ({
      id: row.id,
      tripId: row.trip_id,
      dataUrl: await signedUrl(row.storage_path),
      name: row.name,
      storagePath: row.storage_path,
    }))
  );
  return withUrls;
}

/** Delete a single photo (storage file + db row). */
export async function deletePhoto(photoId, storagePath) {
  if (storagePath) {
    await supabase.storage.from(BUCKET).remove([storagePath]);
  }
  await supabase.from('trip_photos').delete().eq('id', photoId);
}

/** Signed URL valid for 1 hour, for private photo display. */
async function signedUrl(path) {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? '';
}
