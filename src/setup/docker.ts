import { execa } from 'execa';
import ora from 'ora';
import { waitForService } from '../utils/network.js';
import * as logger from '../utils/logger.js';

/**
 * Check if we should use 'docker compose' or 'docker-compose'
 */
async function getDockerComposeCommand(): Promise<string[]> {
  try {
    await execa('docker', ['compose', 'version']);
    return ['docker', 'compose'];
  } catch {
    return ['docker-compose'];
  }
}

/**
 * Build Docker images
 */
export async function buildDockerImages(projectPath: string): Promise<void> {
  const spinner = ora('Building DreamFactory Docker image...').start();

  try {
    const [cmd, ...args] = await getDockerComposeCommand();

    // Update spinner text periodically to show progress
    const progressInterval = setInterval(() => {
      const dots = '.'.repeat((Date.now() / 500) % 4);
      spinner.text = `Building DreamFactory Docker image${dots}`;
    }, 500);

    await execa(cmd, [...args, 'build'], {
      cwd: projectPath,
      stdio: 'pipe',
      timeout: 600000, // 10 minute timeout
    });

    clearInterval(progressInterval);
    spinner.succeed('Docker image built successfully');
  } catch (error: any) {
    spinner.fail('Docker build failed');
    throw new Error(`Docker build error: ${error.message}`);
  }
}

/**
 * Start Docker containers
 */
export async function startDockerContainers(projectPath: string): Promise<void> {
  const spinner = ora('Starting Docker containers...').start();

  try {
    const [cmd, ...args] = await getDockerComposeCommand();

    spinner.text = 'Starting PostgreSQL, Redis, and DreamFactory containers...';
    await execa(cmd, [...args, 'up', '-d'], {
      cwd: projectPath,
      stdio: 'pipe',
    });

    spinner.succeed('Docker containers started');
  } catch (error: any) {
    spinner.fail('Failed to start containers');
    throw new Error(`Docker start error: ${error.message}`);
  }
}

/**
 * Wait for DreamFactory to be ready
 */
export async function waitForDreamFactory(port: number): Promise<void> {
  const spinner = ora('Waiting for DreamFactory to be ready...').start();
  const url = `http://localhost:${port}/api/v2/system/environment`;

  // Add progress feedback
  const progressInterval = setInterval(() => {
    const dots = '.'.repeat((Date.now() / 500) % 4);
    spinner.text = `Waiting for DreamFactory to be ready${dots}`;
  }, 500);

  try {
    await waitForService(url, 60, 2000); // 120 seconds max (2 minutes)
    clearInterval(progressInterval);
    spinner.succeed('DreamFactory is ready');
  } catch (error) {
    clearInterval(progressInterval);
    spinner.fail('DreamFactory startup timeout');
    logger.error('DreamFactory did not start within the expected time');
    logger.info('Check logs with: docker-compose logs web');
    throw error;
  }
}

/**
 * Stop Docker containers
 */
export async function stopDockerContainers(projectPath: string): Promise<void> {
  try {
    const [cmd, ...args] = await getDockerComposeCommand();
    await execa(cmd, [...args, 'down'], {
      cwd: projectPath,
      stdio: 'pipe',
    });
    logger.success('Docker containers stopped');
  } catch (error: any) {
    logger.error(`Failed to stop containers: ${error.message}`);
  }
}

/**
 * Show Docker logs
 */
export async function showDockerLogs(projectPath: string, service: string = 'web'): Promise<void> {
  try {
    const [cmd, ...args] = await getDockerComposeCommand();
    const result = await execa(cmd, [...args, 'logs', '--tail=50', service], {
      cwd: projectPath,
    });
    console.log(result.stdout);
  } catch (error: any) {
    logger.error(`Failed to retrieve logs: ${error.message}`);
  }
}
