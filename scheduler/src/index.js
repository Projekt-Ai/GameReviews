const DAILY_DEPLOY = '0 14 * * *';
const WEEKLY_BACKUP = '0 15 * * MON';

export default {
  async scheduled(event, env, _ctx) {
    if (event.cron === WEEKLY_BACKUP) {
      // Needs Worker secrets API_URL and CRON_SECRET (the same value as on Railway).
      const res = await fetch(`${env.API_URL}/cron/backup`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
      });
      console.log('Backup:', res.status, await res.text());
      if (!res.ok) throw new Error(`Backup failed with ${res.status}`);
      return;
    }

    if (event.cron === DAILY_DEPLOY) {
      const res = await fetch(env.PAGES_DEPLOY_HOOK, { method: 'POST' });
      console.log('Deploy triggered:', res.status);
    }
  }
};
