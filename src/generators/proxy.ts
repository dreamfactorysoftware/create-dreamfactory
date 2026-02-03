import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import ora from 'ora';
import { execa } from 'execa';
import * as logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Copy MCP proxy files to project and install dependencies
 */
export async function setupMcpProxy(projectPath: string): Promise<void> {
  const spinner = ora('Setting up MCP proxy...').start();

  try {
    const proxyDir = path.join(projectPath, 'mcp-proxy');
    const templateDir = path.join(__dirname, '../../templates/mcp-proxy');

    // Copy proxy files
    await fs.copy(templateDir, proxyDir);

    spinner.text = 'Installing MCP proxy dependencies...';

    // Install dependencies
    await execa('npm', ['install', '--production'], {
      cwd: proxyDir,
      stdio: 'ignore',
    });

    spinner.succeed('MCP proxy ready');
  } catch (error: any) {
    spinner.fail('Failed to set up MCP proxy');
    throw new Error(`MCP proxy setup error: ${error.message}`);
  }
}
