import fs from 'fs-extra';
import path from 'path';
import { getTemplatesDir } from '../utils/files.js';

/**
 * Copy MCP daemon to project directory
 * Copies the entire daemon folder including source and compiled dist
 */
export async function copyMcpDaemon(projectPath: string): Promise<void> {
  const templatesDir = getTemplatesDir();
  const daemonSrcPath = path.join(templatesDir, 'daemon');
  const daemonDestPath = path.join(projectPath, 'daemon');

  // Copy entire daemon directory, excluding node_modules
  await fs.copy(daemonSrcPath, daemonDestPath, {
    filter: (src: string) => {
      // Exclude node_modules and any .git directories
      return !src.includes('node_modules') && !src.includes('.git');
    },
  });
}

/**
 * Generate daemon .env file with DreamFactory URL
 */
export async function generateDaemonEnv(projectPath: string, port: number): Promise<void> {
  const daemonEnvContent = `# MCP Daemon Configuration
MCP_DAEMON_HOST=0.0.0.0
MCP_DAEMON_PORT=8006
NODE_ENV=production

# DreamFactory API endpoint (will be set by Docker Compose)
# DREAMFACTORY_URL=http://localhost:${port}/api/v2
`;

  const daemonEnvPath = path.join(projectPath, 'daemon', '.env');
  await fs.writeFile(daemonEnvPath, daemonEnvContent, 'utf-8');
}
