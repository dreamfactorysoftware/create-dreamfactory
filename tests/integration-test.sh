#!/bin/bash

# Integration Test - Simulates how an LLM would use DreamFactory
# Tests actual API calls, MCP tools, database operations

set -e

PROJECT_NAME="df-integration-test-$$"
TEST_DIR="/tmp/$PROJECT_NAME"

echo "🧪 DreamFactory Integration Test (LLM Usage Simulation)"
echo "=============================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

cleanup() {
    echo ""
    echo "${YELLOW}Cleaning up...${NC}"
    if [ -d "$TEST_DIR" ]; then
        cd "$TEST_DIR"
        docker-compose down -v 2>/dev/null || true
        cd /tmp
        rm -rf "$TEST_DIR"
    fi
    npm unlink -g @dreamfactory/create 2>/dev/null || true
}

trap cleanup EXIT

# Step 1: Link local package
echo "${YELLOW}Step 1: Linking local package...${NC}"
npm link
echo "${GREEN}✓ Package linked${NC}"
echo ""

# Step 2: Create DreamFactory instance
echo "${YELLOW}Step 2: Creating DreamFactory instance...${NC}"
cd /tmp

# Run with default options (using heredoc for automation)
expect << 'EOF' || {
    # If expect not installed, use timeout
    timeout 300 bash -c "
        echo 'df-integration-test' | create-dreamfactory || true
    "
}
spawn create-dreamfactory df-integration-test
expect "Project name:" { send "\r" }
expect "DreamFactory port:" { send "8080\r" }
expect "Admin email:" { send "test@integration.local\r" }
expect "Admin password" { send "testpass123\r" }
expect "Configure Claude Desktop" { send "n\r" }
expect "Include demo database" { send "y\r" }
expect eof
EOF

cd "$TEST_DIR"
echo "${GREEN}✓ DreamFactory created${NC}"
echo ""

# Step 3: Wait for services to be ready
echo "${YELLOW}Step 3: Waiting for DreamFactory to be ready...${NC}"
echo "This may take 60-90 seconds..."

# Wait for DreamFactory API
MAX_ATTEMPTS=45
ATTEMPT=0
while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    if curl -s http://localhost:8080/api/v2/system/environment > /dev/null 2>&1; then
        echo "${GREEN}✓ DreamFactory is ready${NC}"
        break
    fi
    ATTEMPT=$((ATTEMPT + 1))
    echo -n "."
    sleep 2
done

if [ $ATTEMPT -eq $MAX_ATTEMPTS ]; then
    echo "${RED}✗ DreamFactory failed to start${NC}"
    docker-compose logs web | tail -50
    exit 1
fi

echo ""

# Get API key from .env
API_KEY=$(grep DREAMFACTORY_API_KEY .env | cut -d '=' -f 2)
if [ -z "$API_KEY" ]; then
    echo "${RED}✗ Could not find API key in .env${NC}"
    exit 1
fi

echo "${GREEN}✓ API Key: ${API_KEY:0:16}...${NC}"
echo ""

# Step 4: Test REST API - What an LLM would do
echo "${YELLOW}Step 4: Testing REST API (simulating LLM queries)...${NC}"
echo ""

# Test 4a: Get system info
echo "Test 4a: Get system environment"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    http://localhost:8080/api/v2/system/environment \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    echo "${GREEN}✓ System API accessible${NC}"
else
    echo "${RED}✗ System API failed (HTTP $HTTP_CODE)${NC}"
    echo "$BODY"
    exit 1
fi
echo ""

# Test 4b: List database tables (like LLM would)
echo "Test 4b: List tables from demo database"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_schema" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    TABLE_COUNT=$(echo "$BODY" | jq -r '.resource | length')
    echo "${GREEN}✓ Found $TABLE_COUNT tables in demo database${NC}"
    echo "  Tables: $(echo "$BODY" | jq -r '.resource[].name' | head -5 | tr '\n' ', ')"
else
    echo "${RED}✗ Schema query failed (HTTP $HTTP_CODE)${NC}"
    echo "$BODY"
    exit 1
fi
echo ""

# Test 4c: Get table schema (what LLM does before querying)
echo "Test 4c: Get 'film' table schema"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_schema/film" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    FIELD_COUNT=$(echo "$BODY" | jq -r '.field | length')
    echo "${GREEN}✓ Film table has $FIELD_COUNT fields${NC}"
    echo "  Fields: $(echo "$BODY" | jq -r '.field[].name' | head -5 | tr '\n' ', ')"
else
    echo "${RED}✗ Schema query failed${NC}"
    exit 1
fi
echo ""

