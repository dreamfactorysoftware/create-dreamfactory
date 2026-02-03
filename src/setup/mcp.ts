import ora from 'ora';
import { randomBytes } from 'crypto';
import { getService, createService } from './dreamfactory.js';
import type { DreamFactoryService } from '../types/index.js';
import * as logger from '../utils/logger.js';

/**
 * Generate OAuth client credentials
 */
function generateOAuthCredentials() {
  return {
    client_id: randomBytes(16).toString('hex'),
    client_secret: randomBytes(32).toString('hex'),
  };
}

/**
 * Set up MCP service for a database
 */
export async function setupMcpService(
  baseUrl: string,
  sessionToken: string,
  databaseServiceName: string
): Promise<DreamFactoryService> {
  const spinner = ora('Configuring MCP service...').start();

  try {
    const mcpServiceName = `mcp_${databaseServiceName}`;

    // Check if MCP service already exists
    const existing = await getService(baseUrl, sessionToken, mcpServiceName);

    if (existing) {
      spinner.info('MCP service already exists');
      return existing;
    }

    // Generate OAuth credentials
    const oauth = generateOAuthCredentials();

    // Create the MCP service with proper config
    const service = await createService(baseUrl, sessionToken, {
      name: mcpServiceName,
      label: `MCP for ${databaseServiceName}`,
      description: `Model Context Protocol interface for ${databaseServiceName}`,
      type: 'mcp',
      config: {
        api_name: databaseServiceName,
        database_service_name: databaseServiceName,
        oauth_client_id: oauth.client_id,
        oauth_client_secret: oauth.client_secret,
      },
    });

    spinner.succeed('MCP service configured');
    logger.info(`MCP endpoint: ${baseUrl}/mcp/${mcpServiceName}`);

    return service;
  } catch (error: any) {
    spinner.fail('Failed to configure MCP service');
    logger.warn('MCP service setup failed - MCP access may not work');
    logger.warn(`Error: ${error.message}`);
    throw error;
  }
}
