'use client';

import { useState, useEffect, useCallback } from 'react';

export type ConnectionStatus = 'online' | 'offline' | 'checking' | 'unstable';

// ── Test de connexion partagé ──────────────────────────────────────────────
// Un seul test toutes les 15 s pour toute l'application (avant : un par composant qui
// utilisait ce hook, soit 3 tests en parallèle).

let sharedStatus: ConnectionStatus = 'checking';
let sharedLastChecked: Date | null = null;
const listeners = new Set<() => void>();
let interval: ReturnType<typeof setInterval> | null = null;
let inflight: Promise<boolean> | null = null;

function publish(status: ConnectionStatus) {
  sharedStatus = status;
  sharedLastChecked = new Date();
  for (const fn of listeners) fn();
}

function checkConnection(): Promise<boolean> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const start = Date.now();

      // Vrai test réseau : /api/ping n'est jamais servi depuis un cache (contrairement aux
      // lectures de données, qui ont une copie locale pour le mode hors ligne)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch('/api/ping', { cache: 'no-store', signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error('ping');

      const latency = Date.now() - start;
      publish(latency > 3000 ? 'unstable' : 'online');
      return true;
    } catch {
      publish('offline');
      return false;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

function updateOnlineStatus() {
  if (navigator.onLine) {
    void checkConnection();
  } else {
    publish('offline');
  }
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  if (listeners.size === 1) {
    updateOnlineStatus();
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    interval = setInterval(() => void checkConnection(), 15000);
  }
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      if (interval) clearInterval(interval);
      interval = null;
    }
  };
}

export function useOnlineStatus() {
  const [status, setStatus] = useState<ConnectionStatus>(sharedStatus);
  const [lastChecked, setLastChecked] = useState<Date | null>(sharedLastChecked);
  const [pendingActions, setPendingActions] = useState(0);

  useEffect(
    () =>
      subscribe(() => {
        setStatus(sharedStatus);
        setLastChecked(sharedLastChecked);
      }),
    [],
  );

  const refresh = useCallback(async () => {
    setStatus('checking');
    await checkConnection();
  }, []);

  return {
    status,
    isOnline: status === 'online',
    isOffline: status === 'offline',
    isUnstable: status === 'unstable',
    isChecking: status === 'checking',
    lastChecked,
    pendingActions,
    setPendingActions,
    refresh,
  };
}
