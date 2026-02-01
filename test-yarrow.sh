#!/bin/bash

echo "🌿 測試大衍之法..."
echo

# 1. 註冊新用戶
echo "1️⃣ 註冊新用戶:"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"yarrow-test-$(date +%s)@example.com\",
    \"password\": \"test123456\",
    \"displayName\": \"大衍測試\"
  }")
TOKEN=$(echo $REGISTER_RESPONSE | grep -o '"token":"[^"]*' | cut -d'"' -f4)
echo "Token 取得: ${TOKEN:0:50}..."
echo

# 2. 執行大衍之法
echo "2️⃣ 執行大衍之法:"
DIVINATION_RESPONSE=$(curl -s -X POST http://localhost:3000/api/divination \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"question\": \"測試大衍之法是否正常運作？\",
    \"method\": \"yarrow\"
  }")
echo $DIVINATION_RESPONSE | json_pp
echo

echo "✅ 大衍之法測試完成"
