// Simulate exactly what NestJS ContentService does
const mongoose = require('mongoose');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);

  const {ContentSchema} = require('./dist/packages/backend/src/schemas/content.schema');
  const {UserSchema} = require('./dist/packages/backend/src/schemas/user.schema');

  // Register models exactly as NestJS does
  const Content = mongoose.model('Content', ContentSchema);
  const User = mongoose.model('User', UserSchema);

  const username = 'mohamadmahdifarokhi';

  // Step 1: find user
  const user = await User.findOne({ username }).exec();
  console.log('User:', user?._id?.toString(), user?.username);

  if (!user) { console.log('USER NOT FOUND'); process.exit(1); }

  const userId = user._id.toString();

  // Step 2: build query exactly as ContentService does
  const page = 1;
  const limit = 20;
  const skip = 0;

  const query = {
    userId: new mongoose.Types.ObjectId(userId),
    status: 'ready',
    visibility: 'public'
  };

  console.log('Query:', JSON.stringify(query));

  const [items, total] = await Promise.all([
    Content.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('products.productId', 'name price images').exec(),
    Content.countDocuments(query).exec()
  ]);

  console.log('Items:', items.length, 'Total:', total);
  items.forEach(i => console.log(' -', i.type, i.status, i.visibility));

  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message, e.stack?.split('\n')[1]); process.exit(1); });
