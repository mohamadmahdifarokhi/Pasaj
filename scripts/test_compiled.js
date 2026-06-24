const mongoose = require('mongoose');

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);

  // Load compiled schemas
  const {ContentSchema} = require('./dist/packages/backend/src/schemas/content.schema');
  const {UserSchema} = require('./dist/packages/backend/src/schemas/user.schema');
  const {ProductSchema} = require('./dist/packages/backend/src/schemas/product.schema');

  // Register ALL models that NestJS uses
  try { mongoose.model('Product', ProductSchema); } catch(e) {}
  const Content = (() => { try { return mongoose.model('Content'); } catch(e) { return mongoose.model('Content', ContentSchema); } })();
  const User = (() => { try { return mongoose.model('User'); } catch(e) { return mongoose.model('User', UserSchema); } })();

  const user = await User.findOne({ username: 'mohamadmahdifarokhi' }).exec();
  console.log('User:', user?._id?.toString());

  const userId = user._id.toString();
  const query = {
    userId: new mongoose.Types.ObjectId(userId),
    status: 'ready',
    visibility: 'public'
  };

  const [items, total] = await Promise.all([
    Content.find(query).sort({ createdAt: -1 }).skip(0).limit(20)
      .populate({ path: 'products.productId', select: 'name price images', strictPopulate: false })
      .exec(),
    Content.countDocuments(query).exec()
  ]);

  console.log('Items:', items.length, 'Total:', total);
  items.forEach(i => console.log(' -', i.type, i.status, i.visibility, i.title?.slice(0,40)));

  process.exit(0);
}

run().catch(e => { console.error('Error:', e.message); process.exit(1); });
