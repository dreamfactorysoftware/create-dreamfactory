#!/usr/bin/env node
/**
 * DreamFactory MCP OAuth Proxy
 *
 * Automatically handles OAuth authentication for DreamFactory MCP,
 * allowing Claude Desktop to connect without browser interaction.
 *
 * Environment variables:
 * - DF_BASE_URL: DreamFactory base URL (default: http://localhost:8080)
 * - DF_INTERNAL_URL: Internal URL for MCP daemon to use (default: http://localhost)
 * - DF_ADMIN_EMAIL: Admin email for OAuth
 * - DF_ADMIN_PASSWORD: Admin password for OAuth
 * - DF_MCP_SERVICE: MCP service name (default: mcp_demo_db)
 * - DF_OAUTH_CLIENT_ID: OAuth client ID
 * - DF_OAUTH_CLIENT_SECRET: OAuth client secret
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { createHash, randomBytes } from 'crypto';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Configuration from environment
const config = {
  baseUrl: process.env.DF_BASE_URL || 'http://localhost:8080',
  internalUrl: process.env.DF_INTERNAL_URL || 'http://localhost',
  adminEmail: process.env.DF_ADMIN_EMAIL || '',
  adminPassword: process.env.DF_ADMIN_PASSWORD || '',
  mcpService: process.env.DF_MCP_SERVICE || 'mcp_demo_db',
  clientId: process.env.DF_OAUTH_CLIENT_ID || '',
  clientSecret: process.env.DF_OAUTH_CLIENT_SECRET || '',
};

// Token cache file
const TOKEN_CACHE_FILE = join(__dirname, '.token-cache.json');

// Token cache in memory
let tokenCache = loadTokenCache();

/**
 * Load cached token from disk
 */
function loadTokenCache() {
  try {
    if (existsSync(TOKEN_CACHE_FILE)) {
      const data = readFileSync(TOKEN_CACHE_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    // Ignore errors, will re-authenticate
  }
  return { access_token: null, expires_at: 0 };
}

/**
 * Save token cache to disk
 */
function saveTokenCache(token, expiresIn) {
  const expiresAt = Date.now() + (expiresIn * 1000);
  tokenCache = { access_token: token, expires_at: expiresAt };
  try {
    writeFileSync(TOKEN_CACHE_FILE, JSON.stringify(tokenCache), 'utf8');
  } catch (e) {
    console.error('Warning: Could not save token cache:', e.message);
  }
}

/**
 * Generate PKCE challenge
 */
function generatePKCE() {
  const verifier = randomBytes(96).toString('base64url').substring(0, 128);
  const hash = createHash('sha256').update(verifier).digest();
  const challenge = hash.toString('base64url').replace(/=/g, '');
  return { verifier, challenge };
}

/**
 * Get or refresh OAuth access token
 */
async function getAccessToken() {
  // Check if cached token is still valid (with 5 minute buffer)
  if (tokenCache.access_token && tokenCache.expires_at > Date.now() + 300000) {
    return tokenCache.access_token;
  }

  // Need to authenticate
  console.error('[Proxy] Authenticating with DreamFactory...');

  // Step 1: Admin login
  const loginResponse = await fetch(`${config.baseUrl}/api/v2/system/admin/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: config.adminEmail,
      password: config.adminPassword
    })
  });

  if (!loginResponse.ok) {
    throw new Error(`Login failed: ${await loginResponse.text()}`);
  }

  const { session_token } = await loginResponse.json();

  // Step 2: Generate PKCE
  const { verifier, challenge } = generatePKCE();

  // Step 3: Get authorization code
  const authorizeParams = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: 'http://localhost/callback',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state: 'proxy',
    scope: 'mcp:tools mcp:resources mcp:prompts',
  });

  const authorizeResponse = await fetch(
    `${config.baseUrl}/mcp/${config.mcpService}/authorize?${authorizeParams}`,
    {
      headers: { 'X-DreamFactory-Session-Token': session_token },
      redirect: 'manual'
    }
  );

  const location = authorizeResponse.headers.get('Location') || '';
  const codeMatch = location.match(/code=([^&]+)/);

  if (!codeMatch) {
    throw new Error('Failed to get authorization code');
  }

  const authCode = codeMatch[1];

  // Step 4: Exchange for access token
  const tokenParams = new URLSearchParams({
    grant_type: 'authorization_code',
    code: authCode,
    redirect_uri: 'http://localhost/callback',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code_verifier: verifier,
  });

  const tokenResponse = await fetch(
    `${config.baseUrl}/mcp/${config.mcpService}/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenParams.toString()
    }
  );

  if (!tokenResponse.ok) {
    throw new Error(`Token exchange failed: ${await tokenResponse.text()}`);
  }

  const tokenData = await tokenResponse.json();
  saveTokenCache(tokenData.access_token, tokenData.expires_in || 3600);

  console.error('[Proxy] Authentication successful');
  return tokenData.access_token;
}

/**
 * Proxy MCP request to DreamFactory
 */
async function proxyMCPRequest(method, params, sessionId) {
  const accessToken = await getAccessToken();

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`,
    'Host': 'localhost', // Override to prevent port from being included in PHP's getHttpHost()
  };

  if (sessionId) {
    headers['mcp-session-id'] = sessionId;
  }

  const response = await fetch(`${config.baseUrl}/mcp/${config.mcpService}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params: params || {}
    })
  });

  const responseText = await response.text();

  // Handle SSE format
  if (responseText.includes('data:')) {
    for (const line of responseText.split('\n')) {
      if (line.startsWith('data:')) {
        const data = JSON.parse(line.substring(5).trim());
        const newSessionId = response.headers.get('mcp-session-id');
        return { data, sessionId: newSessionId || sessionId };
      }
    }
  }

  const data = JSON.parse(responseText);
  const newSessionId = response.headers.get('mcp-session-id');
  return { data, sessionId: newSessionId || sessionId };
}

