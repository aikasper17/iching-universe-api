#!/bin/bash

echo "🧪 測試卜卦 API..."
echo

# 1. 註冊新用戶
echo "1️⃣ 註冊新用戶:"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"divination-test@example.com\",
    \"password\": \"test123456\",
    \"displayName\": \"卜卦測試\"
  }")
TOKEN=$(echo $REGISTER_RESPONSE | grep -o '"token":"[^"]*' | cut -d'"' -f4)
echo "Token 取得: ${TOKEN:0:50}..."
echo

# 2. 執行卜卦（免費額度）
echo "2️⃣ 執行卜卦（免費額度）:"
DIVINATION_RESPONSE=$(curl -s -X POST http://localhost:3000/api/divination \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"question\": \"測試卜卦功能是否正常？\",
    \"method\": \"coin\"
  }")
echo $DIVINATION_RESPONSE | json_pp | head -40
echo

# 3. 再次卜卦（應該會超過額度）
echo "3️⃣ 再次卜卦（應超過額度）:"
curl -s -X POST http://localhost:3000/api/divination \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"question\": \"第二次卜卦\",
    \"method\": \"coin\"
  }" | json_pp
echo

# 4. 查看卜卦記錄
echo "4️⃣ 查看我的卜卦記錄:"
curl -s http://localhost:3000/api/divination/my \
  -H "Authorization: Bearer $TOKEN" | json_pp | head -30
echo

echo "✅ 測試完成"
