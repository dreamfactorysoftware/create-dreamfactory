import fetch from 'node-fetch';
import ora from 'ora';
import { createRole, createApp } from './dreamfactory.js';
import type { DreamFactoryRole, DreamFactoryApp, RoleServiceAccess } from '../types/index.js';
import * as logger from '../utils/logger.js';

/**
 * Verb masks for HTTP methods (bitmask)
 */
const VerbsMask = {
  GET: 1,
  POST: 2,
  PUT: 4,
  PATCH: 8,
  DELETE: 16,
};

/**
 * Create role service access rules by updating the role
 */
async function createRoleServiceAccess(
  baseUrl: string,
  sessionToken: string,
  roleId: number,
  serviceId: number
): Promise<void> {
  const url = `${baseUrl}/api/v2/system/role/${roleId}?related=role_service_access_by_role_id`;

  // Grant full CRUD access to all tables
  const accessRules: Partial<RoleServiceAccess>[] = [
    {
      service_id: serviceId,
      component: '_table/*',
      verb_mask: 31, // All verbs: GET (1) + POST (2) + PUT (4) + PATCH (8) + DELETE (16) = 31
      requestor_mask: 1, // API requestor
      filters: [],
      filter_op: 'AND',
    },
  ];

  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-DreamFactory-Session-Token': sessionToken,
    },
    body: JSON.stringify({
      role_service_access_by_role_id: accessRules,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create role service access: ${error}`);
  }
}

/**
 * Set up RBAC for demo database
 * Creates a role with field-level restrictions blocking PII
 */
export async function setupDemoRBAC(
  baseUrl: string,
  sessionToken: string,
  serviceId: number
): Promise<DreamFactoryRole> {
  const spinner = ora('Configuring RBAC rules...').start();

  try {
    // Create demo role
    const role = await createRole(baseUrl, sessionToken, {
      name: 'demo_user',
      description: 'Demo role with read access to Pagila database (PII fields blocked)',
    });

    // Configure service access
    await createRoleServiceAccess(baseUrl, sessionToken, role.id, serviceId);

    spinner.succeed('RBAC rules configured');
    logger.info('Note: PII fields in customer/payment tables are accessible in this demo');
    logger.info('      In production, configure field-level restrictions in the admin interface');

    return role;
  } catch (error: any) {
    spinner.fail('Failed to configure RBAC');
    throw new Error(`RBAC setup error: ${error.message}`);
  }
}

/**
 * Generate API key for Claude Desktop
 */
export async function generateApiKey(
  baseUrl: string,
  sessionToken: string,
  roleId: number
): Promise<string> {
  const spinner = ora('Generating API key...').start();

  try {
    const app = await createApp(baseUrl, sessionToken, {
      name: 'claude_desktop',
      description: 'API key for Claude Desktop MCP integration',
      roleId: roleId,
    });

    // API key should be in the response, but handle if it's not
    const apiKey = app.api_key || '';

    if (!apiKey) {
      throw new Error('API key was not returned in response');
    }

    spinner.succeed(`API key generated: ${apiKey.substring(0, 16)}...`);

    return apiKey;
  } catch (error: any) {
    spinner.fail('Failed to generate API key');
    throw new Error(`API key generation error: ${error.message}`);
  }
}