// Create MCP server
const server = new Server(
  {
    name: 'dreamfactory-proxy',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {},
    },
  }
);

// Track session ID
let mcpSessionId = null;

/**
 * Ensure MCP session is initialized
 */
async function ensureSession() {
  if (!mcpSessionId) {
    const { data, sessionId } = await proxyMCPRequest('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'dreamfactory-proxy', version: '1.0.0' }
    });
    mcpSessionId = sessionId;
  }
}

// Tools list handler
server.setRequestHandler(ListToolsRequestSchema, async () => {
  await ensureSession();
  const { data } = await proxyMCPRequest('tools/list', {}, mcpSessionId);
  return data.result;
});

// Tools call handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  await ensureSession();
  const { data } = await proxyMCPRequest('tools/call', request.params, mcpSessionId);
  return data.result;
});

// Resources list handler
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  await ensureSession();
  const { data } = await proxyMCPRequest('resources/list', {}, mcpSessionId);
  return data.result;
});

// Resources read handler
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  await ensureSession();
  const { data } = await proxyMCPRequest('resources/read', request.params, mcpSessionId);
  return data.result;
});

// Prompts list handler
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  await ensureSession();
  const { data } = await proxyMCPRequest('prompts/list', {}, mcpSessionId);
  return data.result;
});

// Prompts get handler
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  await ensureSession();
  const { data } = await proxyMCPRequest('prompts/get', request.params, mcpSessionId);
  return data.result;
});

// Start server
async function main() {
  // Validate configuration
  if (!config.adminEmail || !config.adminPassword || !config.clientId || !config.clientSecret) {
    console.error('Error: Missing required environment variables');
    console.error('Required: DF_ADMIN_EMAIL, DF_ADMIN_PASSWORD, DF_OAUTH_CLIENT_ID, DF_OAUTH_CLIENT_SECRET');
    process.exit(1);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[Proxy] DreamFactory MCP Proxy started');
}

main().catch((error) => {
  console.error('[Proxy] Fatal error:', error);
  process.exit(1);
});
