import { input, password, confirm, select } from '@inquirer/prompts';
import { isPortAvailable, getNextAvailablePort, isDockerAvailable } from './utils/network.js';
import { validatePassword } from './utils/security.js';
import * as logger from './utils/logger.js';

/**
 * Prompt for project name
 */
export async function promptProjectName(defaultName: string = 'dreamfactory-project'): Promise<string> {
  return await input({
    message: 'Project name:',
    default: defaultName,
    validate: (value) => {
      if (!/^[a-z0-9-_]+$/i.test(value)) {
        return 'Project name must contain only letters, numbers, dashes, and underscores';
      }
      return true;
    },
  });
}

/**
 * Prompt for port selection
 */
export async function promptPort(defaultPort: number = 8080): Promise<number> {
  const available = await isPortAvailable(defaultPort);

  if (!available) {
    logger.warn(`Port ${defaultPort} is in use`);
    const nextPort = await getNextAvailablePort(defaultPort);
    logger.info(`Using port ${nextPort} instead`);

    const useNext = await confirm({
      message: `Use port ${nextPort}?`,
      default: true,
    });

    if (useNext) {
      return nextPort;
    }
  }

  const portStr = await input({
    message: 'DreamFactory port:',
    default: available ? defaultPort.toString() : '',
    validate: async (value) => {
      const port = parseInt(value, 10);

      if (isNaN(port) || port < 1 || port > 65535) {
        return 'Please enter a valid port number (1-65535)';
      }

      const portAvailable = await isPortAvailable(port);
      if (!portAvailable) {
        return `Port ${port} is already in use`;
      }

      return true;
    },
  });

  return parseInt(portStr, 10);
}

/**
 * Prompt for admin email
 */
export async function promptAdminEmail(): Promise<string> {
  return await input({
    message: 'Admin email (for DreamFactory login):',
    default: 'admin@example.com',
    validate: (value) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return 'Please enter a valid email address';
      }
      return true;
    },
  });
}

/**
 * Prompt for admin password (rarely used - we auto-generate by default)
 */
export async function promptAdminPassword(): Promise<string> {
  return await password({
    message: 'Admin password (min 16 characters):',
    mask: '*',
    validate: (value) => {
      if (!validatePassword(value)) {
        return 'Password must be at least 16 characters';
      }
      return true;
    },
  });
}

/**
 * Prompt for Claude Desktop setup
 */
export async function promptClaudeSetup(): Promise<boolean> {
  return await confirm({
    message: 'Configure Claude Desktop integration?',
    default: true,
  });
}

/**
 * Prompt for demo database
 */
export async function promptDemoDatabase(): Promise<boolean> {
  return await confirm({
    message: 'Include demo database (Pagila dataset)?',
    default: true,
  });
}

/**
 * Prompt for connecting own database
 */
export async function promptConnectDatabase(): Promise<boolean> {
  return await confirm({
    message: 'Connect your own database now?',
    default: false,
  });
}

/**
 * Database connection wizard
 */
export interface DatabaseConfig {
  type: string;
  serviceName: string;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}

export async function promptDatabaseConnection(): Promise<DatabaseConfig> {
  const type = await select({
    message: 'Database type:',
    choices: [
      { name: 'PostgreSQL', value: 'pgsql' },
      { name: 'MySQL', value: 'mysql' },
      { name: 'MongoDB', value: 'mongodb' },
      { name: 'SQL Server (requires commercial)', value: 'sqlsrv' },
      { name: 'Oracle (requires commercial)', value: 'oracle' },
    ],
  });

  const serviceName = await input({
    message: 'Service name (used in API URLs):',
    default: 'my_database',
    validate: (value) => {
      if (!/^[a-z0-9_]+$/i.test(value)) {
        return 'Service name must contain only letters, numbers, and underscores';
      }
      return true;
    },
  });

  const host = await input({
    message: 'Database host:',
    default: 'localhost',
  });

  const defaultPort = getDefaultPort(type);
  const portStr = await input({
    message: 'Database port:',
    default: defaultPort.toString(),
    validate: (value) => {
      const port = parseInt(value, 10);
      if (isNaN(port) || port < 1 || port > 65535) {
        return 'Please enter a valid port number';
      }
      return true;
    },
  });

  const database = await input({
    message: 'Database name:',
    validate: (value) => {
      if (!value.trim()) {
        return 'Database name is required';
      }
      return true;
    },
  });

  const username = await input({
    message: 'Username:',
    validate: (value) => {
      if (!value.trim()) {
        return 'Username is required';
      }
      return true;
    },
  });

  const dbPassword = await password({
    message: 'Password:',
    mask: '*',
  });

  return {
    type,
    serviceName,
    host,
    port: parseInt(portStr, 10),
    database,
    username,
    password: dbPassword,
  };
}

function getDefaultPort(dbType: string): number {
  const defaults: Record<string, number> = {
    pgsql: 5432,
    mysql: 3306,
    mongodb: 27017,
    sqlsrv: 1433,
    oracle: 1521,
  };
  return defaults[dbType] || 5432;
}

/**
 * Check Docker prerequisites
 */
export async function checkDockerPrerequisites(): Promise<void> {
  const dockerAvailable = await isDockerAvailable();

  if (!dockerAvailable) {
    logger.error('Docker is not installed or not running');
    logger.info('Install Docker from: https://docs.docker.com/get-docker/');
    process.exit(1);
  }
}
