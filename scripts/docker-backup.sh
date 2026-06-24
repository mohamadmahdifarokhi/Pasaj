#!/bin/bash
# docker-backup.sh — Back up all Pasaj data stores from the Docker dev stack
#
# Backs up every stateful service in docker-compose.yml:
#   - MongoDB   (mongodump from the pasaj-mongodb container)
#   - Redis     (RDB snapshot from the pasaj-redis container)
#   - Typesense (snapshot API + data volume copy)
#   - uploads   (downloaded media stored in the uploads_data volume)
#
# Each run creates a timestamped folder under BACKUP_DIR containing one
# archive per service plus a manifest and SHA-256 checksums.
#
# Usage:
#   ./scripts/docker-backup.sh
#
# Environment variables (all optional):
#   BACKUP_DIR            Directory to store backups (default: ./backups)
#   BACKUP_RETENTION_DAYS Days to retain local backups (default: 14)

set -euo pipefail

# ─── Configuration ────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "${SCRIPT_DIR}")"

BACKUP_DIR="${BACKUP_DIR:-${PROJECT_DIR}/backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
DATE=$(date +%Y%m%d_%H%M%S)
SNAPSHOT_DIR="${BACKUP_DIR}/${DATE}"
LOG_FILE="${BACKUP_DIR}/backup.log"

# Container names (from docker-compose.yml)
MONGO_CONTAINER="pasaj-mongodb"
REDIS_CONTAINER="pasaj-redis"
TYPESENSE_CONTAINER="pasaj-typesense"
BACKEND_CONTAINER="pasaj-backend"

# Credentials (match docker-compose.yml dev defaults)
MONGO_USER="${MONGO_USER:-pasaj_admin}"
MONGO_PASSWORD="${MONGO_PASSWORD:-pasaj_dev_password}"
MONGO_DB="${MONGO_DB:-pasaj_dev}"
REDIS_PASSWORD="${REDIS_PASSWORD:-pasaj_redis_password}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# ─── Logging ──────────────────────────────────────────────────────────────────

log() {
  echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $*" | tee -a "${LOG_FILE}"
}

warn() {
  echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')] WARN:${NC} $*" | tee -a "${LOG_FILE}"
}

err() {
  echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')] ERROR:${NC} $*" | tee -a "${LOG_FILE}" >&2
}

# ─── Helpers ──────────────────────────────────────────────────────────────────

container_running() {
  docker ps --format '{{.Names}}' | grep -qx "$1"
}

require_container() {
  if ! container_running "$1"; then
    err "Container '$1' is not running. Start the stack with 'make docker-up' first."
    return 1
  fi
}

# ─── Pre-flight checks ────────────────────────────────────────────────────────

if ! docker info > /dev/null 2>&1; then
  err "Docker is not running. Please start Docker and try again."
  exit 1
fi

mkdir -p "${SNAPSHOT_DIR}"
log "Starting backup → ${SNAPSHOT_DIR}"

FAILED=0

# ─── MongoDB ──────────────────────────────────────────────────────────────────

if require_container "${MONGO_CONTAINER}"; then
  log "Backing up MongoDB (database: ${MONGO_DB})..."
  if docker exec "${MONGO_CONTAINER}" sh -c \
      "mongodump --username='${MONGO_USER}' --password='${MONGO_PASSWORD}' \
       --authenticationDatabase=admin --db='${MONGO_DB}' \
       --archive --gzip" > "${SNAPSHOT_DIR}/mongodb.archive.gz" 2>>"${LOG_FILE}"; then
    log "  MongoDB backup complete ($(du -h "${SNAPSHOT_DIR}/mongodb.archive.gz" | cut -f1))"
  else
    err "  MongoDB backup failed"
    rm -f "${SNAPSHOT_DIR}/mongodb.archive.gz"
    FAILED=1
  fi
else
  FAILED=1
fi

# ─── Redis ────────────────────────────────────────────────────────────────────

