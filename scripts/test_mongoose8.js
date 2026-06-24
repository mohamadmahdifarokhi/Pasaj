async function run() {
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('./dist/packages/backend/src/app.module');
  const { getModelToken } = require('@nestjs/mongoose');
  const mongoose = require('mongoose');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const ContentModel = app.get(getModelToken('Content'));

  // Get all content
  const all = await ContentModel.find({}).lean().exec();
  console.log('All content:', all.length);
  all.forEach(c => console.log(' userId:', c.userId?.toString(), 'type:', c.userId?.constructor?.name));

  // Try to find by specific userId
  const targetId = '6a132f1b8dcc0db9c4fa04f1';

  // Method 1: ObjectId
  const m1 = await ContentModel.countDocuments({ userId: new mongoose.Types.ObjectId(targetId) }).exec();
  console.log('\nMethod 1 (new ObjectId):', m1);

  // Method 2: string
  const m2 = await ContentModel.countDocuments({ userId: targetId }).exec();
  console.log('Method 2 (string):', m2);

  // Method 3: raw query
  const m3 = await ContentModel.collection.countDocuments({ userId: new mongoose.Types.ObjectId(targetId) });
  console.log('Method 3 (raw):', m3);

  // Check what userId looks like in the model
  const first = all.find(c => c.userId?.toString() === targetId);
  if (first) {
    console.log('\nFirst matching doc userId:', first.userId, 'type:', typeof first.userId);
    console.log('Is ObjectId?', first.userId instanceof mongoose.Types.ObjectId);
  }

  await app.close();
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
