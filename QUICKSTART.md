# Quick Start Guide - Pasaj Platform

## 🚀 Initial Setup

### 1. Install Dependencies

```bash
# Make sure you have pnpm installed
npm install -g pnpm

# Install all dependencies
pnpm install
```

### 2. Set Up Environment Variables

```bash
# Backend
cp packages/backend/.env.example packages/backend/.env

# Frontend
cp packages/frontend/.env.example packages/frontend/.env
```

Edit the `.env` files with your configuration.

### 3. Start Development Services

You have two options:

#### Option A: Start All Services Together

```bash
pnpm dev
```

This will start:
- Frontend on http://localhost:3000
- Backend on http://localhost:4000
- Shared package in watch mode

#### Option B: Start Services Individually

```bash
# Terminal 1 - Backend
pnpm --filter @pasaj/backend dev

# Terminal 2 - Frontend
pnpm --filter @pasaj/frontend dev

# Terminal 3 - Shared (optional, for development)
pnpm --filter @pasaj/shared dev
```

## 📦 Package Management

### Adding Dependencies

```bash
# Add to root (dev dependencies)
pnpm add -D <package> -w

# Add to specific package
pnpm --filter @pasaj/frontend add <package>
pnpm --filter @pasaj/backend add <package>
pnpm --filter @pasaj/shared add <package>
```

### Removing Dependencies

```bash
pnpm --filter @pasaj/frontend remove <package>
```

## 🔧 Common Tasks

### Type Checking

```bash
# Check all packages
pnpm type-check

# Check specific package
pnpm --filter @pasaj/frontend type-check
```

### Linting

```bash
# Lint all packages
pnpm lint

# Lint specific package
pnpm --filter @pasaj/backend lint
```

### Formatting

```bash
# Format all files
pnpm format

# Check formatting
pnpm format:check
```

### Building

```bash
# Build all packages
pnpm build

# Build specific package
pnpm --filter @pasaj/frontend build
```

### Cleaning

```bash
# Clean all build artifacts
pnpm clean

# Clean specific package
pnpm --filter @pasaj/backend clean
```

## 🐳 Docker Setup (Coming Soon)

```bash
# Start all services with Docker
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## 📝 Development Workflow

1. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make your changes**
   - Write code in the appropriate package
   - Follow TypeScript strict mode
   - Use Persian text for UI strings

3. **Test your changes**
   ```bash
   pnpm type-check
   pnpm lint
   ```

4. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: your feature description"
   ```

5. **Push and create PR**
   ```bash
   git push origin feature/your-feature-name
   ```

## 🔍 Troubleshooting

### Port Already in Use

If you get "port already in use" errors:

```bash
# Kill process on port 3000 (frontend)
lsof -ti:3000 | xargs kill -9

# Kill process on port 4000 (backend)
lsof -ti:4000 | xargs kill -9
```

### pnpm Install Issues

```bash
# Clear pnpm cache
pnpm store prune

# Remove node_modules and reinstall
rm -rf node_modules packages/*/node_modules
pnpm install
```

### TypeScript Errors

```bash
# Rebuild shared package
pnpm --filter @pasaj/shared build

# Clear TypeScript cache
rm -rf packages/*/tsconfig.tsbuildinfo
```

## 📚 Next Steps

1. Review the [README.md](./README.md) for full documentation
2. Check the [.kiro/specs/pasaj-platform/](../.kiro/specs/pasaj-platform/) for requirements and design
3. Start implementing features from the tasks list

## 🆘 Getting Help

- Check the README.md for detailed information
- Review the design document in `.kiro/specs/pasaj-platform/design.md`
- Ask team members for assistance

---

Happy coding! 🎉

