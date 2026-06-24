// Bootstrap NestJS app and call ContentService directly
async function run() {
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('./dist/packages/backend/src/app.module');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });

  const { ContentService } = require('./dist/packages/backend/src/content/content.service');
  const contentService = app.get(ContentService);

  const result = await contentService.getContentByUsername('mohamadmahdifarokhi', {
    page: 1, limit: 20
  });

  console.log('Items:', result.items.length, 'Total:', result.total);
  result.items.forEach(i => console.log(' -', i.type, i.status, i.visibility, i.title?.slice(0,40)));

  await app.close();
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
