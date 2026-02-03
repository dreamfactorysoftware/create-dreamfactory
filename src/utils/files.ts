import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import type { TemplateVars } from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Get the templates directory path
 */
export function getTemplatesDir(): string {
  // In development: src/utils -> templates
  // In production: dist/utils -> templates
  const projectRoot = path.resolve(__dirname, '../..');
  return path.join(projectRoot, 'templates');
}

/**
 * Create a project directory, optionally removing existing one
 * @param name Project directory name
 * @param overwrite Whether to overwrite existing directory
 * @returns Full path to created directory
 */
export async function createProjectDirectory(name: string, overwrite: boolean = false): Promise<string> {
  const projectPath = path.join(process.cwd(), name);

  if (await fs.pathExists(projectPath)) {
    if (!overwrite) {
      throw new Error(`Directory ${name} already exists. Use a different name or remove the existing directory.`);
    }
    await fs.remove(projectPath);
  }

  await fs.ensureDir(projectPath);
  return projectPath;
}

/**
 * Render a template file with variable substitution
 * @param templateContent Template content
 * @param vars Variables to substitute
 * @returns Rendered content
 */
export function renderTemplate(templateContent: string, vars: TemplateVars): string {
  let rendered = templateContent;

  for (const [key, value] of Object.entries(vars)) {
    const regex = new RegExp(`{{${key}}}`, 'g');
    rendered = rendered.replace(regex, String(value));
  }

  return rendered;
}

/**
 * Copy a template file to the destination, optionally rendering it
 * @param templateName Template filename (without .template extension)
 * @param destPath Destination path
 * @param vars Optional variables for rendering
 */
export async function copyTemplate(
  templateName: string,
  destPath: string,
  vars?: TemplateVars
): Promise<void> {
  const templatesDir = getTemplatesDir();
  const templatePath = path.join(templatesDir, `${templateName}.template`);

  let content = await fs.readFile(templatePath, 'utf-8');

  if (vars) {
    content = renderTemplate(content, vars);
  }

  await fs.writeFile(destPath, content, 'utf-8');
}

/**
 * Copy a directory recursively
 * @param srcDir Source directory
 * @param destDir Destination directory
 * @param filter Optional filter function to exclude files
 */
export async function copyDirectory(
  srcDir: string,
  destDir: string,
  filter?: (src: string) => boolean
): Promise<void> {
  await fs.copy(srcDir, destDir, {
    filter: filter || (() => true),
    overwrite: true,
  });
}

/**
 * Write content to a file with specific permissions
 * @param filePath File path
 * @param content Content to write
 * @param mode File permissions (default: 0o644)
 */
export async function writeFileWithPermissions(
  filePath: string,
  content: string,
  mode: number = 0o644
): Promise<void> {
  await fs.writeFile(filePath, content, { mode });
}

/**
 * Ensure a directory exists and is writable
 * @param dirPath Directory path
 */
export async function ensureWritableDir(dirPath: string): Promise<void> {
  await fs.ensureDir(dirPath);
  await fs.access(dirPath, fs.constants.W_OK);
}
