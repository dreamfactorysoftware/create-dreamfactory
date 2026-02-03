/**
 * Configuration interface for the DreamFactory setup
 */
export interface Config {
  projectName: string;
  projectPath: string;
  port: number;
  adminEmail: string;
  adminPassword: string;
  postgresPassword: string;
  appKey: string;
  apiKey?: string;
  includeDemo: boolean;
  skipClaude: boolean;
}

/**
 * Docker service status
 */
export interface ServiceStatus {
  name: string;
  running: boolean;
  healthy: boolean;
}

/**
 * DreamFactory API responses
 */
export interface DreamFactoryService {
  id: number;
  name: string;
  label: string;
  description: string;
  is_active: boolean;
  type: string;
  mutable: boolean;
  deletable: boolean;
  config?: Record<string, any>;
}

export interface DreamFactoryRole {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
}

export interface DreamFactoryApp {
  id: number;
  name: string;
  api_key: string;
  description: string;
  is_active: boolean;
  type: number;
  role_id?: number;
}

export interface DreamFactorySessionResponse {
  session_token: string;
  session_id: string;
  id: number;
  name: string;
  first_name: string;
  last_name: string;
  email: string;
  is_sys_admin: boolean;
}

/**
 * RBAC configuration
 */
export interface RoleServiceAccess {
  role_id: number;
  service_id: number;
  component: string;
  verb_mask: number;
  requestor_mask: number;
  filters?: any[];
  filter_op?: string;
}

/**
 * CLI options
 */
export interface CLIOptions {
  port?: string;
  adminEmail?: string;
  adminPassword?: string;
  skipClaude?: boolean;
  demo?: boolean;
  yes?: boolean;
}

/**
 * Template variables for file generation
 */
export interface TemplateVars {
  [key: string]: string | number | boolean;
}
