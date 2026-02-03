import fs from 'fs-extra';
import path from 'path';
import type { Config } from '../types/index.js';
import { renderTemplate, getTemplatesDir } from '../utils/files.js';

/**
 * Generate docker-compose.yml file
 */
export async function generateDockerCompose(config: Config): Promise<void> {
  const templatesDir = getTemplatesDir();
  const templatePath = path.join(templatesDir, 'docker-compose.yml.template');

  const template = await fs.readFile(templatePath, 'utf-8');

  const vars = {
    PORT: config.port.toString(),
    POSTGRES_PASSWORD: config.postgresPassword,
    ADMIN_EMAIL: config.adminEmail,
    ADMIN_PASSWORD: config.adminPassword,
    APP_KEY: config.appKey,
  };

  let rendered = renderTemplate(template, vars);

  // Remove demo_db service if not included
  if (!config.includeDemo) {
    rendered = removeDemoService(rendered);
  }

  const outputPath = path.join(config.projectPath, 'docker-compose.yml');
  await fs.writeFile(outputPath, rendered, 'utf-8');
}

/**
 * Remove the demo_db service from docker-compose content
 */
function removeDemoService(content: string): string {
  // Remove demo_db service block
  const lines = content.split('\n');
  const filtered: string[] = [];
  let inDemoBlock = false;
  let demoIndent = 0;

  for (const line of lines) {
    if (line.trim().startsWith('demo_db:')) {
      inDemoBlock = true;
      demoIndent = line.search(/\S/); // Get indentation level
      continue;
    }

    if (inDemoBlock) {
      const currentIndent = line.search(/\S/);

      // If we're back to the same or less indentation, we've left the demo_db block
      if (line.trim() !== '' && currentIndent <= demoIndent) {
        inDemoBlock = false;
      } else {
        continue; // Skip lines in demo_db block
      }
    }

    filtered.push(line);
  }

  return filtered.join('\n');
}

/**
 * Copy Dockerfile to project
 */
export async function copyDockerfile(projectPath: string): Promise<void> {
  const templatesDir = getTemplatesDir();
  const dockerfilePath = path.join(templatesDir, 'Dockerfile');
  const destPath = path.join(projectPath, 'Dockerfile');

  await fs.copy(dockerfilePath, destPath);
}

/**
 * Copy docker-entrypoint.sh to project
 */
export async function copyDockerEntrypoint(projectPath: string): Promise<void> {
  const templatesDir = getTemplatesDir();
  const entrypointPath = path.join(templatesDir, 'docker-entrypoint.sh');
  const destPath = path.join(projectPath, 'docker-entrypoint.sh');

  await fs.copy(entrypointPath, destPath);

  // Make executable
  await fs.chmod(destPath, 0o755);
}

/**
 * Copy dreamfactory.conf (nginx config) to project
 */
export async function copyNginxConfig(projectPath: string): Promise<void> {
  const templatesDir = getTemplatesDir();
  const configPath = path.join(templatesDir, 'dreamfactory.conf');
  const destPath = path.join(projectPath, 'dreamfactory.conf');

  await fs.copy(configPath, destPath);
}

/**
 * Copy patches directory to project
 */
export async function copyPatches(projectPath: string): Promise<void> {
  const templatesDir = getTemplatesDir();
  const patchesPath = path.join(templatesDir, 'patches');
  const destPath = path.join(projectPath, 'patches');

  await fs.copy(patchesPath, destPath);
}
