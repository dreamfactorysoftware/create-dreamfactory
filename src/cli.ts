import { program } from 'commander';
import path from 'path';
import chalk from 'chalk';
import type { Config, CLIOptions } from './types/index.js';
import * as logger from './utils/logger.js';
import { generateAllCredentials, generatePassword } from './utils/security.js';
import { createProjectDirectory, copyDirectory, getTemplatesDir, renderTemplate, writeFileWithPermissions } from './utils/files.js';
import { generateEnvFile, updateEnvWithApiKey } from './generators/env.js';
import { generateDockerCompose, copyDockerfile, copyDockerEntrypoint, copyNginxConfig, copyPatches } from './generators/docker.js';
import { copyMcpDaemon, generateDaemonEnv } from './generators/daemon.js';
import { configureClaudeDesktop, showClaudeInstructions } from './generators/claude.js';
import { configureClaudeCode, showClaudeCodeInstructions } from './generators/claude-code.js';
import { buildDockerImages, startDockerContainers, waitForDreamFactory } from './setup/docker.js';
import { createAdminSession } from './setup/dreamfactory.js';
import { setupDemoDatabase } from './setup/demo.js';
import { setupDemoRBAC, generateApiKey } from './setup/rbac.js';
import {
  checkDockerPrerequisites,
  promptProjectName,
  promptPort,
  promptAdminEmail,
  promptAdminPassword,
  promptClaudeSetup,
  promptDemoDatabase,
} from './prompts.js';
import { isPortAvailable } from './utils/network.js';
import fs from 'fs-extra';

