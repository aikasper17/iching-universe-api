#!/bin/bash

echo "🧪 測試解卦功能..."
echo

# 註冊新用戶
echo "1️⃣ 註冊用戶:"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d "{
    \"email\": \"interp-test@example.com\",
    \"password\": \"test123456\",
    \"displayName\": \"解卦測試\"
  }")
TOKEN=$(echo $REGISTER_RESPONSE | grep -o '"token":"[^"]*' | cut -d'"' -f4)
echo "Token 取得成功"
echo

# 執行卜卦
echo "2️⃣ 執行卜卦並取得解卦:"
DIVINATION_RESPONSE=$(curl -s -X POST http://localhost:3000/api/divination \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d "{
    \"question\": \"今天的運勢如何？\",
    \"method\": \"coin\"
  }")

echo "$DIVINATION_RESPONSE" | json_pp > /tmp/divination_result.json

# 提取並顯示卦象
HEXAGRAM=$(echo "$DIVINATION_RESPONSE" | grep -o '"nameZh":"[^"]*' | cut -d'"' -f4 | head -1)
echo "📦 卦象：$HEXAGRAM"
echo

# 顯示解卦內容
echo "📖 解卦內容："
echo "$DIVINATION_RESPONSE" | grep -o '"interpretation":"[^"]*' | sed 's/"interpretation":"//; s/\\n/\n/g' | head -20
echo

echo "✅ 測試完成"
echo
echo "完整回應已儲存至 /tmp/divination_result.json"
