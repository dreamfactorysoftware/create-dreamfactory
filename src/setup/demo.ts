import ora from 'ora';
import { getService, createDatabaseService, testDatabaseConnection } from './dreamfactory.js';
import type { DreamFactoryService } from '../types/index.js';
import * as logger from '../utils/logger.js';

/**
 * Set up demo database service (World)
 */
export async function setupDemoDatabase(
  baseUrl: string,
  sessionToken: string,
  postgresPassword: string
): Promise<DreamFactoryService> {
  const spinner = ora('Configuring demo database...').start();

  try {
    // Check if service already exists
    const existing = await getService(baseUrl, sessionToken, 'demo_db');

    if (existing) {
      spinner.info('Demo database service already exists');
      return existing;
    }

    // Create the service
    const service = await createDatabaseService(baseUrl, sessionToken, {
      name: 'demo_db',
      label: 'Demo Database (World)',
      description: 'PostgreSQL demo database with World dataset (cities, countries, languages)',
      type: 'pgsql',
      config: {
        host: 'demo_db',
        port: 5432,
        database: 'world',
        username: 'postgres',
        password: postgresPassword,
        charset: 'utf8',
        prefix: '',
        schema: 'public',
        sslmode: 'prefer',
      },
    });

    // Test the connection
    const connected = await testDatabaseConnection(baseUrl, sessionToken, 'demo_db');

    if (connected) {
      spinner.succeed('Demo database configured and connected');
    } else {
      spinner.warn('Demo database created but connection test failed');
      logger.warn('The database may still be initializing. Try accessing it in a moment.');
    }

    return service;
  } catch (error: any) {
    spinner.fail('Failed to configure demo database');
    throw new Error(`Demo setup error: ${error.message}`);
  }
}
