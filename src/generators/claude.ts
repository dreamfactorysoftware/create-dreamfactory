import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import * as logger from '../utils/logger.js';

/**
 * Get Claude Desktop config file path based on OS
 */
export function getClaudeConfigPath(): string {
  const platform = process.platform;

  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library/Application Support/Claude/claude_desktop_config.json');
  } else if (platform === 'win32') {
    return path.join(process.env.APPDATA || '', 'Claude/claude_desktop_config.json');
  } else {
    // Linux
    return path.join(os.homedir(), '.config/Claude/claude_desktop_config.json');
  }
}

/**
 * Generate MCP server configuration for Claude Desktop
 * Uses our OAuth proxy to handle authentication automatically
 */
export function generateMcpConfig(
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
 * Configure Claude Desktop with DreamFactory MCP server
 * Returns the path where the config was written
 */
export async function configureClaudeDesktop(
  port: number,
  mcpServiceName: string,
  adminEmail: string,
  adminPassword: string,
  oauthClientId: string,
  oauthClientSecret: string,
  projectPath: string
): Promise<string> {
  const configPath = getClaudeConfigPath();
  const mcpConfig = generateMcpConfig(
    port,
    mcpServiceName,
    adminEmail,
    adminPassword,
    oauthClientId,
    oauthClientSecret,
    projectPath
  );

  try {
    // Check if config already exists
    if (await fs.pathExists(configPath)) {
      // Read existing config
      const existing = await fs.readJson(configPath) as any;

      // Merge MCP servers
      if (!existing.mcpServers) {
        existing.mcpServers = {};
      }

      // Add or update dreamfactory-demo server
      existing.mcpServers['dreamfactory-demo'] = (mcpConfig as any).mcpServers['dreamfactory-demo'];

      // Write back
      await fs.writeJson(configPath, existing, { spaces: 2 });

      logger.success(`Claude Desktop config updated at: ${configPath}`);
      return configPath;
    } else {
      // Create new config
      await fs.ensureDir(path.dirname(configPath));
      await fs.writeJson(configPath, mcpConfig, { spaces: 2 });

      logger.success(`Claude Desktop config created at: ${configPath}`);
      return configPath;
    }
  } catch (error) {
    // If we can't write directly, create a merge file
    const mergePath = configPath.replace('.json', '.merge.json');
    await fs.ensureDir(path.dirname(mergePath));
    await fs.writeJson(mergePath, mcpConfig, { spaces: 2 });

    logger.warn('Could not update Claude config directly');
    logger.info(`Merge config created at: ${mergePath}`);
    logger.info('Please manually merge this configuration into your Claude Desktop config');

    return mergePath;
  }
}

/**
 * Display instructions for Claude Desktop integration
 */
export function showClaudeInstructions(): void {
  console.log('\n' + logger.info.toString());
  console.log('To use DreamFactory with Claude Desktop:');
  console.log('  1. Restart Claude Desktop application');
  console.log('  2. Start a new chat');
  console.log('  3. Try these prompts:');
  console.log('     • "Show me all tables in the demo database"');
  console.log('     • "List the 10 largest cities in the world"');
  console.log('     • "What countries speak English?"');
  console.log('     • "Show me cities in Japan with their populations"');
  console.log('');
}
