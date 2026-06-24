#!/bin/bash
# docker-restore.sh — Restore Pasaj data stores from a backup snapshot
#
# Restores the archives produced by docker-backup.sh back into the running
# Docker dev containers.
#
# Usage:
#   ./scripts/docker-restore.sh [SNAPSHOT]
#
#   SNAPSHOT  Name of the snapshot folder under BACKUP_DIR (e.g. 20260624_103000).
#             If omitted, the most recent snapshot is used.
#
# Environment variables (all optional):
#   BACKUP_DIR  Directory where backups are stored (default: ./backups)
#
# WARNING: This overwrites current data in MongoDB, Redis, Typesense, and uploads.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "${SCRIPT_DIR}")"

BACKUP_DIR="${BACKUP_DIR:-${PROJECT_DIR}/backups}"

MONGO_CONTAINER="pasaj-mongodb"
REDIS_CONTAINER="pasaj-redis"
TYPESENSE_CONTAINER="pasaj-typesense"
BACKEND_CONTAINER="pasaj-backend"

MONGO_USER="${MONGO_USER:-pasaj_admin}"
MONGO_PASSWORD="${MONGO_PASSWORD:-pasaj_dev_password}"
MONGO_DB="${MONGO_DB:-pasaj_dev}"
REDIS_PASSWORD="${REDIS_PASSWORD:-pasaj_redis_password}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log()  { echo -e "${GREEN}[INFO]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
err()  { echo -e "${RED}[ERROR]${NC} $*" >&2; }

container_running() { docker ps --format '{{.Names}}' | grep -qx "$1"; }

# ─── Resolve snapshot ─────────────────────────────────────────────────────────

if ! docker info > /dev/null 2>&1; then
  err "Docker is not running."
  exit 1
fi

SNAPSHOT="${1:-}"
if [ -z "${SNAPSHOT}" ]; then
  SNAPSHOT=$(find "${BACKUP_DIR}" -maxdepth 1 -type d -name '20*' 2>/dev/null | sort | tail -n1 | xargs -r basename)
  if [ -z "${SNAPSHOT}" ]; then
    err "No snapshots found in ${BACKUP_DIR}"
    exit 1
  fi
  log "No snapshot specified — using latest: ${SNAPSHOT}"
fi

SNAPSHOT_DIR="${BACKUP_DIR}/${SNAPSHOT}"
if [ ! -d "${SNAPSHOT_DIR}" ]; then
  err "Snapshot directory not found: ${SNAPSHOT_DIR}"
  exit 1
fi

# ─── Verify checksums ─────────────────────────────────────────────────────────

if [ -f "${SNAPSHOT_DIR}/SHA256SUMS" ]; then
  log "Verifying checksums..."
  if ( cd "${SNAPSHOT_DIR}" && sha256sum -c SHA256SUMS > /dev/null 2>&1 ); then
    log "  Checksums OK"
  else
    err "Checksum verification failed — snapshot may be corrupt. Aborting."
    exit 1
  fi
fi

# ─── Confirmation ─────────────────────────────────────────────────────────────

echo -e "${YELLOW}This will OVERWRITE current data in the running containers with snapshot '${SNAPSHOT}'.${NC}"
printf "Continue? (y/N) "
read -r response
if [[ ! "${response}" =~ ^([yY][eE][sS]|[yY])$ ]]; then
  log "Restore cancelled"
  exit 0
fi

# ─── MongoDB ──────────────────────────────────────────────────────────────────

if [ -f "${SNAPSHOT_DIR}/mongodb.archive.gz" ]; then
  if container_running "${MONGO_CONTAINER}"; then
    log "Restoring MongoDB..."
    docker exec -i "${MONGO_CONTAINER}" sh -c \
      "mongorestore --username='${MONGO_USER}' --password='${MONGO_PASSWORD}' \
       --authenticationDatabase=admin --nsInclude='${MONGO_DB}.*' \
       --archive --gzip --drop" < "${SNAPSHOT_DIR}/mongodb.archive.gz"
    log "  MongoDB restored"
  else
    warn "MongoDB container not running — skipping"
  fi
fi

# ─── Redis ────────────────────────────────────────────────────────────────────

if [ -f "${SNAPSHOT_DIR}/redis-dump.rdb.gz" ]; then
  if container_running "${REDIS_CONTAINER}"; then
    log "Restoring Redis..."
    TMP_RDB="$(mktemp)"
    gunzip -c "${SNAPSHOT_DIR}/redis-dump.rdb.gz" > "${TMP_RDB}"
    # Flush, copy snapshot in, then reload by restarting redis.
    docker exec "${REDIS_CONTAINER}" sh -c \
      "redis-cli -a '${REDIS_PASSWORD}' --no-auth-warning FLUSHALL" > /dev/null
    docker cp "${TMP_RDB}" "${REDIS_CONTAINER}:/data/dump.rdb"
    rm -f "${TMP_RDB}"
    docker restart "${REDIS_CONTAINER}" > /dev/null
    log "  Redis restored (container restarted)"
  else
    warn "Redis container not running — skipping"
  fi
fi

# ─── Typesense ────────────────────────────────────────────────────────────────

if [ -f "${SNAPSHOT_DIR}/typesense-data.tar.gz" ]; then
  if container_running "${TYPESENSE_CONTAINER}"; then
    log "Restoring Typesense..."
    docker exec "${TYPESENSE_CONTAINER}" sh -c "rm -rf /data/* /data/.[!.]* 2>/dev/null || true"
    docker exec -i "${TYPESENSE_CONTAINER}" sh -c "tar -xzf - -C /data" < "${SNAPSHOT_DIR}/typesense-data.tar.gz"
    docker restart "${TYPESENSE_CONTAINER}" > /dev/null
    log "  Typesense restored (container restarted)"
  else
    warn "Typesense container not running — skipping"
  fi
fi

# ─── Uploads ──────────────────────────────────────────────────────────────────

if [ -f "${SNAPSHOT_DIR}/uploads.tar.gz" ]; then
  if container_running "${BACKEND_CONTAINER}"; then
    log "Restoring uploaded media..."
    docker exec -i "${BACKEND_CONTAINER}" sh -c "mkdir -p /app/uploads && tar -xzf - -C /app/uploads" < "${SNAPSHOT_DIR}/uploads.tar.gz"
    log "  Uploads restored"
  else
    warn "Backend container not running — skipping uploads"
  fi
fi

log "Restore completed from snapshot '${SNAPSHOT}'"
