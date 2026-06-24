async function run() {
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('./dist/packages/backend/src/app.module');
  const { getConnectionToken } = require('@nestjs/mongoose');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });

  // Get the Mongoose connection NestJS uses
  const connection = app.get(getConnectionToken());
  console.log('Connection host:', connection.host);
  console.log('Connection name:', connection.name);
  console.log('DB name:', connection.db?.databaseName);

  // Query directly through this connection
  const col = connection.db.collection('content');
  const count = await col.countDocuments({status: 'ready', visibility: 'public'});
  console.log('Content count (direct):', count);

  const userCol = connection.db.collection('users');
  const user = await userCol.findOne({username: 'mohamadmahdifarokhi'});
  console.log('User found:', !!user, user?._id?.toString());

  if (user) {
    const contentCount = await col.countDocuments({
      userId: user._id,
      status: 'ready',
      visibility: 'public'
    });
    console.log('Content for user:', contentCount);
  }

  await app.close();
  process.exit(0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