export async function cli(): Promise<void> {
  program
    .name('create-dreamfactory')
    .description('Create a new DreamFactory project with Claude AI integration')
    .version('0.1.0')
    .argument('[project-name]', 'Project directory name')
    .option('-p, --port <number>', 'DreamFactory port (default: 8080)')
    .option('--admin-email <email>', 'Admin email address')
    .option('--admin-password <password>', 'Admin password')
    .option('--skip-claude', 'Skip Claude Desktop configuration', false)
    .option('--no-demo', 'Skip demo database setup')
    .option('-y, --yes', 'Skip all prompts and use defaults', false)
    .parse();

  const args = program.args;
  const options = program.opts<CLIOptions>();

  try {
    // Welcome message
    console.log('\n' + chalk.cyan.bold('🚀 Create DreamFactory Project') + '\n');

    // Check Docker prerequisites
    await checkDockerPrerequisites();

    // Gather configuration
    const projectName = args[0] || (options.yes ? 'dreamfactory-project' : await promptProjectName());

    // Port handling - check if provided port is available
    let port: number;
    if (options.port) {
      port = parseInt(options.port, 10);
    } else if (options.yes) {
      port = 8080;
    } else {
      port = await promptPort();
    }

    const adminEmail = options.adminEmail || (options.yes ? 'admin@dreamfactory.com' : await promptAdminEmail());

    // Auto-generate password if not provided (zero-friction approach)
    let adminPassword: string;
    if (options.adminPassword) {
      adminPassword = options.adminPassword;
      logger.info('Using provided admin password');
    } else {
      adminPassword = generatePassword(24);
      logger.info('Auto-generated secure admin password (saved to .env)');
    }

    const skipClaude = options.skipClaude || (options.yes ? false : !(await promptClaudeSetup()));
    const includeDemo = options.demo !== false && (options.yes ? true : await promptDemoDatabase());

    // Verify port is available before proceeding
    const portAvailable = await isPortAvailable(port);
    if (!portAvailable) {
      logger.fatal(`Port ${port} is already in use. Please choose a different port or stop the service using it.`);
    }

    // Generate security credentials
    const credentials = generateAllCredentials();

    // Build config object
    const config: Config = {
      projectName,
      projectPath: '',
      port,
      adminEmail,
      adminPassword,
      ...credentials,
      includeDemo,
      skipClaude,
    };

    console.log('');

    // Phase 1: Create project directory and files
    logger.info('Creating project files...');
    config.projectPath = await createProjectDirectory(projectName);

    // Generate Docker files
    await generateDockerCompose(config);
    await copyDockerfile(config.projectPath);
    await copyDockerEntrypoint(config.projectPath);
    await copyNginxConfig(config.projectPath);
    await copyPatches(config.projectPath);

    // Generate .env
    await generateEnvFile(config);

    // Copy MCP daemon
    await copyMcpDaemon(config.projectPath);
    await generateDaemonEnv(config.projectPath, port);

    // Copy .gitignore
    const templatesDir = getTemplatesDir();
    await fs.copy(
      path.join(templatesDir, 'gitignore'),
      path.join(config.projectPath, '.gitignore')
    );

    // Generate README.md
    const readmeTemplate = await fs.readFile(path.join(templatesDir, 'README.md.template'), 'utf-8');
    const readmeContent = renderTemplate(readmeTemplate, {
      PORT: port.toString(),
      ADMIN_EMAIL: adminEmail,
      DEMO_TEXT: includeDemo ? '- ✅ PostgreSQL demo database (Pagila dataset)\n' : '',
      CLAUDE_TEXT: skipClaude ? '' : `
4. **Claude Desktop Integration**
   - Restart Claude Desktop
   - Ask Claude: "Show me the film table schema"
   - The MCP server connects Claude to your database
`,
    });
    await fs.writeFile(path.join(config.projectPath, 'README.md'), readmeContent);

    // Generate SETUP.md
    const setupTemplate = await fs.readFile(path.join(templatesDir, 'SETUP.md.template'), 'utf-8');
    const setupContent = renderTemplate(setupTemplate, {
      PORT: port.toString(),
    });
    await fs.writeFile(path.join(config.projectPath, 'SETUP.md'), setupContent);

    logger.success('Project files created');

    // Phase 2: Build and start Docker
    process.chdir(config.projectPath);
    await buildDockerImages(config.projectPath);
    await startDockerContainers(config.projectPath);
    await waitForDreamFactory(port);

    // Phase 3: Configure DreamFactory
    logger.info('Configuring DreamFactory...');

    const baseUrl = `http://localhost:${port}`;
    const sessionToken = await createAdminSession(baseUrl, adminEmail, adminPassword);

    let serviceId: number | undefined;
    let roleId: number | undefined;

    let mcpServiceName: string | undefined;
    let mcpOAuthClientId = '';
    let mcpOAuthClientSecret = '';

    if (includeDemo) {
      const demoService = await setupDemoDatabase(baseUrl, sessionToken, credentials.postgresPassword);
      serviceId = demoService.id;

      // Try to setup RBAC, but don't fail if it doesn't work
      try {
        const demoRole = await setupDemoRBAC(baseUrl, sessionToken, serviceId);
        roleId = demoRole.id;
      } catch (error: any) {
        logger.warn('RBAC setup skipped - configure manually in the admin interface');
        // Create a basic role without service access
        const { createRole } = await import('./setup/dreamfactory.js');
        const defaultRole = await createRole(baseUrl, sessionToken, {
          name: 'demo_user',
          description: 'Demo role - configure access in admin interface',
        });
        roleId = defaultRole.id;
      }

      // Setup MCP service for the demo database
      try {
        const { setupMcpService } = await import('./setup/mcp.js');
        const mcpService = await setupMcpService(baseUrl, sessionToken, demoService.name);
        mcpServiceName = mcpService.name;
        mcpOAuthClientId = mcpService.config?.oauth_client_id || '';
        mcpOAuthClientSecret = mcpService.config?.oauth_client_secret || '';
      } catch (error: any) {
        logger.warn('MCP service setup failed - continuing without MCP');
        // Fallback to using the database service directly
        mcpServiceName = demoService.name;
      }
    } else {
      // Create a default role without service access
      const { createRole } = await import('./setup/dreamfactory.js');
      const defaultRole = await createRole(baseUrl, sessionToken, {
        name: 'api_user',
        description: 'Default API user role',
      });
      roleId = defaultRole.id;
    }

    // Generate API key
    const apiKey = await generateApiKey(baseUrl, sessionToken, roleId);
    config.apiKey = apiKey;

    // Update .env with API key
    await updateEnvWithApiKey(config.projectPath, apiKey);

    // Phase 4: Configure Claude integrations (if requested)
    if (!skipClaude && mcpOAuthClientId && mcpOAuthClientSecret) {
      // Set up MCP proxy
      const { setupMcpProxy } = await import('./generators/proxy.js');
      await setupMcpProxy(config.projectPath);

      // Configure Claude Desktop
      await configureClaudeDesktop(
        port,
        mcpServiceName || 'demo_db',
        adminEmail,
        adminPassword,
        mcpOAuthClientId,
        mcpOAuthClientSecret,
        config.projectPath
      );

      // Configure Claude Code
      try {
        await configureClaudeCode(
          port,
          mcpServiceName || 'demo_db',
          adminEmail,
          adminPassword,
          mcpOAuthClientId,
          mcpOAuthClientSecret,
          config.projectPath
        );
      } catch (error: any) {
        // Non-fatal if Claude Code config fails
        logger.warn('Claude Code configuration skipped');
      }
    }

    // Success!
    logger.showSuccessMessage(config);

    if (!skipClaude) {
      showClaudeInstructions();
      showClaudeCodeInstructions(config.projectPath);
    }

    // Phase 5: Optional database connection wizard
    if (!options.yes) {
      const { promptConnectDatabase, promptDatabaseConnection } = await import('./prompts.js');
      const shouldConnect = await promptConnectDatabase();

      if (shouldConnect) {
        const { configureDatabaseConnection } = await import('./setup/database.js');
        const dbConfig = await promptDatabaseConnection();

        try {
          await configureDatabaseConnection(
            dbConfig,
            baseUrl,
            adminEmail,
            adminPassword
          );

          logger.info('\n💡 To use this database with Claude:');
          logger.info(`  Update MCP config to use service: ${dbConfig.serviceName}`);
          logger.info(`  Or configure manually in Admin UI → Services`);
        } catch (error: any) {
          logger.warn('Database connection failed - you can configure it later');
          logger.info('See docs/connecting-your-database.md for manual setup');
        }
      }
    }
  } catch (error: any) {
    logger.fatal('Setup failed', error);
  }
}
