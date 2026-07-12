import { useEffect, useRef, useState } from 'react';

/**
 * Shows a brief "Saved" confirmation whenever `trigger` changes.
 * Pass any value that changes when a save occurs (e.g. trip count, visited count).
 */
export default function SaveToast({ trigger }) {
  const [visible, setVisible] = useState(false);
  const timerRef = useRef(null);
  const isFirst = useRef(true);

  useEffect(() => {
    // Don't flash on initial mount
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    setVisible(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setVisible(false), 1800);
    return () => clearTimeout(timerRef.current);
  }, [trigger]);

  if (!visible) return null;

  return (
    <div className="save-toast" role="status" aria-live="polite">
      <span className="save-toast__dot" aria-hidden="true" />
      Saved
    </div>
  );
}
