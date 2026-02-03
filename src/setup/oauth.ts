import { randomBytes, createHash } from 'crypto';
import ora from 'ora';
import * as logger from '../utils/logger.js';

/**
 * Generate PKCE code verifier and challenge
 */
function generatePKCE(): { verifier: string; challenge: string } {
  // Generate 128-character verifier
  const verifier = randomBytes(96).toString('base64url').substring(0, 128);

  // Create SHA256 challenge
  const hash = createHash('sha256').update(verifier).digest();
  const challenge = hash.toString('base64url').replace(/=/g, '');

  return { verifier, challenge };
}

/**
 * Complete OAuth flow programmatically using admin session
 * Returns access token for MCP protocol
 */
export async function getOAuthAccessToken(
  baseUrl: string,
  sessionToken: string,
  mcpServiceName: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const spinner = ora('Obtaining OAuth access token...').start();

  try {
    // Step 1: Generate PKCE
    const { verifier, challenge } = generatePKCE();

    // Step 2: Authorize (auto-approved via session token header)
    const authorizeParams = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: 'http://localhost/callback',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state: 'quickstart',
      scope: 'mcp:tools mcp:resources mcp:prompts',
    });

    const authorizeUrl = `${baseUrl}/mcp/${mcpServiceName}/authorize?${authorizeParams}`;
    const authorizeResponse = await fetch(authorizeUrl, {
      headers: {
        'X-DreamFactory-Session-Token': sessionToken,
      },
      redirect: 'manual', // Don't follow redirects
    });

    // Extract auth code from redirect Location header
    const location = authorizeResponse.headers.get('Location') || '';
    const codeMatch = location.match(/code=([^&]+)/);

    if (!codeMatch) {
      throw new Error('Failed to get authorization code from OAuth flow');
    }

    const authCode = codeMatch[1];

    // Step 3: Exchange code for access token
    const tokenParams = new URLSearchParams({
      grant_type: 'authorization_code',
      code: authCode,
      redirect_uri: 'http://localhost/callback',
      client_id: clientId,
      client_secret: clientSecret,
      code_verifier: verifier,
    });

    const tokenResponse = await fetch(`${baseUrl}/mcp/${mcpServiceName}/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams.toString(),
    });

    if (!tokenResponse.ok) {
      const error = await tokenResponse.text();
      throw new Error(`Token exchange failed: ${error}`);
    }

    const tokenData = await tokenResponse.json() as any;
    const accessToken = tokenData.access_token;

    spinner.succeed('OAuth access token obtained');
    return accessToken;

  } catch (error: any) {
    spinner.fail('Failed to obtain OAuth access token');
    throw error;
  }
}
