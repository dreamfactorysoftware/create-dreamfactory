import fetch from 'node-fetch';
import type {
  DreamFactorySessionResponse,
  DreamFactoryService,
  DreamFactoryRole,
  DreamFactoryApp,
} from '../types/index.js';
import * as logger from '../utils/logger.js';

/**
 * Create an admin session
 */
export async function createAdminSession(
  baseUrl: string,
  email: string,
  password: string
): Promise<string> {
  const url = `${baseUrl}/api/v2/system/admin/session`;

  // Retry logic with exponential backoff
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Authentication failed: ${error}`);
      }

      const data = (await response.json()) as DreamFactorySessionResponse;
      return data.session_token;
    } catch (error: any) {
      lastError = error;

      if (attempt < 4) {
        // Wait before retrying (exponential backoff: 2s, 4s, 8s, 16s)
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt + 1) * 1000));
      }
    }
  }

  throw new Error(`Failed to create admin session after 5 attempts: ${lastError?.message}`);
}

/**
 * Check if a service exists
 */
export async function getService(
  baseUrl: string,
  sessionToken: string,
  serviceName: string
): Promise<DreamFactoryService | null> {
  try {
    const url = `${baseUrl}/api/v2/system/service?filter=name=${encodeURIComponent(serviceName)}`;
    const response = await fetch(url, {
      headers: {
        'X-DreamFactory-Session-Token': sessionToken,
      },
    });

    if (!response.ok) {
      return null;
    }

    const result = await response.json() as any;
    if (result.resource && result.resource.length > 0) {
      return result.resource[0] as DreamFactoryService;
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Create a generic service (database, MCP, etc.)
 */
export async function createService(
  baseUrl: string,
  sessionToken: string,
  serviceConfig: {
    name: string;
    label: string;
    description: string;
    type: string;
    config?: Record<string, any>;
  }
): Promise<DreamFactoryService> {
  const url = `${baseUrl}/api/v2/system/service`;

  const payload: any = {
    name: serviceConfig.name,
    label: serviceConfig.label,
    description: serviceConfig.description,
    is_active: true,
    type: serviceConfig.type,
  };

  if (serviceConfig.config) {
    payload.config = serviceConfig.config;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DreamFactory-Session-Token': sessionToken,
    },
    body: JSON.stringify({
      resource: [payload],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create service: ${error}`);
  }

  const result = await response.json() as any;
  const createdId = result.resource[0].id;

  // Fetch the full service object since create only returns ID
  const getUrl = `${baseUrl}/api/v2/system/service/${createdId}`;
  const getResponse = await fetch(getUrl, {
    headers: {
      'X-DreamFactory-Session-Token': sessionToken,
    },
  });

  if (!getResponse.ok) {
    throw new Error('Failed to fetch created service');
  }

  return (await getResponse.json()) as DreamFactoryService;
}

/**
 * Create a database service (backward compatibility wrapper)
 */
export async function createDatabaseService(
  baseUrl: string,
  sessionToken: string,
  serviceConfig: {
    name: string;
    label: string;
    description: string;
    type: string;
    config: Record<string, any>;
  }
): Promise<DreamFactoryService> {
  return createService(baseUrl, sessionToken, serviceConfig);
}

/**
 * Create a role or get existing one
 */
export async function createRole(
  baseUrl: string,
  sessionToken: string,
  roleData: {
    name: string;
    description: string;
  }
): Promise<DreamFactoryRole> {
  // First check if role already exists
  const checkUrl = `${baseUrl}/api/v2/system/role?filter=name%3D${encodeURIComponent(roleData.name)}`;
  const checkResponse = await fetch(checkUrl, {
    headers: {
      'X-DreamFactory-Session-Token': sessionToken,
    },
  });

  if (checkResponse.ok) {
    const existing = await checkResponse.json() as any;
    if (existing.resource && existing.resource.length > 0) {
      return existing.resource[0] as DreamFactoryRole;
    }
  }

  // Role doesn't exist, create it
  const url = `${baseUrl}/api/v2/system/role`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DreamFactory-Session-Token': sessionToken,
    },
    body: JSON.stringify({
      resource: [
        {
          name: roleData.name,
          description: roleData.description,
          is_active: true,
        },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create role: ${error}`);
  }

  const result = await response.json() as any;
  return result.resource[0] as DreamFactoryRole;
}

/**
 * Create an app with API key
 */
export async function createApp(
  baseUrl: string,
  sessionToken: string,
  appData: {
    name: string;
    description: string;
    roleId: number;
  }
): Promise<DreamFactoryApp> {
  const url = `${baseUrl}/api/v2/system/app`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-DreamFactory-Session-Token': sessionToken,
    },
    body: JSON.stringify({
      resource: [
        {
          name: appData.name,
          description: appData.description,
          is_active: true,
          type: 0, // No storage
          role_id: appData.roleId,
        },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create app: ${error}`);
  }

  const result = await response.json() as any;
  const createdApp = result.resource[0] as DreamFactoryApp;

  // DreamFactory doesn't return the API key in the create response
  // We need to retrieve it with a GET request
  const getResponse = await fetch(`${baseUrl}/api/v2/system/app/${createdApp.id}`, {
    headers: {
      'X-DreamFactory-Session-Token': sessionToken,
    },
  });

  if (!getResponse.ok) {
    const error = await getResponse.text();
    throw new Error(`Failed to retrieve app details: ${error}`);
  }

  const appWithKey = await getResponse.json() as DreamFactoryApp;
  return appWithKey;
}

/**
 * Test database connection
 */
export async function testDatabaseConnection(
  baseUrl: string,
  sessionToken: string,
  serviceName: string
): Promise<boolean> {
  try {
    const url = `${baseUrl}/api/v2/${serviceName}/_schema`;
    const response = await fetch(url, {
      headers: {
        'X-DreamFactory-Session-Token': sessionToken,
      },
    });

    return response.ok;
  } catch {
    return false;
  }
}
