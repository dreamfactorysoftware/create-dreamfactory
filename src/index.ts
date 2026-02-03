#!/usr/bin/env node

/**
 * @dreamfactory/create
 *
 * Zero-friction DreamFactory setup with Claude AI integration
 *
 * Usage:
 *   npx @dreamfactory/create my-project
 *   npm create @dreamfactory my-project
 */

import { cli } from './cli.js';

cli().catch((error) => {
  console.error('Unexpected error:', error.message);
  process.exit(1);
});
