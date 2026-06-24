// cleanup-mock-data.js
// Keeps only the 5 Instagram page users (+ admin) and their data.
// Deletes every other user and their content/products/storefronts/wallets.
//
// Run with:  DRY=1 mongosh "<uri>" cleanup-mock-data.js   (preview only)
//            mongosh "<uri>" cleanup-mock-data.js          (actually delete)

const KEEP_USERNAMES = [
  'arayeshi_loreal',
  'lalehrokhstore',
  'niama_beauty',
  'arayeshichanel20',
  'applechiii_ir',
  'admin',
];

const DRY = (typeof process !== 'undefined' && process.env && process.env.DRY === '1');

const keepUsers = db.users.find({ username: { $in: KEEP_USERNAMES } }).toArray();
const keepIds = keepUsers.map((u) => u._id);
const keepIdStrings = keepIds.map((id) => id.toString());

print('\n=== KEEP (' + keepUsers.length + ' users) ===');
keepUsers.forEach((u) => print('  ' + (u.isAdmin ? '[ADMIN] ' : '') + u.username + '  <' + u.email + '>'));

const deleteUsers = db.users.find({ username: { $nin: KEEP_USERNAMES } }).toArray();
print('\n=== DELETE (' + deleteUsers.length + ' users) ===');
deleteUsers.forEach((u) => print('  ' + u.username + '  <' + u.email + '>'));

// userId is stored as ObjectId everywhere; delete docs whose owner is NOT kept.
const deleteFilter = { userId: { $nin: keepIds } };

print('\n=== content/products/storefronts/wallets to remove ===');
['content', 'products', 'storefronts', 'wallets', 'wallettransactions'].forEach((coll) => {
  const c = db.getCollection(coll);
  const removable = c.countDocuments(deleteFilter);
  print('  ' + coll + ': ' + removable + ' / ' + c.countDocuments() + ' will be removed');
});

if (DRY) {
  print('\n[DRY RUN] هیچ چیزی پاک نشد. برای اجرای واقعی بدون DRY=1 اجرا کن.\n');
} else {
  print('\n>>> Deleting...');
  ['content', 'products', 'storefronts', 'wallets', 'wallettransactions'].forEach((coll) => {
    const r = db.getCollection(coll).deleteMany(deleteFilter);
    print('  ' + coll + ': removed ' + r.deletedCount);
  });
  const ru = db.users.deleteMany({ username: { $nin: KEEP_USERNAMES } });
  print('  users: removed ' + ru.deletedCount);
  print('\n✅ Done.\n');

  print('=== final counts ===');
  ['users', 'content', 'products', 'storefronts', 'wallets'].forEach((coll) => {
    print('  ' + coll + ': ' + db.getCollection(coll).countDocuments());
  });
}