if require_container "${REDIS_CONTAINER}"; then
  log "Backing up Redis (RDB snapshot)..."
  # Trigger a synchronous save, then copy the dump.rdb out of the container.
  if docker exec "${REDIS_CONTAINER}" sh -c \
      "redis-cli -a '${REDIS_PASSWORD}' --no-auth-warning SAVE" >>"${LOG_FILE}" 2>&1; then
    if docker cp "${REDIS_CONTAINER}:/data/dump.rdb" "${SNAPSHOT_DIR}/redis-dump.rdb" 2>>"${LOG_FILE}"; then
      gzip -f "${SNAPSHOT_DIR}/redis-dump.rdb"
      log "  Redis backup complete ($(du -h "${SNAPSHOT_DIR}/redis-dump.rdb.gz" | cut -f1))"
    else
      err "  Failed to copy Redis dump.rdb"
      FAILED=1
    fi
  else
    err "  Redis SAVE failed"
    FAILED=1
  fi
else
  FAILED=1
fi

# ─── Typesense ────────────────────────────────────────────────────────────────

if require_container "${TYPESENSE_CONTAINER}"; then
  log "Backing up Typesense (data directory)..."
  # Typesense persists everything under /data; archive it directly.
  if docker exec "${TYPESENSE_CONTAINER}" sh -c \
      "tar -czf - -C /data ." > "${SNAPSHOT_DIR}/typesense-data.tar.gz" 2>>"${LOG_FILE}"; then
    log "  Typesense backup complete ($(du -h "${SNAPSHOT_DIR}/typesense-data.tar.gz" | cut -f1))"
  else
    err "  Typesense backup failed"
    rm -f "${SNAPSHOT_DIR}/typesense-data.tar.gz"
    FAILED=1
  fi
else
  FAILED=1
fi

# ─── Uploaded media (uploads_data volume) ─────────────────────────────────────

if require_container "${BACKEND_CONTAINER}"; then
  log "Backing up uploaded media (/app/uploads)..."
  if docker exec "${BACKEND_CONTAINER}" sh -c \
      "tar -czf - -C /app/uploads . 2>/dev/null" > "${SNAPSHOT_DIR}/uploads.tar.gz" 2>>"${LOG_FILE}"; then
    log "  Uploads backup complete ($(du -h "${SNAPSHOT_DIR}/uploads.tar.gz" | cut -f1))"
  else
    warn "  Uploads backup empty or failed (continuing)"
    rm -f "${SNAPSHOT_DIR}/uploads.tar.gz"
  fi
else
  warn "  Backend container not running — skipping uploads backup"
fi

# ─── Checksums + manifest ─────────────────────────────────────────────────────

log "Generating checksums and manifest..."
( cd "${SNAPSHOT_DIR}" && sha256sum ./* > SHA256SUMS 2>/dev/null || true )

cat > "${SNAPSHOT_DIR}/manifest.json" << EOF
{
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "snapshot": "${DATE}",
  "services": {
    "mongodb": $( [ -f "${SNAPSHOT_DIR}/mongodb.archive.gz" ] && echo '"mongodb.archive.gz"' || echo null ),
    "redis": $( [ -f "${SNAPSHOT_DIR}/redis-dump.rdb.gz" ] && echo '"redis-dump.rdb.gz"' || echo null ),
    "typesense": $( [ -f "${SNAPSHOT_DIR}/typesense-data.tar.gz" ] && echo '"typesense-data.tar.gz"' || echo null ),
    "uploads": $( [ -f "${SNAPSHOT_DIR}/uploads.tar.gz" ] && echo '"uploads.tar.gz"' || echo null )
  }
}
EOF

# ─── Retention cleanup ────────────────────────────────────────────────────────

log "Removing snapshots older than ${BACKUP_RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -maxdepth 1 -type d -name '20*' -mtime "+${BACKUP_RETENTION_DAYS}" -exec rm -rf {} + 2>/dev/null || true

# ─── Summary ──────────────────────────────────────────────────────────────────

if [ "${FAILED}" -eq 0 ]; then
  log "Backup completed successfully → ${SNAPSHOT_DIR}"
  log "Total size: $(du -sh "${SNAPSHOT_DIR}" | cut -f1)"
else
  err "Backup completed with errors — see ${LOG_FILE}. Partial data in ${SNAPSHOT_DIR}"
  exit 1
fi
