#!/bin/bash

echo "🧪 測試 API..."
echo

# Health check
echo "1️⃣ Health Check:"
curl -s http://localhost:3000/health | json_pp
echo

# 註冊測試用戶
echo "2️⃣ 註冊用戶:"
REGISTER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "test123456",
    "displayName": "測試用戶"
  }')
echo $REGISTER_RESPONSE | json_pp
TOKEN=$(echo $REGISTER_RESPONSE | grep -o '"token":"[^"]*' | cut -d'"' -f4)
echo "Token: $TOKEN"
echo

# 取得所有卦象
echo "3️⃣ 取得卦象列表 (前 5 個):"
curl -s http://localhost:3000/api/hexagram | json_pp | head -20
echo

# 取得隨機卦象
echo "4️⃣ 隨機卦象:"
curl -s http://localhost:3000/api/hexagram/random | json_pp | head -30
echo

# 使用 token 取得用戶資訊
echo "5️⃣ 取得用戶資訊:"
curl -s http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $TOKEN" | json_pp
echo

echo "✅ 測試完成"
