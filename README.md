# Managed Infra Platform

A Vercel-like managed deployment platform for deploying static sites and Node.js applications.

## Architecture

The platform consists of three main layers:

### 1. **Listener** (Control Plane API)
- GitHub App webhook integration
- REST API for project management
- Deployment orchestration
- Located in: `apps/control-plane`

### 2. **Orchestrator** (Worker)
- Build execution via Docker Engine API
- Dependency installation and build steps
- Artifact upload to object storage
- Log streaming and real-time status
- Located in: `apps/worker`

### 3. **Edge Router**
- Hostname to deployment mapping
- TLS termination
- Static artifact serving
- Node runtime routing
- Located in: `apps/router`

### 4. **Dashboard** (Next.js UI)
- Project management interface
- Build history and logs
- Domain and environment variable management
- Located in: `apps/dashboard`

## Tech Stack

- **Language**: TypeScript
- **Node.js Version**: 20+
- **Package Manager**: pnpm
- **Frontend**: Next.js 14+
- **Database**: PostgreSQL
- **Cache**: Redis
- **Storage**: MinIO (local) / S3 (production)
- **Container Runtime**: Docker Engine API
- **Process Manager**: Docker Compose (local dev)

## Project Structure

```
managed-infra-platform/
├── packages/
│   ├── types/              # Shared TypeScript types
│   ├── utils/              # Shared utilities (crypto, logging, validation)
│   └── db/                 # Database layer and migrations
├── apps/
│   ├── control-plane/      # Main API and control service
│   ├── worker/             # Build execution service
│   ├── router/             # Edge routing and domain mapping
│   └── dashboard/          # Next.js dashboard UI
├── docker-compose.yml      # Local development environment
└── pnpm-workspace.yaml     # Monorepo configuration
```

## Local Setup

### Prerequisites

- Docker and Docker Compose
- Node.js 20+
- pnpm (`npm install -g pnpm`)

### Step 1: Environment Configuration

```bash
cp .env.example .env.local
```

Edit `.env.local` and add your GitHub App credentials:
- `GITHUB_APP_ID`: Your GitHub App ID
- `GITHUB_APP_PRIVATE_KEY`: Your private key (PEM format)
- `GITHUB_APP_WEBHOOK_SECRET`: Your webhook secret

### Step 2: Start Services

```bash
docker-compose up -d
```

This will start:
- **PostgreSQL** (port 5432): Database
- **Redis** (port 6379): Cache and job queue
- **MinIO** (port 9000): Object storage
- **Control Plane** (port 3000): API
- **Router** (port 8000): Routing layer
- **Dashboard** (port 3001): Web UI
- **Worker**: Build execution (background)

### Step 3: Initialize Database

```bash
docker-compose exec control-plane pnpm db:migrate
```

## Services Overview

### Control Plane API (Port 3000)

Main API for managing projects and deployments.

**Key Endpoints:**
- `GET /health` - Health check
- `GET /api/projects` - List projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project details
- `POST /api/projects/:id/deployments` - Create deployment
- `POST /api/webhooks/github` - GitHub webhook handler

### Router (Port 8000)

Routes hostnames to deployment origins.

**Key Endpoints:**
- `GET /health` - Health check
- `*` (all requests) - Route based on hostname

### Dashboard (Port 3001)

Web interface for managing deployments.

Access at: http://localhost:3001

### Worker

Background service for build execution.

**Responsibilities:**
- Poll Redis job queue
- Clone repositories
- Install dependencies
- Run build commands
- Upload artifacts
- Stream logs

## Development Workflow

### Running All Services

```bash
# Start services
docker-compose up

# Watch logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Development with Hot Reload

Services are configured with volume mounts for hot reload:

```bash
# Changes to source files will auto-reload services
# Edit files in apps/*/src or packages/*/src
```

### Building Production Docker Images

```bash
docker-compose build --no-cache
```

### Running Tests

```bash
pnpm test
```

### Linting and Formatting

```bash
# Lint all packages
pnpm lint

# Format code
pnpm format
```

## Database

### Schema

The database includes tables for:
- Users and GitHub installations
- Projects and repositories
- Builds and deployments
- Artifacts and logs
- Domains and environment variables
- Audit logs and idempotency keys

### Running Migrations

```bash
docker-compose exec control-plane pnpm db:migrate
```

### Database Access

Connect to PostgreSQL:

```bash
docker-compose exec postgres psql -U user -d mip_dev
```

## GitHub Integration

### Setting Up GitHub App

1. Go to GitHub Settings → Developer settings → GitHub Apps
2. Create a new GitHub App with:
   - **Webhook URL**: `https://your-domain.com/api/webhooks/github`
   - **Permissions**:
     - Repository: Contents (read)
     - Repository: Metadata (read)
   - **Subscribe to events**: `push`

3. Set environment variables:
   ```bash
   GITHUB_APP_ID=your-app-id
   GITHUB_APP_PRIVATE_KEY=your-private-key-contents
   GITHUB_APP_WEBHOOK_SECRET=your-webhook-secret
   ```

## Deployment Types

### Static Deployments

For frameworks like React, Vue, Svelte, Angular:
- Build outputs to `/dist` or `/out`
- Artifacts uploaded to object storage
- Served via CDN or HTTP origin

### Node Runtime Deployments

For Express, Fastify, or custom Node servers:
- Application packaged as Docker image
- Runs in isolated container
- Health checks validate deployment
- Routed to container endpoint

## MVP Features

✅ GitHub integration with push-to-deploy
✅ Project management dashboard
✅ Real-time build logs via WebSockets
✅ Deployment history and rollback
✅ Custom domain support with auto TLS
✅ Environment variables and secrets management
✅ Both static and Node runtime deployments

## Future Enhancements

- [ ] Pull request preview environments
- [ ] Multi-environment workflows (staging, production)
- [ ] Team collaboration and role-based access
- [ ] Kubernetes support for orchestration
- [ ] Build analytics and performance tracking
- [ ] Scheduled deployments and cron jobs
- [ ] Canary deployments and gradual rollouts
- [ ] Advanced monitoring and alerting

## Configuration

### Environment Variables

See `.env.example` for all available options. Key variables:

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/mip_dev

# Redis
REDIS_URL=redis://localhost:6379

# MinIO
MINIO_ENDPOINT=http://localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin

# GitHub
GITHUB_APP_ID=your-app-id
GITHUB_APP_PRIVATE_KEY=your-private-key
GITHUB_APP_WEBHOOK_SECRET=your-webhook-secret

# Logging
LOG_LEVEL=debug
```

## Troubleshooting

### Services won't start

```bash
# Check service logs
docker-compose logs [service-name]

# Ensure ports are available
netstat -tuln | grep -E '3000|3001|5432|6379|8000|9000'
```

### Database migration fails

```bash
# Verify PostgreSQL is running
docker-compose exec postgres pg_isready

# Check database connection
docker-compose exec control-plane pnpm db:migrate
```

### Worker not processing jobs

```bash
# Check worker logs
docker-compose logs worker

# Verify Redis connection
docker-compose exec redis redis-cli ping
```

## Security Considerations

- **Secrets**: Encrypted at rest using AES-256-GCM
- **Isolation**: Each build runs in a fresh Docker container
- **Resource Limits**: CPU, memory, and disk quotas enforced
- **Audit Logs**: All API actions logged
- **Webhook Verification**: GitHub webhook signatures validated
- **Rate Limiting**: Implemented on API endpoints

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
