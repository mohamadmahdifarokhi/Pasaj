const mongoose = require('mongoose');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);

  // Test with actual schemas
  const {UserSchema} = require('./dist/packages/backend/src/schemas/user.schema');
  const {ContentSchema} = require('./dist/packages/backend/src/schemas/content.schema');

  const User = mongoose.model('UserT', UserSchema, 'users');
  const Content = mongoose.model('ContentT', ContentSchema, 'content');

  const user = await User.findOne({username: 'mohamadmahdifarokhi'}).exec();
  console.log('User found:', !!user, user?._id?.toString());

  if (!user) { console.log('USER NOT FOUND'); process.exit(1); }

  const userId = user._id.toString();
  console.log('userId:', userId);

  const count = await Content.countDocuments({
    userId: new mongoose.Types.ObjectId(userId),
    status: 'ready',
    visibility: 'public'
  }).exec();
  console.log('Content count:', count);

  const items = await Content.find({
    userId: new mongoose.Types.ObjectId(userId),
    status: 'ready',
    visibility: 'public'
  }).limit(3).exec();

  console.log('Items:', items.length);
  items.forEach(i => console.log(' -', i.type, i.status, i.visibility, i.media?.thumbnail?.slice(0,60)));

  process.exit(0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
