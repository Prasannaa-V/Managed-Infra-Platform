-- Users and Authentication
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(255) PRIMARY KEY,
  github_id INTEGER UNIQUE NOT NULL,
  username VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- GitHub Installations
CREATE TABLE IF NOT EXISTS github_installations (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES users(id),
  installation_id INTEGER UNIQUE NOT NULL,
  app_id INTEGER NOT NULL,
  permissions JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Projects
CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES users(id),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  github_installation_id VARCHAR(255) REFERENCES github_installations(id),
  repository_name VARCHAR(255) NOT NULL,
  repository_url TEXT NOT NULL,
  default_branch VARCHAR(255) DEFAULT 'main',
  build_command VARCHAR(1024),
  output_directory VARCHAR(255),
  framework VARCHAR(50),
  deployment_type VARCHAR(50) DEFAULT 'static',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, slug)
);

-- Builds
CREATE TABLE IF NOT EXISTS builds (
  id VARCHAR(255) PRIMARY KEY,
  project_id VARCHAR(255) NOT NULL REFERENCES projects(id),
  commit_sha VARCHAR(255) NOT NULL,
  commit_message TEXT,
  branch VARCHAR(255),
  state VARCHAR(50) DEFAULT 'queued',
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_project_build ON builds(project_id, created_at DESC);

-- Deployments
CREATE TABLE IF NOT EXISTS deployments (
  id VARCHAR(255) PRIMARY KEY,
  build_id VARCHAR(255) NOT NULL REFERENCES builds(id),
  project_id VARCHAR(255) NOT NULL REFERENCES projects(id),
  state VARCHAR(50) DEFAULT 'queued',
  current_origin VARCHAR(1024),
  previous_origin VARCHAR(1024),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_project_deployment ON deployments(project_id, created_at DESC);

-- Artifacts
CREATE TABLE IF NOT EXISTS artifacts (
  id VARCHAR(255) PRIMARY KEY,
  build_id VARCHAR(255) NOT NULL REFERENCES builds(id),
  deployment_id VARCHAR(255) NOT NULL REFERENCES deployments(id),
  artifact_type VARCHAR(50) NOT NULL,
  storage_key VARCHAR(1024) NOT NULL,
  size BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Deployment Logs
CREATE TABLE IF NOT EXISTS deployment_logs (
  id VARCHAR(255) PRIMARY KEY,
  build_id VARCHAR(255) NOT NULL REFERENCES builds(id),
  chunk TEXT NOT NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  stream VARCHAR(20) DEFAULT 'stdout'
);

CREATE INDEX IF NOT EXISTS idx_build_logs ON deployment_logs(build_id, timestamp);

-- Domains
CREATE TABLE IF NOT EXISTS domains (
  id VARCHAR(255) PRIMARY KEY,
  project_id VARCHAR(255) NOT NULL REFERENCES projects(id),
  domain VARCHAR(255) NOT NULL,
  is_custom BOOLEAN DEFAULT FALSE,
  verified BOOLEAN DEFAULT FALSE,
  tls_certificate_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, domain)
);

-- Environment Variables
CREATE TABLE IF NOT EXISTS environment_variables (
  id VARCHAR(255) PRIMARY KEY,
  project_id VARCHAR(255) NOT NULL REFERENCES projects(id),
  key VARCHAR(255) NOT NULL,
  value TEXT NOT NULL,
  is_secret BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, key)
);

-- Deployment Targets (routing)
CREATE TABLE IF NOT EXISTS deployment_targets (
  id VARCHAR(255) PRIMARY KEY,
  project_id VARCHAR(255) NOT NULL REFERENCES projects(id),
  domain VARCHAR(255) NOT NULL,
  deployment_id VARCHAR(255) NOT NULL REFERENCES deployments(id),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(domain, is_active)
);

-- Idempotency keys for webhook and job deduplication
CREATE TABLE IF NOT EXISTS idempotency_keys (
  key VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255),
  action VARCHAR(255),
  response JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP
);

-- Audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) REFERENCES users(id),
  action VARCHAR(255) NOT NULL,
  resource_type VARCHAR(255),
  resource_id VARCHAR(255),
  changes JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

-- Create indexes for common queries
CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_domains_project_id ON domains(project_id);
CREATE INDEX idx_env_vars_project_id ON environment_variables(project_id);
CREATE INDEX idx_deployments_state ON deployments(state);
CREATE INDEX idx_builds_state ON builds(state);
CREATE INDEX idx_github_installations_user_id ON github_installations(user_id);
