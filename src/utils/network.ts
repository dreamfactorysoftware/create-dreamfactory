import { exec } from 'child_process';
import { promisify } from 'util';
import fetch from 'node-fetch';

const execAsync = promisify(exec);

/**
 * Check if a port is available
 * @param port Port number to check
 * @returns true if port is available
 */
export async function isPortAvailable(port: number): Promise<boolean> {
  try {
    // Try different commands based on platform
    const platform = process.platform;

    if (platform === 'win32') {
      const { stdout } = await execAsync(`netstat -ano | findstr :${port}`);
      return stdout.trim() === '';
    } else {
      // Unix-like systems (macOS, Linux)
      const { stdout } = await execAsync(`lsof -i :${port} || netstat -an | grep ${port}`);
      return stdout.trim() === '';
    }
  } catch (error) {
    // If command fails, assume port is available
    return true;
  }
}

/**
 * Find the next available port starting from the given port
 * @param startPort Port to start checking from
 * @param maxAttempts Maximum number of ports to try
 * @returns Next available port number
 */
export async function getNextAvailablePort(startPort: number, maxAttempts: number = 10): Promise<number> {
  for (let i = 0; i < maxAttempts; i++) {
    const port = startPort + i;
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found between ${startPort} and ${startPort + maxAttempts - 1}`);
}

/**
 * Wait for a service to become available by polling a URL
 * @param url URL to poll
 * @param maxAttempts Maximum number of attempts
 * @param interval Interval between attempts in milliseconds
 * @returns Promise that resolves when service is available
 */
export async function waitForService(
  url: string,
  maxAttempts: number = 30,
  interval: number = 2000
): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(5000), // 5 second timeout per request
      });

      if (response.ok || response.status === 401 || response.status === 403) {
        // Service is up (even if auth fails)
        return;
      }
    } catch (err) {
      // Service not ready, continue waiting
    }

    if (i < maxAttempts - 1) {
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }

  throw new Error(`Service at ${url} did not become ready after ${maxAttempts} attempts`);
}

/**
 * Check if Docker is installed and running
 * @returns true if Docker is available
 */
export async function isDockerAvailable(): Promise<boolean> {
  try {
    await execAsync('docker --version');
    await execAsync('docker ps');
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Check if docker-compose is installed
 * @returns true if docker-compose is available
 */
export async function isDockerComposeAvailable(): Promise<boolean> {
  try {
    await execAsync('docker-compose --version');
    return true;
  } catch (error) {
    // Try the new docker compose (without hyphen)
    try {
      await execAsync('docker compose version');
      return true;
    } catch {
      return false;
    }
  }
}
