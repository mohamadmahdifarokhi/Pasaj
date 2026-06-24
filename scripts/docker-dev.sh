#!/bin/bash

# Pasaj Platform - Docker Development Helper Script

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        print_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    print_info "Docker is running"
}

# Detect the available Docker Compose command (v2 plugin or legacy v1 binary)
if docker compose version &> /dev/null 2>&1; then
    DC="docker compose"
elif command -v docker-compose &> /dev/null; then
    DC="docker-compose"
else
    DC="docker-compose"
fi

# Function to check if docker-compose is available
check_docker_compose() {
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null 2>&1; then
        print_error "docker-compose is not installed. Please install it and try again."
        exit 1
    fi
    print_info "docker-compose is available"
}

# Function to start services
start_services() {
    print_info "Starting Pasaj development environment..."
    $DC up -d
    print_info "Services started. Waiting for health checks..."
    sleep 5
    $DC ps
}

# Function to stop services
stop_services() {
    print_info "Stopping Pasaj development environment..."
    $DC down
    print_info "Services stopped"
}

# Function to restart services
restart_services() {
    print_info "Restarting Pasaj development environment..."
    $DC restart
    print_info "Services restarted"
}

# Function to view logs
view_logs() {
    if [ -z "$1" ]; then
        $DC logs -f
    else
        $DC logs -f "$1"
    fi
}

# Function to clean up everything
clean_all() {
    print_warn "This will remove all containers, volumes, and data. Are you sure? (y/N)"
    read -r response
    if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
        print_info "Cleaning up..."
        $DC down -v --remove-orphans
        print_info "Cleanup complete"
    else
        print_info "Cleanup cancelled"
    fi
}

# Function to show service status
show_status() {
    print_info "Service status:"
    $DC ps
    echo ""
    print_info "Health checks:"
    $DC ps --format json | jq -r '.[] | "\(.Service): \(.Health)"'
}

# Function to rebuild services
rebuild_services() {
    print_info "Rebuilding services..."
    $DC build --no-cache
    print_info "Rebuild complete"
}

# Function to run database migrations
run_migrations() {
    print_info "Running database migrations..."
    $DC exec backend pnpm run migration:run
    print_info "Migrations complete"
}

# Function to seed database
seed_database() {
    print_info "Seeding database..."
    $DC exec backend pnpm run seed
    print_info "Database seeded"
}

# Function to back up all data stores
backup_data() {
    print_info "Backing up all data stores..."
    "$(dirname "$0")/docker-backup.sh"
}

# Function to restore data stores from a snapshot
restore_data() {
    print_info "Restoring data stores..."
    "$(dirname "$0")/docker-restore.sh" "$1"
}

# Main script
case "$1" in
    start)
        check_docker
        check_docker_compose
        start_services
        ;;
    stop)
        stop_services
        ;;
    restart)
        restart_services
        ;;
    logs)
        view_logs "$2"
        ;;
    status)
        show_status
        ;;
    clean)
        clean_all
        ;;
    rebuild)
        rebuild_services
        ;;
    migrate)
        run_migrations
        ;;
    seed)
        seed_database
        ;;
    backup)
        check_docker
        backup_data
        ;;
    restore)
        check_docker
        restore_data "$2"
        ;;
    *)
        echo "Pasaj Platform - Docker Development Helper"
        echo ""
        echo "Usage: $0 {start|stop|restart|logs|status|clean|rebuild|migrate|seed|backup|restore}"
        echo ""
        echo "Commands:"
        echo "  start    - Start all services"
        echo "  stop     - Stop all services"
        echo "  restart  - Restart all services"
        echo "  logs     - View logs (optionally specify service name)"
        echo "  status   - Show service status and health"
        echo "  clean    - Remove all containers and volumes"
        echo "  rebuild  - Rebuild all service images"
        echo "  migrate  - Run database migrations"
        echo "  seed     - Seed database with sample data"
        echo "  backup   - Back up all data stores (MongoDB, Redis, Typesense, uploads)"
        echo "  restore  - Restore data stores from a snapshot (optionally specify snapshot name)"
        echo ""
        echo "Examples:"
        echo "  $0 start"
        echo "  $0 logs backend"
        echo "  $0 status"
        echo "  $0 backup"
        echo "  $0 restore 20260624_103000"
        exit 1
        ;;
esac