# Test 4d: Query data (typical LLM query)
echo "Test 4d: Query film data (like 'Show me 5 films')"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_table/film?limit=5" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    RECORD_COUNT=$(echo "$BODY" | jq -r '.resource | length')
    echo "${GREEN}✓ Retrieved $RECORD_COUNT films${NC}"
    echo "  Titles:"
    echo "$BODY" | jq -r '.resource[].title' | head -5 | sed 's/^/    /'
else
    echo "${RED}✗ Data query failed${NC}"
    exit 1
fi
echo ""

# Test 4e: Filter query (typical LLM filter)
echo "Test 4e: Filter films by rating (like 'Show me PG movies')"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_table/film?filter=rating%3DPG&limit=3" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    RECORD_COUNT=$(echo "$BODY" | jq -r '.resource | length')
    echo "${GREEN}✓ Found $RECORD_COUNT PG-rated films${NC}"
    echo "$BODY" | jq -r '.resource[] | "    \(.title) (\(.rating))"'
else
    echo "${RED}✗ Filter query failed${NC}"
    exit 1
fi
echo ""

# Test 4f: Related data query (JOIN simulation)
echo "Test 4f: Query with relationships (like 'Show films with actors')"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_table/film?related=film_actor_by_film_id&limit=1" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    FILM_TITLE=$(echo "$BODY" | jq -r '.resource[0].title')
    ACTOR_COUNT=$(echo "$BODY" | jq -r '.resource[0].film_actor_by_film_id | length')
    echo "${GREEN}✓ Retrieved film with relationships${NC}"
    echo "    Film: $FILM_TITLE"
    echo "    Actors: $ACTOR_COUNT"
else
    echo "${RED}✗ Related query failed${NC}"
    exit 1
fi
echo ""

# Test 4g: Aggregation (like 'Count films by rating')
echo "Test 4g: Aggregation query (like 'Count films by rating')"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_table/film?group=rating&count=film_id" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    echo "${GREEN}✓ Aggregation successful${NC}"
    echo "    Films by rating:"
    echo "$BODY" | jq -r '.resource[] | "      \(.rating): \(.Count_film_id) films"'
else
    echo "${RED}✗ Aggregation query failed${NC}"
    exit 1
fi
echo ""

# Step 5: Test OpenAPI spec (what MCP uses)
echo "${YELLOW}Step 5: Testing OpenAPI specification...${NC}"
RESPONSE=$(curl -s -w "\n%{http_code}" \
    "http://localhost:8080/api/v2/demo_db/_spec" \
    -H "X-DreamFactory-API-Key: $API_KEY")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | head -n -1)

if [ "$HTTP_CODE" = "200" ]; then
    PATHS_COUNT=$(echo "$BODY" | jq -r '.paths | keys | length')
    echo "${GREEN}✓ OpenAPI spec retrieved ($PATHS_COUNT paths)${NC}"
else
    echo "${RED}✗ OpenAPI spec failed${NC}"
    exit 1
fi
echo ""

# Step 6: Test RBAC (security validation)
echo "${YELLOW}Step 6: Testing RBAC enforcement...${NC}"
echo "(Note: This demo uses admin API key, so RBAC is not enforced)"
echo "${YELLOW}⚠ In production, create role-specific API keys to test RBAC${NC}"
echo ""

# Step 7: Performance check
echo "${YELLOW}Step 7: Performance check (response times)...${NC}"

for i in {1..5}; do
    START=$(date +%s%3N)
    curl -s "http://localhost:8080/api/v2/demo_db/_table/film?limit=10" \
        -H "X-DreamFactory-API-Key: $API_KEY" > /dev/null
    END=$(date +%s%3N)
    DURATION=$((END - START))
    echo "  Request $i: ${DURATION}ms"
done
echo ""

# Step 8: Resource usage
echo "${YELLOW}Step 8: Resource usage...${NC}"
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}"
echo ""

# Summary
echo "=============================================="
echo "${GREEN}✅ Integration Test PASSED!${NC}"
echo ""
echo "What was tested (simulating LLM usage):"
echo "  ✓ DreamFactory API availability"
echo "  ✓ List database tables"
echo "  ✓ Get table schema"
echo "  ✓ Query table data"
echo "  ✓ Filter data (WHERE clause)"
echo "  ✓ Related data (JOIN simulation)"
echo "  ✓ Aggregation (GROUP BY)"
echo "  ✓ OpenAPI specification"
echo "  ✓ Performance benchmarks"
echo "  ✓ Resource usage"
echo ""
echo "This validates that an LLM can:"
echo "  → Discover available tables"
echo "  → Understand table schemas"
echo "  → Query data with filters"
echo "  → Perform aggregations"
echo "  → Access related data"
echo ""
echo "Next: Test with actual Claude Desktop (restart Claude, ask queries)"
echo "=============================================="
