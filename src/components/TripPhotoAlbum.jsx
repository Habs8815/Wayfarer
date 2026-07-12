import { useCallback, useEffect, useRef, useState } from 'react';
import { addPhotosToTrip, deletePhoto, getPhotosForTrip } from '../lib/cloudPhotoStorage';

// ── Fullscreen lightbox ───────────────────────────────────────────────
function Lightbox({ photos, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex);

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(i + 1, photos.length - 1));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(i - 1, 0));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, photos.length]);

  const photo = photos[idx];
  if (!photo) return null;

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <button className="lightbox__close" onClick={onClose} aria-label="Close">×</button>

      <button
        className="lightbox__nav lightbox__nav--prev"
        onClick={() => setIdx((i) => Math.max(i - 1, 0))}
        disabled={idx === 0}
        aria-label="Previous photo"
      >‹</button>

      <div className="lightbox__img-wrap">
        <img
          src={photo.dataUrl}
          alt={photo.name}
          className="lightbox__img"
        />
      </div>

      <button
        className="lightbox__nav lightbox__nav--next"
        onClick={() => setIdx((i) => Math.min(i + 1, photos.length - 1))}
        disabled={idx === photos.length - 1}
        aria-label="Next photo"
      >›</button>

      <div className="lightbox__counter">{idx + 1} / {photos.length}</div>
    </div>
  );
}

// ── Main album component ──────────────────────────────────────────────
export default function TripPhotoAlbum({ tripId, userId }) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    getPhotosForTrip(userId, tripId)
      .then((p) => {
        if (!cancelled) {
          setPhotos(p);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [tripId, userId]);

  const handleFileChange = useCallback(async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      const saved = await addPhotosToTrip(userId, tripId, files);
      setPhotos((prev) => [...prev, ...saved]);
    } catch (err) {
      console.error('Failed to save photos:', err);
    } finally {
      setUploading(false);
      // Reset input so same file can be added again
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [tripId, userId]);

  const handleDelete = useCallback(async (photoId, storagePath, e) => {
    e.stopPropagation();
    await deletePhoto(photoId, storagePath).catch(() => {});
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  }, []);

  if (loading) {
    return <div className="album__loading">Loading photos…</div>;
  }

  return (
    <div className="album">
      {/* Photo grid */}
      {photos.length > 0 && (
        <div className="album__grid">
          {photos.map((photo, i) => (
            <div
              key={photo.id}
              className="album__thumb"
              onClick={() => setLightboxIdx(i)}
              role="button"
              tabIndex={0}
              aria-label={`View ${photo.name}`}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setLightboxIdx(i); }}
            >
              <img src={photo.dataUrl} alt={photo.name} className="album__thumb-img" />
              <button
                className="album__thumb-delete"
                onClick={(e) => handleDelete(photo.id, photo.storagePath, e)}
                aria-label={`Delete ${photo.name}`}
              >×</button>
            </div>
          ))}
        </div>
      )}

      {/* Add photos button */}
      <button
        className="album__add-btn"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? (
          'Saving…'
        ) : (
          <>
            <span className="album__add-icon">📷</span>
            {photos.length === 0 ? 'Add photos to this trip' : 'Add more photos'}
          </>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={handleFileChange}
        aria-label="Choose photos"
      />

      {/* Lightbox */}
      {lightboxIdx !== null && (
        <Lightbox
          photos={photos}
          startIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </div>
  );
}
