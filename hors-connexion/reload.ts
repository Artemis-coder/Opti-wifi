import { isSyncing } from '@/lib/offline/sync';

/** Recharge la page, sans couper en deux un envoi de saisies faites hors ligne (10 s au plus). */
export async function reload(): Promise<void> {
  for (let i = 0; i < 40 && isSyncing(); i++) await new Promise((r) => setTimeout(r, 250));
  window.location.reload();
}
