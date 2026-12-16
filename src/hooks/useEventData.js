import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { EVENT_DEFAULTS } from '../data/eventCatalog';

export function useEventConfig() {
  const [config, setConfig] = useState(EVENT_DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [firestoreConnected, setFirestoreConnected] = useState(false);

  useEffect(() => {
    const configRef = doc(db, 'eventConfig', 'main');
    const unsub = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          setConfig((prev) => ({ ...prev, ...snap.data() }));
        }
        setFirestoreConnected(true);
        setLoading(false);
      },
      () => {
        // Fallback smoothly to defaults if Firestore isn't initialized or offline
        setFirestoreConnected(false);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  return { config, loading, firestoreConnected };
}

