# Pasaj
Pasaj

## Database Backup and Restore

Local MongoDB backups are written to `backups/mongodb/` and are ignored by git.
The current local backup is:

```bash
backups/mongodb/full-20260612_104446.tar.gz
backups/mongodb/full-20260612_104446.tar.gz.sha256
```

Create a fresh backup of the Docker development database:

```bash
MONGODB_URI='mongodb://pasaj_admin:pasaj_dev_password@localhost:27019/pasaj_dev?authSource=admin' \
BACKUP_DIR="$PWD/backups/mongodb" \
bash scripts/backup-full.sh
```

Verify a backup before restoring:

```bash
sha256sum -c backups/mongodb/full-20260612_104446.tar.gz.sha256
tar -tzf backups/mongodb/full-20260612_104446.tar.gz >/dev/null
```

Restore a backup into the Docker development database:

```bash
mkdir -p /tmp/pasaj-restore
tar -xzf backups/mongodb/full-20260612_104446.tar.gz -C /tmp/pasaj-restore

mongorestore \
  --uri='mongodb://pasaj_admin:pasaj_dev_password@localhost:27019/pasaj_dev?authSource=admin' \
  --gzip \
  --drop \
  /tmp/pasaj-restore/full-20260612_104446/pasaj_dev
```

`--drop` replaces existing collections with the backup contents. Omit it only
when you intentionally want to merge backup data into the current database.
