.PHONY: help docker-up docker-down docker-restart docker-logs docker-status docker-clean docker-rebuild docker-backup docker-restore test test-unit test-property test-integration test-coverage test-services-up test-services-down

# Default target
help:
	@echo "Pasaj Platform - Docker Development Commands"
	@echo ""
	@echo "Usage: make [target]"
	@echo ""
	@echo "Targets:"
	@echo "  docker-up       - Start all Docker services"
	@echo "  docker-down     - Stop all Docker services"
	@echo "  docker-restart  - Restart all Docker services"
	@echo "  docker-logs     - View logs from all services"
	@echo "  docker-status   - Show status of all services"
	@echo "  docker-clean    - Remove all containers and volumes"
	@echo "  docker-rebuild  - Rebuild all service images"
	@echo "  docker-migrate  - Run database migrations"
	@echo "  docker-seed     - Seed database with sample data"
	@echo "  docker-backup   - Back up all data stores (MongoDB, Redis, Typesense, uploads)"
	@echo "  docker-restore  - Restore data stores from a snapshot (SNAPSHOT=<name>)"
	@echo ""
	@echo "Testing:"
	@echo "  test              - Run all tests"
	@echo "  test-unit         - Run unit tests only"
	@echo "  test-property     - Run property-based tests"
	@echo "  test-integration  - Run integration tests (requires test services)"
	@echo "  test-coverage     - Run tests with coverage report"
	@echo "  test-services-up  - Start test MongoDB and Redis"
	@echo "  test-services-down - Stop test services"
	@echo ""
	@echo "Examples:"
	@echo "  make docker-up"
	@echo "  make docker-logs"
	@echo "  make docker-status"

# Start all services
docker-up:
	@./scripts/docker-dev.sh start

# Stop all services
docker-down:
	@./scripts/docker-dev.sh stop

# Restart all services
docker-restart:
	@./scripts/docker-dev.sh restart

# View logs
docker-logs:
	@./scripts/docker-dev.sh logs

# Show service status
docker-status:
	@./scripts/docker-dev.sh status

# Clean up everything
docker-clean:
	@./scripts/docker-dev.sh clean

# Rebuild services
docker-rebuild:
	@./scripts/docker-dev.sh rebuild

# Run migrations
docker-migrate:
	@./scripts/docker-dev.sh migrate

# Seed database
docker-seed:
	@./scripts/docker-dev.sh seed

# Back up all data stores
docker-backup:
	@./scripts/docker-dev.sh backup

# Restore data stores from a snapshot: make docker-restore SNAPSHOT=20260624_103000
docker-restore:
	@./scripts/docker-dev.sh restore $(SNAPSHOT)

# ─── Testing ──────────────────────────────────────────────────────────────────

# Run all tests across all packages
test:
	pnpm test

# Run unit tests only (no database/Redis required)
test-unit:
	pnpm --filter @pasaj/backend test:unit
	pnpm --filter @pasaj/frontend test
	pnpm --filter @pasaj/shared test

# Run property-based tests
test-property:
	pnpm --filter @pasaj/backend test:property

# Run integration tests (requires test services running)
test-integration:
	pnpm --filter @pasaj/backend test:integration

# Run all tests with coverage
test-coverage:
	pnpm --recursive test:coverage

# Start test services (MongoDB + Redis for integration tests)
test-services-up:
	docker compose -f docker-compose.test.yml up -d
	@echo "Waiting for test services to be healthy..."
	@sleep 5
	@echo "Test services ready:"
	@echo "  MongoDB: localhost:27018"
	@echo "  Redis:   localhost:6381"

# Stop test services
test-services-down:
	docker compose -f docker-compose.test.yml down -v
