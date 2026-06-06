FROM node:20-alpine AS builder

WORKDIR /app

# Copy workspace files
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.json ./

# Install pnpm
RUN npm install -g pnpm

# Copy all packages and apps
COPY packages ./packages
COPY apps/worker ./apps/worker

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build
RUN pnpm -F @mip/types build
RUN pnpm -F @mip/utils build
RUN pnpm -F @mip/db build
RUN pnpm -F @mip/worker build

FROM node:20-alpine

WORKDIR /app

# Install Docker CLI
RUN apk add --no-cache docker-cli

# Install pnpm
RUN npm install -g pnpm

# Copy workspace files for dependency resolution
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker

# Copy built artifacts from builder stage
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist

# Install production dependencies using pnpm
RUN pnpm install --prod --frozen-lockfile

CMD ["node", "apps/worker/dist/index.js"]
