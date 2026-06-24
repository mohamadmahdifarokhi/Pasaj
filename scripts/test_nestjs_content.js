// Test NestJS content service directly
const mongoose = require('mongoose');

async function run() {
  // Connect to the SAME DB as NestJS backend
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to:', process.env.MONGODB_URI?.replace(/:[^:@]+@/, ':***@'));

  // Use the exact same collection name
  const raw = await mongoose.connection.db.collection('content').find({
    userId: new mongoose.Types.ObjectId('6a132f1b8dcc0db9c4fa04f1'),
    status: 'ready',
    visibility: 'public'
  }).toArray();

  console.log('Raw count:', raw.length);
  raw.forEach(r => console.log(' -', r.type, r.status, r.visibility, r.media?.thumbnail?.slice(0,50)));

  // Check if there's a different userId
  const all = await mongoose.connection.db.collection('content').find({}).toArray();
  console.log('\nAll content in DB:', all.length);
  const userIds = [...new Set(all.map(c => c.userId?.toString()))];
  console.log('Unique userIds:', userIds);

  // Check users
  const users = await mongoose.connection.db.collection('users').find({username: 'mohamadmahdifarokhi'}).toArray();
  console.log('\nUser found:', users.length, users[0]?._id?.toString());

  process.exit(0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
