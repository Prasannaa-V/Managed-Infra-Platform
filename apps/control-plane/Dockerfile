FROM node:20-alpine

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy workspace files
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.json ./

# Copy all packages and apps
COPY packages ./packages
COPY apps/control-plane ./apps/control-plane

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build
RUN pnpm -F @mip/types build
RUN pnpm -F @mip/utils build
RUN pnpm -F @mip/db build
RUN pnpm -F @mip/control-plane build

EXPOSE 3000

CMD ["node", "apps/control-plane/dist/index.js"]
