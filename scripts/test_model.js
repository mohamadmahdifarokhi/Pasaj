async function run() {
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('./dist/packages/backend/src/app.module');
  const { getModelToken } = require('@nestjs/mongoose');
  const mongoose = require('mongoose');

  const app = await NestFactory.createApplicationContext(AppModule, { logger: false });

  // Get the Content model NestJS uses
  const ContentModel = app.get(getModelToken('Content'));
  const UserModel = app.get(getModelToken('User'));

  console.log('ContentModel collection:', ContentModel.collection.name);
  console.log('UserModel collection:', UserModel.collection.name);

  // Find user
  const user = await UserModel.findOne({ username: 'mohamadmahdifarokhi' }).exec();
  console.log('User:', user?._id?.toString(), user?.username);

  if (!user) { console.log('USER NOT FOUND'); await app.close(); process.exit(1); }

  // Count all content
  const allCount = await ContentModel.countDocuments({}).exec();
  console.log('All content:', allCount);

  // Count for user
  const userCount = await ContentModel.countDocuments({ userId: user._id }).exec();
  console.log('User content (no filter):', userCount);

  // Count with filters
  const filteredCount = await ContentModel.countDocuments({
    userId: user._id,
    status: 'ready',
    visibility: 'public'
  }).exec();
  console.log('User content (filtered):', filteredCount);

  // Get items
  const items = await ContentModel.find({
    userId: user._id,
    status: 'ready',
    visibility: 'public'
  }).limit(3).lean().exec();
  console.log('Items:', items.length);
  items.forEach(i => console.log(' -', i.type, i.status, i.visibility, i.title?.slice(0,40)));

  await app.close();
  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message, '\n', e.stack?.split('\n').slice(0,3).join('\n')); process.exit(1); });
