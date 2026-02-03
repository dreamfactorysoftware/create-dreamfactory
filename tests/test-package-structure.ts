#!/usr/bin/env tsx

/**
 * Verify package structure is ready for publishing
 */

import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';

console.log(chalk.cyan.bold('\n🧪 Verifying Package Structure\n'));

const projectRoot = process.cwd();

// Required files for npm publishing
const requiredFiles = [
  'package.json',
  'README.md',
  'LICENSE',
  'tsconfig.json',
  '.npmignore',
];

console.log(chalk.yellow('Checking required files...'));
for (const file of requiredFiles) {
  const filePath = path.join(projectRoot, file);
  if (await fs.pathExists(filePath)) {
    console.log(chalk.green(`✓ ${file}`));
  } else {
    console.error(chalk.red(`✗ Missing: ${file}`));
    process.exit(1);
  }
}

// Check dist directory exists and has compiled files
console.log(chalk.yellow('\nChecking compiled dist...'));
const distPath = path.join(projectRoot, 'dist');
if (await fs.pathExists(distPath)) {
  const files = await fs.readdir(distPath);
  if (files.length > 0) {
    console.log(chalk.green(`✓ dist/ contains ${files.length} items`));
  } else {
    console.error(chalk.red('✗ dist/ is empty'));
    process.exit(1);
  }

  // Check for main entry point
  const indexPath = path.join(distPath, 'index.js');
  if (await fs.pathExists(indexPath)) {
    console.log(chalk.green('✓ dist/index.js exists (entry point)'));
  } else {
    console.error(chalk.red('✗ Missing dist/index.js'));
    process.exit(1);
  }
} else {
  console.error(chalk.red('✗ Missing dist/ directory'));
  process.exit(1);
}

// Check templates directory
console.log(chalk.yellow('\nChecking templates...'));
const templatesPath = path.join(projectRoot, 'templates');
if (await fs.pathExists(templatesPath)) {
  console.log(chalk.green('✓ templates/ exists'));

  // Check for key template files
  const requiredTemplates = [
    'docker-compose.yml.template',
    'Dockerfile',
    'docker-entrypoint.sh',
    'README.md.template',
    'SETUP.md.template',
    'gitignore',
  ];

  for (const template of requiredTemplates) {
    const templatePath = path.join(templatesPath, template);
    if (await fs.pathExists(templatePath)) {
      console.log(chalk.green(`  ✓ ${template}`));
    } else {
      console.error(chalk.red(`  ✗ Missing template: ${template}`));
      process.exit(1);
    }
  }

  // Check daemon directory
  const daemonPath = path.join(templatesPath, 'daemon');
  if (await fs.pathExists(daemonPath)) {
    console.log(chalk.green('  ✓ daemon/ directory'));

    // Check daemon has package.json and dist
    const daemonPackage = path.join(daemonPath, 'package.json');
    const daemonDist = path.join(daemonPath, 'dist');

    if (await fs.pathExists(daemonPackage)) {
      console.log(chalk.green('    ✓ daemon/package.json'));
    } else {
      console.error(chalk.red('    ✗ Missing daemon/package.json'));
      process.exit(1);
    }

    if (await fs.pathExists(daemonDist)) {
      console.log(chalk.green('    ✓ daemon/dist/'));
    } else {
      console.error(chalk.red('    ✗ Missing daemon/dist/'));
      process.exit(1);
    }
  } else {
    console.error(chalk.red('  ✗ Missing daemon/ directory'));
    process.exit(1);
  }
} else {
  console.error(chalk.red('✗ Missing templates/ directory'));
  process.exit(1);
}

// Check package.json structure
console.log(chalk.yellow('\nVerifying package.json...'));
const packageJson = await fs.readJson(path.join(projectRoot, 'package.json'));

const requiredFields = ['name', 'version', 'description', 'bin', 'files', 'keywords', 'license'];
for (const field of requiredFields) {
  if (packageJson[field]) {
    console.log(chalk.green(`✓ ${field}: ${typeof packageJson[field] === 'string' ? packageJson[field] : 'present'}`));
  } else {
    console.error(chalk.red(`✗ Missing field: ${field}`));
    process.exit(1);
  }
}

// Verify bin points to dist/index.js
if (packageJson.bin?.['create-dreamfactory'] === './dist/index.js') {
  console.log(chalk.green('✓ bin entry points to ./dist/index.js'));
} else {
  console.error(chalk.red('✗ bin entry incorrect'));
  process.exit(1);
}

// Verify files array includes dist and templates
if (packageJson.files?.includes('dist') && packageJson.files?.includes('templates')) {
  console.log(chalk.green('✓ files array includes dist and templates'));
} else {
  console.error(chalk.red('✗ files array missing dist or templates'));
  process.exit(1);
}

// Check keywords for LLM discoverability
console.log(chalk.yellow('\nVerifying LLM-optimized keywords...'));
const importantKeywords = ['dreamfactory', 'mcp', 'claude', 'ai-agent', 'llm-database', 'database-api'];
const missingKeywords = importantKeywords.filter(kw => !packageJson.keywords?.includes(kw));

if (missingKeywords.length === 0) {
  console.log(chalk.green(`✓ All important keywords present (${packageJson.keywords?.length} total)`));
} else {
  console.warn(chalk.yellow(`⚠ Missing keywords: ${missingKeywords.join(', ')}`));
}

console.log(chalk.green('\n✅ Package structure is valid and ready for publishing!\n'));
