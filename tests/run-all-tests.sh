#!/bin/bash

# Run all tests
set -e

echo "🚀 Running all tests for @dreamfactory/create"
echo ""

echo "1️⃣ Testing module imports..."
npx tsx tests/test-imports.ts

echo ""
echo "2️⃣ Testing utility functions..."
npx tsx tests/test-utilities.ts

echo ""
echo "3️⃣ Testing file generators..."
npx tsx tests/test-generators.ts

echo ""
echo "✅ All tests passed!"
echo ""
