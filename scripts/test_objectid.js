async function run() {
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('./dist/packages/backend/src/app.module');
  const { getModelToken } = require('@nestjs/mongoose');
  const mongoose = require('mongoose');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });

  const ContentModel = app.get(getModelToken('Content'));
  const UserModel = app.get(getModelToken('User'));

  const user = await UserModel.findOne({ username: 'mohamadmahdifarokhi' }).exec();
  console.log('user._id type:', typeof user._id, user._id?.constructor?.name);
  console.log('user._id value:', user._id?.toString());

  // Get a content doc directly
  const col = ContentModel.collection;
  const rawDoc = await col.findOne({ status: 'ready', visibility: 'public' });
  console.log('\nRaw content userId type:', typeof rawDoc?.userId, rawDoc?.userId?.constructor?.name);
  console.log('Raw content userId value:', rawDoc?.userId?.toString());

  // Compare
  console.log('\nAre they equal?', user._id?.toString() === rawDoc?.userId?.toString());

  // Try different query forms
  const c1 = await ContentModel.countDocuments({ userId: user._id }).exec();
  const c2 = await ContentModel.countDocuments({ userId: user._id.toString() }).exec();
  const c3 = await ContentModel.countDocuments({ userId: new mongoose.Types.ObjectId(user._id.toString()) }).exec();
  console.log('\nQuery with ObjectId:', c1);
  console.log('Query with string:', c2);
  console.log('Query with new ObjectId:', c3);

  await app.close();
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
