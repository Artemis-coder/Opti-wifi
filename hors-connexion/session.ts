/** OptiSpace peut-il lire les sessions en ce moment (serveur et base) ? Ne dit pas si la personne est connectée. */
export async function sessionChecked(): Promise<boolean> {
  try {
    return (await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' })).status < 500;
  } catch {
    return false;
  }
}
