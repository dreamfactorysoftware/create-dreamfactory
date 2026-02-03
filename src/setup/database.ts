import fetch from 'node-fetch';
import ora from 'ora';
import * as logger from '../utils/logger.js';
import type { DatabaseConfig } from '../prompts.js';

interface DreamFactorySession {
  session_token: string;
}

interface DreamFactoryError {
  error?: {
    message?: string;
  };
}

/**
 * Configure a custom database connection in DreamFactory
 */
export async function configureDatabaseConnection(
  dbConfig: DatabaseConfig,
  baseUrl: string,
  adminEmail: string,
  adminPassword: string
): Promise<void> {
  const spinner = ora('Connecting to your database...').start();

  try {
    // 1. Create admin session
    const sessionToken = await createAdminSession(baseUrl, adminEmail, adminPassword);

    // 2. Create database service
    await createDatabaseService(baseUrl, sessionToken, dbConfig);

    // 3. Test connection
    await testDatabaseConnection(baseUrl, sessionToken, dbConfig.serviceName);

    spinner.succeed(`Database "${dbConfig.serviceName}" connected successfully`);

    logger.success(`\nYour database is now available at:`);
    logger.info(`  ${baseUrl}/api/v2/${dbConfig.serviceName}`);
    logger.info(`\nTest it:`);
    logger.info(`  curl ${baseUrl}/api/v2/${dbConfig.serviceName}/_table`);

  } catch (error) {
    spinner.fail('Database connection failed');

    if (error instanceof Error) {
      logger.error(`\n${error.message}`);

      if (error.message.includes('Connection refused') || error.message.includes('ECONNREFUSED')) {
        logger.warn('\nTroubleshooting:');
        logger.info('- Verify database is running and accessible');
        logger.info('- Check firewall rules');
        logger.info('- For localhost databases from Docker, use:');
        logger.info('  • host.docker.internal (Mac/Windows)');
        logger.info('  • 172.17.0.1 (Linux)');
      }
    }

    throw error;
  }
}

/**
 * Create admin session
 */
async function createAdminSession(
  baseUrl: string,
  email: string,
  password: string
): Promise<string> {
  const response = await fetch(`${baseUrl}/api/v2/user/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const error = await response.json() as DreamFactoryError;
    throw new Error(`Failed to create session: ${JSON.stringify(error)}`);
  }

  const session = (await response.json()) as DreamFactorySession;
  return session.session_token;
}

/**
 * Create database service in DreamFactory
 */
async function createDatabaseService(
  baseUrl: string,
  sessionToken: string,
  dbConfig: DatabaseConfig
): Promise<void> {
  const serviceConfig = buildServiceConfig(dbConfig);

  const response = await fetch(`${baseUrl}/api/v2/system/service`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DreamFactory-Session-Token': sessionToken,
    },
    body: JSON.stringify(serviceConfig),
  });

  if (!response.ok) {
    const error = await response.json() as DreamFactoryError;
    throw new Error(`Failed to create service: ${JSON.stringify(error)}`);
  }
}

/**
 * Test database connection
 */
async function testDatabaseConnection(
  baseUrl: string,
  sessionToken: string,
  serviceName: string
): Promise<void> {
  const response = await fetch(`${baseUrl}/api/v2/${serviceName}/_table`, {
    headers: {
      'X-DreamFactory-Session-Token': sessionToken,
    },
  });

  if (!response.ok) {
    const error = await response.json() as DreamFactoryError;
    throw new Error(`Connection test failed: ${JSON.stringify(error)}`);
  }

  // Verify we got table list
  const result = await response.json() as { resource?: unknown[] };
  if (!result.resource || !Array.isArray(result.resource)) {
    throw new Error('Unexpected response format from database');
  }
}

/**
 * Build service configuration object for DreamFactory API
 */
function buildServiceConfig(dbConfig: DatabaseConfig): object {
  const baseConfig = {
    name: dbConfig.serviceName,
    label: dbConfig.serviceName.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    description: `Database connection via @dreamfactory/create`,
    is_active: true,
    type: dbConfig.type,
    config: {
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      username: dbConfig.username,
      password: dbConfig.password,
    },
  };

  // Add type-specific configuration
  if (dbConfig.type === 'pgsql') {
    return {
      ...baseConfig,
      config: {
        ...baseConfig.config,
        driver: 'pgsql',
      },
    };
  } else if (dbConfig.type === 'mysql') {
    return {
      ...baseConfig,
      config: {
        ...baseConfig.config,
        driver: 'mysql',
      },
    };
  } else if (dbConfig.type === 'mongodb') {
    return {
      ...baseConfig,
      config: {
        ...baseConfig.config,
        driver: 'mongodb',
        options: {
          db: dbConfig.database,
        },
      },
    };
  } else if (dbConfig.type === 'sqlsrv') {
    return {
      ...baseConfig,
      config: {
        ...baseConfig.config,
        driver: 'sqlsrv',
      },
    };
  } else if (dbConfig.type === 'oracle') {
    return {
      ...baseConfig,
      config: {
        ...baseConfig.config,
        driver: 'oci',
      },
    };
  }

  return baseConfig;
}

/**
 * Create MCP service for the database
 */
export async function createMCPService(
  baseUrl: string,
  sessionToken: string,
  serviceName: string
): Promise<void> {
  const mcpServiceName = `mcp_${serviceName}`;

  const serviceConfig = {
    name: mcpServiceName,
    label: `MCP for ${serviceName}`,
    description: `MCP endpoint for ${serviceName}`,
    is_active: true,
    type: 'mcp',
    config: {
      service_name: serviceName,
    },
  };

  const response = await fetch(`${baseUrl}/api/v2/system/service`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DreamFactory-Session-Token': sessionToken,
    },
    body: JSON.stringify(serviceConfig),
  });

  if (!response.ok) {
    const error = await response.json() as DreamFactoryError;
    // MCP service might already exist, that's okay
    const errorMsg = error.error?.message || '';
    if (!errorMsg.includes('already exists')) {
      throw new Error(`Failed to create MCP service: ${JSON.stringify(error)}`);
    }
  }
}
