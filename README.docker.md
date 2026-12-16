# Pasaj Platform - Docker Development Guide

This guide explains how to set up and use the Docker development environment for the Pasaj platform.

## Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- At least 4GB of available RAM
- At least 10GB of available disk space

## Quick Start

### 1. Start the Development Environment

```bash
# Using the helper script (recommended)
./scripts/docker-dev.sh start

# Or using docker-compose directly
docker-compose up -d
```

### 2. Check Service Status

```bash
./scripts/docker-dev.sh status
```

### 3. View Logs

```bash
# All services
./scripts/docker-dev.sh logs

# Specific service
./scripts/docker-dev.sh logs backend
./scripts/docker-dev.sh logs frontend
```

### 4. Access Services

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **MongoDB**: localhost:27017
- **Redis**: localhost:6379
- **Typesense**: http://localhost:8108

## Services Overview

### MongoDB
- **Image**: mongo:7.0
- **Port**: 27017
- **Database**: pasaj_dev
- **Username**: pasaj_admin
- **Password**: pasaj_dev_password

### Redis
- **Image**: redis:7-alpine
- **Port**: 6379
- **Password**: pasaj_redis_password

### Typesense
- **Image**: typesense/typesense:0.25.2
- **Port**: 8108
- **API Key**: pasaj_typesense_dev_key

### Backend (NestJS)
- **Port**: 3001
- **Debug Port**: 9229
- **Hot Reload**: Enabled via volume mounts

### Frontend (Next.js)
- **Port**: 3000
- **Hot Reload**: Enabled via volume mounts

## Development Workflow

### Hot Reload

Both frontend and backend support hot reload. Changes to source files will automatically trigger rebuilds:

- **Backend**: Changes to `packages/backend/src/**` trigger NestJS hot reload
- **Frontend**: Changes to `packages/frontend/src/**` trigger Next.js fast refresh

### Debugging

#### Backend Debugging

The backend exposes port 9229 for debugging. Configure your IDE:

**VS Code** (`.vscode/launch.json`):
```json
{
  "type": "node",
  "request": "attach",
  "name": "Docker: Attach to Backend",
  "port": 9229,
  "restart": true,
  "sourceMaps": true,
  "localRoot": "${workspaceFolder}/packages/backend",
  "remoteRoot": "/app"
}
```

### Database Management

#### Connect to MongoDB

```bash
# Using mongosh
docker-compose exec mongodb mongosh -u pasaj_admin -p pasaj_dev_password --authenticationDatabase admin pasaj_dev

# Using MongoDB Compass
mongodb://pasaj_admin:pasaj_dev_password@localhost:27017/pasaj_dev?authSource=admin
```

#### Run Migrations

```bash
./scripts/docker-dev.sh migrate
```

#### Seed Database

```bash
./scripts/docker-dev.sh seed
```

### Redis Management

```bash
# Connect to Redis CLI
docker-compose exec redis redis-cli -a pasaj_redis_password

# View all keys
docker-compose exec redis redis-cli -a pasaj_redis_password KEYS '*'

# Flush all data (careful!)
docker-compose exec redis redis-cli -a pasaj_redis_password FLUSHALL
```

### Typesense Management

```bash
# Check health
curl http://localhost:8108/health

# List collections
curl -H "X-TYPESENSE-API-KEY: pasaj_typesense_dev_key" \
  http://localhost:8108/collections
```

## Common Tasks

### Restart Services

```bash
# Restart all services
./scripts/docker-dev.sh restart

# Restart specific service
docker-compose restart backend
```

### View Service Logs

```bash
# Follow all logs
docker-compose logs -f

# Follow specific service
docker-compose logs -f backend

# Last 100 lines
docker-compose logs --tail=100 backend
```

### Rebuild Services

```bash
# Rebuild all services
./scripts/docker-dev.sh rebuild

# Rebuild specific service
docker-compose build backend
```

### Clean Up

```bash
# Stop services (keeps volumes)
./scripts/docker-dev.sh stop

# Remove everything including volumes
./scripts/docker-dev.sh clean
```

### Execute Commands in Containers

```bash
# Backend
docker-compose exec backend pnpm run test
docker-compose exec backend pnpm run lint

# Frontend
docker-compose exec frontend pnpm run build
docker-compose exec frontend pnpm run lint
```

## Troubleshooting

### Services Won't Start

1. Check Docker is running:
   ```bash
   docker info
   ```

2. Check port conflicts:
   ```bash
   lsof -i :3000  # Frontend
   lsof -i :3001  # Backend
   lsof -i :27017 # MongoDB
   lsof -i :6379  # Redis
   lsof -i :8108  # Typesense
   ```

3. View service logs:
   ```bash
   docker-compose logs backend
   ```

### Health Checks Failing

```bash
# Check service health
docker-compose ps

# View detailed health check logs
docker inspect pasaj-backend | jq '.[0].State.Health'
```

### Volume Permission Issues

```bash
# Fix permissions
sudo chown -R $USER:$USER packages/backend/src
sudo chown -R $USER:$USER packages/frontend/src
```

### Out of Disk Space

```bash
# Remove unused Docker resources
docker system prune -a --volumes

# Check disk usage
docker system df
```

### MongoDB Connection Issues

```bash
# Check MongoDB logs
docker-compose logs mongodb

# Test connection
docker-compose exec mongodb mongosh --eval "db.adminCommand('ping')"
```

## Environment Variables

Environment variables are configured in:
- `docker-compose.yml` - Service-level configuration
- `.env.docker.example` - Safe template for local environment variables
- `docker-compose.override.yml` - Developer-specific overrides

To customize your environment:
1. Copy `.env.docker.example` to `.env`
2. Replace the local-only placeholders before using a non-local deployment
3. Restart services

## Performance Optimization

### Increase Docker Resources

Allocate more resources in Docker Desktop settings:
- **Memory**: 4GB minimum, 8GB recommended
- **CPUs**: 2 minimum, 4 recommended
- **Disk**: 20GB minimum

### Use BuildKit

Enable Docker BuildKit for faster builds:
```bash
export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1
```

### Volume Caching

The configuration uses named volumes for `node_modules` to improve performance:
- `backend_node_modules`
- `frontend_node_modules`

## Production Considerations

⚠️ **This configuration is for development only!**

For production deployment:
- Change all default passwords
- Use environment-specific secrets
- Enable SSL/TLS
- Configure proper networking
- Set up monitoring and logging
- Use production-grade images
- Implement backup strategies

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [NestJS Docker Guide](https://docs.nestjs.com/recipes/docker)
- [Next.js Docker Guide](https://nextjs.org/docs/deployment#docker-image)

## Support

For issues or questions:
1. Check service logs: `./scripts/docker-dev.sh logs`
2. Verify service health: `./scripts/docker-dev.sh status`
3. Review this documentation
4. Contact the development team
