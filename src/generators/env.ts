import fs from 'fs-extra';
import path from 'path';
import type { Config } from '../types/index.js';
import { renderTemplate } from '../utils/files.js';

/**
 * Generate .env file with configuration
 */
export async function generateEnvFile(config: Config): Promise<void> {
  const envContent = `# DreamFactory Configuration
DREAMFACTORY_URL=http://localhost:${config.port}
DREAMFACTORY_API_KEY=${config.apiKey || 'PENDING_GENERATION'}

# Database Credentials
POSTGRES_PASSWORD=${config.postgresPassword}

# Admin Credentials
ADMIN_EMAIL=${config.adminEmail}
ADMIN_PASSWORD=${config.adminPassword}

# Application Security
APP_KEY=${config.appKey}

# MCP Daemon
MCP_DAEMON_PORT=8006
ENABLE_MCP_DAEMON=true

# Demo Database
INCLUDE_DEMO=${config.includeDemo}
`;

  const envPath = path.join(config.projectPath, '.env');
  await fs.writeFile(envPath, envContent, { mode: 0o600 }); // Restricted permissions
}

/**
 * Update .env file with API key after it's generated
 */
export async function updateEnvWithApiKey(projectPath: string, apiKey: string): Promise<void> {
  const envPath = path.join(projectPath, '.env');
  let content = await fs.readFile(envPath, 'utf-8');

  content = content.replace(
    'DREAMFACTORY_API_KEY=PENDING_GENERATION',
    `DREAMFACTORY_API_KEY=${apiKey}`
  );

  await fs.writeFile(envPath, content, { mode: 0o600 });
}
