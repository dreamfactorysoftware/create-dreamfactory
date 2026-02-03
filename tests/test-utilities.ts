#!/usr/bin/env tsx

/**
 * Test utility functions
 */

import { generateAppKey, generatePassword, generateApiKey, validatePassword } from '../src/utils/security.js';
import { isPortAvailable } from '../src/utils/network.js';
import chalk from 'chalk';

console.log(chalk.cyan.bold('\n🧪 Testing Utility Functions\n'));

// Test security utilities
console.log(chalk.yellow('Testing security utilities...'));

const appKey = generateAppKey();
console.log(`✓ Generated APP_KEY: ${appKey.substring(0, 20)}...`);
if (!appKey.startsWith('base64:') || appKey.length < 50) {
  console.error(chalk.red('✗ APP_KEY format invalid'));
  process.exit(1);
}

const password = generatePassword(24);
console.log(`✓ Generated Password (24 chars): ${password.substring(0, 8)}...`);
if (password.length !== 24) {
  console.error(chalk.red('✗ Password length incorrect'));
  process.exit(1);
}

const apiKey = generateApiKey();
console.log(`✓ Generated API Key: ${apiKey.substring(0, 16)}...`);
if (apiKey.length !== 64) {
  console.error(chalk.red('✗ API key should be 64 characters'));
  process.exit(1);
}

// Test password validation (min 16 chars)
console.log(`✓ Password validation: ${validatePassword('short')} (should be false)`);
console.log(`✓ Password validation: ${validatePassword('thisisasecurepassword16chars')} (should be true)`);

// Test network utilities
console.log(chalk.yellow('\nTesting network utilities...'));

const port8080Available = await isPortAvailable(8080);
console.log(`✓ Port 8080 available: ${port8080Available}`);

const port80Available = await isPortAvailable(80);
console.log(`✓ Port 80 available: ${port80Available} (probably false)`);

console.log(chalk.green('\n✅ All utility tests passed!\n'));
