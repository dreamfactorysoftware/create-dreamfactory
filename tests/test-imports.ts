#!/usr/bin/env tsx

/**
 * Test that all imports resolve correctly
 */

import chalk from 'chalk';

console.log(chalk.cyan.bold('\n🧪 Testing Module Imports\n'));

console.log(chalk.yellow('Testing utility imports...'));
await import('../src/utils/security.js');
console.log(chalk.green('✓ security.js'));

await import('../src/utils/logger.js');
console.log(chalk.green('✓ logger.js'));

await import('../src/utils/network.js');
console.log(chalk.green('✓ network.js'));

await import('../src/utils/files.js');
console.log(chalk.green('✓ files.js'));

console.log(chalk.yellow('\nTesting generator imports...'));
await import('../src/generators/env.js');
console.log(chalk.green('✓ env.js'));

await import('../src/generators/docker.js');
console.log(chalk.green('✓ docker.js'));

await import('../src/generators/daemon.js');
console.log(chalk.green('✓ daemon.js'));

await import('../src/generators/claude.js');
console.log(chalk.green('✓ claude.js'));

console.log(chalk.yellow('\nTesting setup imports...'));
await import('../src/setup/docker.js');
console.log(chalk.green('✓ docker.js'));

await import('../src/setup/dreamfactory.js');
console.log(chalk.green('✓ dreamfactory.js'));

await import('../src/setup/demo.js');
console.log(chalk.green('✓ demo.js'));

await import('../src/setup/rbac.js');
console.log(chalk.green('✓ rbac.js'));

console.log(chalk.yellow('\nTesting main modules...'));
await import('../src/prompts.js');
console.log(chalk.green('✓ prompts.js'));

await import('../src/cli.js');
console.log(chalk.green('✓ cli.js'));

console.log(chalk.green('\n✅ All imports resolved successfully!\n'));
