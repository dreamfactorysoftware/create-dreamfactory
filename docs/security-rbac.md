# Security & RBAC Configuration

DreamFactory's Role-Based Access Control (RBAC) lets you restrict what AI agents and users can access.

## Why RBAC Matters for AI

**Problem:** Direct database access from AI agents:
- ❌ Exposes all tables and fields (including PII)
- ❌ Allows destructive operations (UPDATE, DELETE)
- ❌ No audit trail of what AI accessed

**Solution:** DreamFactory RBAC:
- ✅ Block sensitive fields (SSN, credit cards, passwords)
- ✅ Restrict to read-only operations
- ✅ Limit which tables AI can query
- ✅ Log all access attempts

---

## Quick Start: Field-Level Restrictions

### Example: Block PII from AI Queries

1. **Access Admin UI:**
   ```bash
   open http://localhost:8080
   ```

2. **Create a Role:**
   - Navigate to **Roles** → **Create**
   - **Name:** `AI Agent - Read Only`
   - **Description:** `Limited access for AI agents - no PII`

3. **Configure Service Access:**
   - Click **Service Access** tab
   - Select your database service (e.g., `demo_db`)
   - **Component:** `_table/*` (all tables)
   - **Access:** `GET` (read-only)
   - **Filters:** Add filters for specific tables if needed

4. **Block Sensitive Fields:**
   - Click **Advanced Options**
   - **Deny Fields:** List fields to block:
     ```
     customer.email,
     customer.phone,
     customer.address,
     payment.amount,
     users.password_hash,
     users.ssn
     ```

5. **Save Role**

6. **Assign to API Key:**
   - Navigate to **Apps** → Select your app (or create new)
   - **Default Role:** Select `AI Agent - Read Only`
   - Copy the **API Key**

7. **Test:**
   ```bash
   curl -H "X-DreamFactory-API-Key: YOUR_KEY" \
     http://localhost:8080/api/v2/demo_db/_table/customer
   ```

   **Result:** Email, phone, address fields return `null` (blocked by RBAC)

---

## Common RBAC Patterns

### 1. Read-Only Access
```
Service: my_database
Component: _table/*
Access: GET
```

### 2. Specific Tables Only
```
Service: my_database
Component: _table/products,_table/orders
Access: GET, POST
```

### 3. Block Entire Tables
```
Service: my_database
Component: _table/users,_table/admin_logs
Access: (none - deny all)
```

### 4. Conditional Access (Filters)
```
Service: my_database
Component: _table/orders
Filter: status != 'deleted' AND customer_id = {user.id}
```
**Note:** `{user.id}` requires authenticated user session

---

## Row-Level Security

DreamFactory supports row-level filtering:

### Example: Multi-Tenant SaaS
```
Component: _table/*
Filter: tenant_id = {user.tenant_id}
```

Only returns rows matching the authenticated user's tenant.

---

## Audit Logging

Track all API access:

1. **Enable Logging:**
   - Admin UI → **Config** → **System**
   - **Enable API Logging:** ON
   - **Log Level:** `info` or `debug`

2. **View Logs:**
   ```bash
   docker compose logs web | grep "API Request"
   ```

3. **Log Database (Commercial Feature):**
   DreamFactory Commercial can log to a separate database for compliance:
   - Immutable audit trail
   - GDPR/HIPAA compliance
   - Query logs by user, endpoint, timestamp

   [Learn more](https://www.dreamfactory.com/features/audit-logging)

---

## Security Best Practices

### 1. Use API Keys, Not Admin Credentials
❌ Don't: Give AI agents admin email/password
✅ Do: Create dedicated API key with limited role

### 2. Apply Principle of Least Privilege
Only grant the minimum access needed:
- Read-only for AI queries
- Block all PII fields
- Limit to specific tables

### 3. Rotate API Keys Regularly
```bash
# Generate new key monthly, update MCP configs
```

### 4. Use HTTPS in Production
```yaml
# Add nginx/Caddy reverse proxy
# Force SSL/TLS for all API requests
```

### 5. Review Logs Regularly
```bash
docker compose logs web | grep "Failed\|Error\|Unauthorized"
```

---

## Advanced: Identity Passthrough

For multi-user systems, pass user identity to RBAC:

### OAuth 2.0 Authentication
MCP proxy uses OAuth to get user-specific access:

```javascript
// User John logs in via OAuth
// DreamFactory receives: user_id=john@company.com
// RBAC filter applies: customer_id = {user.id}
// John only sees his own customer data
```

**Configured automatically** with `@dreamfactory/create` MCP setup.

---

## Commercial Features

DreamFactory Commercial adds:

- **Advanced RBAC:**
  - Field-level encryption
  - Dynamic role assignment
  - Time-based access restrictions

- **Enterprise Authentication:**
  - Active Directory / LDAP
  - SAML 2.0 SSO
  - Multi-factor authentication (MFA)

- **Compliance:**
  - Immutable audit logs
  - GDPR/HIPAA tooling
  - Data masking and redaction

[Try Commercial Free](https://www.dreamfactory.com/trial)

---

## Troubleshooting

**API returns empty results:**
- RBAC filter may be too restrictive
- Check role configuration in Admin UI

**Fields still visible despite deny list:**
- Verify field names match exactly (case-sensitive)
- Check role is assigned to API key

**Can't access tables:**
- Verify service access is configured
- Check HTTP method (GET/POST/PUT/DELETE) is allowed

More help: [Troubleshooting Guide](./troubleshooting.md)
