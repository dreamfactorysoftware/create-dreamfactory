#!/usr/bin/env tsx

/**
 * Test file generators
 */

import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import chalk from 'chalk';
import type { Config } from '../src/types/index.js';
import { generateAllCredentials } from '../src/utils/security.js';
import { generateEnvFile } from '../src/generators/env.js';
import { generateDockerCompose } from '../src/generators/docker.js';
import { generateMcpConfig, getClaudeConfigPath } from '../src/generators/claude.js';

console.log(chalk.cyan.bold('\n🧪 Testing File Generators\n'));

// Create temp directory for tests
const testDir = path.join(os.tmpdir(), 'df-create-test-' + Date.now());
await fs.ensureDir(testDir);

console.log(chalk.dim(`Test directory: ${testDir}\n`));

try {
  // Build test config
  const credentials = generateAllCredentials();
  const config: Config = {
    projectName: 'test-project',
    projectPath: testDir,
    port: 8080,
    adminEmail: 'admin@test.com',
    adminPassword: 'testpass123',
    ...credentials,
    includeDemo: true,
    skipClaude: false,
  };

  // Test .env generation
  console.log(chalk.yellow('Testing .env generation...'));
  await generateEnvFile(config);
  const envPath = path.join(testDir, '.env');

  if (await fs.pathExists(envPath)) {
    const envContent = await fs.readFile(envPath, 'utf-8');
    console.log(chalk.green('✓ .env file created'));

    // Verify it contains expected values
    if (!envContent.includes('DREAMFACTORY_URL=http://localhost:8080')) {
      throw new Error('.env missing DREAMFACTORY_URL');
    }
    if (!envContent.includes('ADMIN_EMAIL=admin@test.com')) {
      throw new Error('.env missing ADMIN_EMAIL');
    }
    if (!envContent.includes(credentials.appKey)) {
      throw new Error('.env missing APP_KEY');
    }
    console.log(chalk.green('✓ .env content validated'));
  } else {
    throw new Error('.env file not created');
  }

  // Test docker-compose generation
  console.log(chalk.yellow('\nTesting docker-compose.yml generation...'));
  await generateDockerCompose(config);
  const composePath = path.join(testDir, 'docker-compose.yml');

  if (await fs.pathExists(composePath)) {
    const composeContent = await fs.readFile(composePath, 'utf-8');
    console.log(chalk.green('✓ docker-compose.yml created'));

    // Verify it contains expected services
    if (!composeContent.includes('mysql:')) {
      throw new Error('docker-compose missing mysql service');
    }
    if (!composeContent.includes('redis:')) {
      throw new Error('docker-compose missing redis service');
    }
    if (!composeContent.includes('demo_db:')) {
      throw new Error('docker-compose missing demo_db service');
    }
    if (!composeContent.includes('"8080:80"')) {
      throw new Error('docker-compose missing port mapping');
    }
    console.log(chalk.green('✓ docker-compose.yml content validated'));
  } else {
    throw new Error('docker-compose.yml not created');
  }

  // Test docker-compose without demo
  console.log(chalk.yellow('\nTesting docker-compose.yml without demo...'));
  config.includeDemo = false;
  await generateDockerCompose(config);
  const composeContent = await fs.readFile(composePath, 'utf-8');

  if (composeContent.includes('demo_db:')) {
    throw new Error('docker-compose should not include demo_db when includeDemo=false');
  }
  console.log(chalk.green('✓ docker-compose.yml correctly excludes demo_db'));

  // Test Claude config generation
  console.log(chalk.yellow('\nTesting Claude Desktop config generation...'));
  const claudeConfig = generateMcpConfig('test-api-key-123', 8080);
  const claudeConfigPath = getClaudeConfigPath();

  console.log(chalk.green('✓ Claude config generated'));
  console.log(chalk.dim(`  Config path: ${claudeConfigPath}`));

  if (!(claudeConfig as any).mcpServers) {
    throw new Error('Claude config missing mcpServers');
  }
  if (!(claudeConfig as any).mcpServers['dreamfactory-demo']) {
    throw new Error('Claude config missing dreamfactory-demo server');
  }
  console.log(chalk.green('✓ Claude config structure validated'));

  console.log(chalk.green('\n✅ All generator tests passed!\n'));
} catch (error: any) {
  console.error(chalk.red(`\n✗ Test failed: ${error.message}\n`));
  process.exit(1);
} finally {
  // Cleanup
  await fs.remove(testDir);
  console.log(chalk.dim(`Cleaned up test directory\n`));
}
