import chalk from 'chalk';
import type { Config } from '../types/index.js';

/**
 * Log an info message
 */
export function info(message: string): void {
  console.log(chalk.cyan('ℹ'), message);
}

/**
 * Log a success message
 */
export function success(message: string): void {
  console.log(chalk.green('✓'), message);
}

/**
 * Log an error message
 */
export function error(message: string): void {
  console.error(chalk.red('✗'), message);
}

/**
 * Log a warning message
 */
export function warn(message: string): void {
  console.warn(chalk.yellow('⚠'), message);
}

/**
 * Display the success message after setup completes
 */
export function showSuccessMessage(config: Config): void {
  console.log('\n' + chalk.green.bold('🎉 DreamFactory is ready!') + '\n');

  console.log(chalk.cyan('Access DreamFactory:'));
  console.log(`  URL: ${chalk.white(`http://localhost:${config.port}`)}`);
  console.log(`  Admin: ${chalk.white(config.adminEmail)}`);
  console.log(`  Password: ${chalk.dim('(auto-generated, see .env file)')}\n`);

  if (config.includeDemo) {
    console.log(chalk.cyan('Demo Database:'));
    console.log(`  Service: ${chalk.white('demo_db')}`);
    console.log(`  Dataset: ${chalk.white('Pagila (DVD rental store)')}`);
    console.log(`  API: ${chalk.white(`http://localhost:${config.port}/api/v2/demo_db`)}\n`);
  }

  if (!config.skipClaude) {
    console.log(chalk.cyan('Claude Desktop:'));
    console.log(`  Server: ${chalk.white('dreamfactory-demo')}\n`);
  }

  console.log(chalk.cyan('Next Steps:'));
  console.log(`  1. Open ${chalk.white(`http://localhost:${config.port}`)} to explore the admin interface`);
  if (!config.skipClaude) {
    console.log('  2. Restart Claude Desktop to enable MCP integration');
    console.log('  3. Try asking Claude: "Show me the film table schema"');
  }
  console.log(`  ${!config.skipClaude ? '4' : '2'}. See ${chalk.white('SETUP.md')} for example queries\n`);

  showCommercialUpgrade();
}

/**
 * Display commercial upgrade messaging
 */
function showCommercialUpgrade(): void {
  console.log(chalk.gray('─'.repeat(70)));
  console.log(chalk.cyan.bold('Upgrade to DreamFactory Commercial for:'));
  console.log('  • 20+ additional connectors (Oracle, SQL Server, SAP, Salesforce)');
  console.log('  • Active Directory / LDAP / SSO integration');
  console.log('  • Advanced RBAC with field-level encryption');
  console.log('  • Professional support and SLA\n');
  console.log(`  Learn more: ${chalk.white('https://www.dreamfactory.com/commercial')}`);
  console.log(`  Free trial: ${chalk.white('https://www.dreamfactory.com/trial')}`);
  console.log(chalk.gray('─'.repeat(70)) + '\n');
}

/**
 * Display an error and exit
 */
export function fatal(message: string, err?: Error): never {
  error(message);
  if (err) {
    console.error(chalk.dim(err.message));
    if (err.stack) {
      console.error(chalk.dim(err.stack));
    }
  }
  process.exit(1);
}
