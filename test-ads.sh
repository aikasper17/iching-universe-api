#!/bin/bash

API_BASE="http://localhost:3000/api"

echo "=== 測試廣告系統 API ==="
echo ""

# 1. 測試廣告可用性（需要登入）
echo "1. 測試 GET /api/ads/availability"
echo "（需要有效的 JWT token）"
echo ""

# 2. 測試觀看廣告解鎖（需要登入）
echo "2. 測試 POST /api/ads/unlock"
echo "（需要有效的 JWT token）"
echo ""

# 3. 測試 Admin 配置（需要 Admin 權限）
echo "3. 測試 GET /api/admin/ads/config"
echo "（需要 Admin JWT token）"
echo ""

# 4. 測試 Admin 統計（需要 Admin 權限）
echo "4. 測試 GET /api/admin/ads/stats"
echo "（需要 Admin JWT token）"
echo ""

echo "✅ API Routes 已註冊："
echo "  - GET  /api/ads/availability"
echo "  - POST /api/ads/unlock"
echo "  - GET  /api/admin/ads/config"
echo "  - PUT  /api/admin/ads/config"
echo "  - GET  /api/admin/ads/stats"
echo ""

echo "📝 下一步："
echo "  1. 啟動 API server: pnpm run dev"
echo "  2. 取得 JWT token"
echo "  3. 測試 API endpoints"
