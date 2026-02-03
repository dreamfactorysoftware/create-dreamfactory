import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import * as logger from '../utils/logger.js';

/**
 * Generate MCP configuration for Claude Code
 */
export function generateClaudeCodeMcpConfig(
  port: number,
  mcpServiceName: string,
  adminEmail: string,
  adminPassword: string,
  oauthClientId: string,
  oauthClientSecret: string,
  projectPath: string
): object {
  return {
    mcpServers: {
      'dreamfactory-demo': {
        command: 'node',
        args: [path.join(projectPath, 'mcp-proxy', 'proxy.js')],
        env: {
          DF_BASE_URL: `http://localhost:${port}`,
          DF_INTERNAL_URL: 'http://localhost',
          DF_ADMIN_EMAIL: adminEmail,
          DF_ADMIN_PASSWORD: adminPassword,
          DF_MCP_SERVICE: mcpServiceName,
          DF_OAUTH_CLIENT_ID: oauthClientId,
          DF_OAUTH_CLIENT_SECRET: oauthClientSecret,
        },
      },
    },
  };
}

/**
 * Configure Claude Code with DreamFactory MCP server
 * Creates .mcp.json in the project directory for team sharing
 */
export async function configureClaudeCode(
  port: number,
  mcpServiceName: string,
  adminEmail: string,
  adminPassword: string,
  oauthClientId: string,
  oauthClientSecret: string,
  projectPath: string
): Promise<string> {
  const mcpConfigPath = path.join(projectPath, '.mcp.json');
  const mcpConfig = generateClaudeCodeMcpConfig(
    port,
    mcpServiceName,
    adminEmail,
    adminPassword,
    oauthClientId,
    oauthClientSecret,
    projectPath
  );

  try {
    // Check if .mcp.json already exists
    if (await fs.pathExists(mcpConfigPath)) {
      // Read and merge
      const existing = await fs.readJson(mcpConfigPath) as any;
      if (!existing.mcpServers) {
        existing.mcpServers = {};
      }
      existing.mcpServers['dreamfactory-demo'] = (mcpConfig as any).mcpServers['dreamfactory-demo'];
      await fs.writeJson(mcpConfigPath, existing, { spaces: 2 });
      logger.success(`Claude Code config updated: ${mcpConfigPath}`);
    } else {
      // Create new .mcp.json
      await fs.writeJson(mcpConfigPath, mcpConfig, { spaces: 2 });
      logger.success(`Claude Code config created: ${mcpConfigPath}`);
    }

    return mcpConfigPath;
  } catch (error) {
    logger.warn('Could not create .mcp.json file');
    logger.info('You can manually configure Claude Code with:');
    logger.info(`  claude mcp add --transport stdio dreamfactory-demo -- node ${path.join(projectPath, 'mcp-proxy', 'proxy.js')}`);
    throw error;
  }
}

/**
 * Display instructions for Claude Code integration
 */
export function showClaudeCodeInstructions(projectPath: string): void {
  console.log('');
  logger.info('To use DreamFactory with Claude Code CLI:');
  console.log(`  1. cd ${projectPath}`);
  console.log('  2. Run: claude');
  console.log('  3. Check server status: /mcp');
  console.log('  4. Try asking: "Show me all tables in the demo database"');
  console.log('');
}
