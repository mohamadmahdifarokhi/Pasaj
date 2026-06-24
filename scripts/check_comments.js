const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const col = mongoose.connection.db.collection('content');
  const docs = await col.find({
    userId: new mongoose.Types.ObjectId('6a132f1b8dcc0db9c4fa04f1'),
    status: 'ready', visibility: 'public'
  }).sort({createdAt: -1}).limit(5).toArray();

  docs.forEach(d => {
    const has = d.sourceMetadata && d.sourceMetadata.instagramCommentsData;
    console.log(d._id.toString().slice(-8), '| type:', d.type, '| comments:', has ? d.sourceMetadata.instagramCommentsData.length : 0);
  });
  process.exit(0);
});
