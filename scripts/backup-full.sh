#!/bin/bash
# backup-full.sh — Full MongoDB database backup
#
# Requirement 22.1: Full database backup every 24 hours
# Requirement 22.2: Retain daily backups for minimum 30 days
# Requirement 22.5: Verify backup integrity after each backup operation
#
# Usage:
#   ./backup-full.sh
#
# Environment variables:
#   MONGODB_URI           — MongoDB connection URI (default: mongodb://localhost:27017/pasaj)
#   BACKUP_DIR            — Local directory to store backups (default: /backups/mongodb)
#   BACKUP_RETENTION_DAYS — Number of days to retain local backups (default: 30)
#   S3_BUCKET             — S3-compatible bucket for remote storage (optional)
#   AWS_ENDPOINT_URL      — Custom S3 endpoint for non-AWS providers (optional)

set -euo pipefail

# ─── Configuration ────────────────────────────────────────────────────────────

MONGODB_URI="${MONGODB_URI:-mongodb://localhost:27017/pasaj}"
BACKUP_DIR="${BACKUP_DIR:-/backups/mongodb}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
S3_BUCKET="${S3_BUCKET:-}"
BACKUP_TYPE="full"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_NAME="${BACKUP_TYPE}-${DATE}"
BACKUP_PATH="${BACKUP_DIR}/${BACKUP_NAME}"
ARCHIVE_PATH="${BACKUP_DIR}/${BACKUP_NAME}.tar.gz"
LOG_FILE="${BACKUP_DIR}/backup.log"

# ─── Logging ──────────────────────────────────────────────────────────────────

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] [${BACKUP_TYPE}] $*" | tee -a "${LOG_FILE}"
}

log_error() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] [${BACKUP_TYPE}] ERROR: $*" | tee -a "${LOG_FILE}" >&2
}

# ─── Ensure backup directory exists ───────────────────────────────────────────

mkdir -p "${BACKUP_DIR}"

log "Starting full database backup: ${BACKUP_NAME}"

# ─── Run mongodump ─────────────────────────────────────────────────────────────

log "Running mongodump..."
if ! mongodump --uri="${MONGODB_URI}" --out="${BACKUP_PATH}" --gzip; then
  log_error "mongodump failed"
  exit 1
fi

log "mongodump completed successfully"

# ─── Compress backup ──────────────────────────────────────────────────────────

log "Compressing backup to ${ARCHIVE_PATH}..."
tar -czf "${ARCHIVE_PATH}" -C "${BACKUP_DIR}" "${BACKUP_NAME}"
rm -rf "${BACKUP_PATH}"
log "Compression complete: $(du -sh "${ARCHIVE_PATH}" | cut -f1)"

# ─── Verify integrity (Requirement 22.5) ──────────────────────────────────────

log "Verifying backup integrity..."
CHECKSUM=$(sha256sum "${ARCHIVE_PATH}" | awk '{print $1}')
echo "${CHECKSUM}  ${ARCHIVE_PATH}" > "${ARCHIVE_PATH}.sha256"
log "Checksum: ${CHECKSUM}"

# Verify the archive is readable
if ! tar -tzf "${ARCHIVE_PATH}" > /dev/null 2>&1; then
  log_error "Backup archive is corrupt — verification failed"
  exit 1
fi
log "Integrity verification passed"

# ─── Upload to S3-compatible storage (Requirement 22.3) ───────────────────────

if [ -n "${S3_BUCKET}" ]; then
  log "Uploading to S3: s3://${S3_BUCKET}/mongodb/${BACKUP_NAME}.tar.gz"
  AWS_ARGS=""
  if [ -n "${AWS_ENDPOINT_URL:-}" ]; then
    AWS_ARGS="--endpoint-url ${AWS_ENDPOINT_URL}"
  fi
  if aws s3 cp "${ARCHIVE_PATH}" "s3://${S3_BUCKET}/mongodb/${BACKUP_NAME}.tar.gz" ${AWS_ARGS}; then
    log "S3 upload successful"
    # Upload checksum file too
    aws s3 cp "${ARCHIVE_PATH}.sha256" "s3://${S3_BUCKET}/mongodb/${BACKUP_NAME}.tar.gz.sha256" ${AWS_ARGS} || true
  else
    log_error "S3 upload failed — backup retained locally"
    # Don't exit — local backup is still valid
  fi
fi

# ─── Cleanup old local backups (Requirement 22.2) ─────────────────────────────

log "Cleaning up local backups older than ${BACKUP_RETENTION_DAYS} days..."
REMOVED=$(find "${BACKUP_DIR}" -name "*.tar.gz" -mtime "+${BACKUP_RETENTION_DAYS}" -print -delete | wc -l)
find "${BACKUP_DIR}" -name "*.sha256" -mtime "+${BACKUP_RETENTION_DAYS}" -delete 2>/dev/null || true
log "Removed ${REMOVED} expired local backup(s)"

# ─── Cleanup old S3 backups (Requirement 22.2) ────────────────────────────────

if [ -n "${S3_BUCKET}" ]; then
  log "Cleaning up S3 backups older than ${BACKUP_RETENTION_DAYS} days..."
  OLDER_THAN=$(date -d "${BACKUP_RETENTION_DAYS} days ago" +%s 2>/dev/null || date -v "-${BACKUP_RETENTION_DAYS}d" +%s)
  aws s3 ls "s3://${S3_BUCKET}/mongodb/" ${AWS_ARGS:-} 2>/dev/null | while read -r line; do
    FILE_DATE=$(echo "${line}" | awk '{print $1" "$2}')
    FILE_EPOCH=$(date -d "${FILE_DATE}" +%s 2>/dev/null || echo 0)
    if [ "${FILE_EPOCH}" -lt "${OLDER_THAN}" ]; then
      FILE_NAME=$(echo "${line}" | awk '{print $4}')
      if [ -n "${FILE_NAME}" ]; then
        aws s3 rm "s3://${S3_BUCKET}/mongodb/${FILE_NAME}" ${AWS_ARGS:-} || true
        log "Removed old S3 backup: ${FILE_NAME}"
      fi
    fi
  done
fi

log "Full backup completed successfully: ${ARCHIVE_PATH}"
