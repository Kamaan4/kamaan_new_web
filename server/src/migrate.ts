import { runMigrations } from './runMigrations.js';

runMigrations()
  .then(() => {
    console.info('Migrations finished.');
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
