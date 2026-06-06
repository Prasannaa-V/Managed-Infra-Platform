.PHONY: help setup install build dev docker-up docker-down docker-logs test lint format clean

help:
	@echo "Managed Infra Platform - Makefile"
	@echo ""
	@echo "Commands:"
	@echo "  make setup          - Initial setup (install dependencies)"
	@echo "  make install        - Install dependencies with pnpm"
	@echo "  make build          - Build all packages"
	@echo "  make dev            - Start development environment"
	@echo "  make docker-up      - Start Docker Compose services"
	@echo "  make docker-down    - Stop Docker Compose services"
	@echo "  make docker-logs    - View Docker Compose logs"
	@echo "  make docker-clean   - Remove Docker volumes"
	@echo "  make test           - Run all tests"
	@echo "  make lint           - Lint all packages"
	@echo "  make format         - Format code"
	@echo "  make db-migrate     - Run database migrations"
	@echo "  make clean          - Clean build artifacts"
	@echo ""

setup: install docker-up db-migrate
	@echo "✓ Setup complete!"
	@echo ""
	@echo "Services running:"
	@echo "  - Control Plane API: http://localhost:3000"
	@echo "  - Dashboard: http://localhost:3001"
	@echo "  - Router: http://localhost:8000"
	@echo "  - MinIO: http://localhost:9001"
	@echo ""

install:
	pnpm install

build:
	pnpm build

dev:
	pnpm dev

docker-up:
	docker-compose up -d

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f

docker-clean:
	docker-compose down -v

docker-rebuild:
	docker-compose down
	docker-compose build --no-cache
	docker-compose up -d

test:
	pnpm test

lint:
	pnpm lint

format:
	pnpm format

db-migrate:
	docker-compose exec control-plane pnpm db:migrate

db-shell:
	docker-compose exec postgres psql -U user -d mip_dev

redis-cli:
	docker-compose exec redis redis-cli

minio-url:
	@echo "MinIO Console: http://localhost:9001"
	@echo "Access Key: minioadmin"
	@echo "Secret Key: minioadmin"

clean:
	find . -type d -name dist -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name node_modules -exec rm -rf {} + 2>/dev/null || true
	find . -name ".next" -type d -exec rm -rf {} + 2>/dev/null || true

ps:
	docker-compose ps

status:
	@echo "=== Service Status ==="
	@docker-compose ps
	@echo ""
	@echo "=== Health Checks ==="
	@curl -s http://localhost:3000/health | jq . || echo "Control Plane: DOWN"
	@curl -s http://localhost:8000/health | jq . || echo "Router: DOWN"

logs-control-plane:
	docker-compose logs -f control-plane

logs-worker:
	docker-compose logs -f worker

logs-router:
	docker-compose logs -f router

logs-dashboard:
	docker-compose logs -f dashboard

logs-postgres:
	docker-compose logs -f postgres

logs-redis:
	docker-compose logs -f redis

logs-minio:
	docker-compose logs -f minio
