export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try { const { bootstrap } = await import('./lib/db/bootstrap'); await bootstrap(); const { startAutoBackup } = await import('./lib/backup'); startAutoBackup(); }
    catch (e) { console.error('[bootstrap] failed', e); }
  }
}
