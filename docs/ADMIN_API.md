# Admin API 文檔

## 🔐 認證

所有 Admin API 都需要：
1. JWT Token（登入後取得）
2. User role 必須為 `ADMIN`

**管理員帳號：**
- Email: `admin@iching.com`
- Password: `admin123456`

**登入取得 Token：**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@iching.com","password":"admin123456"}'
```

---

## 📊 數據統計 (`/api/admin/stats`)

### Dashboard 總覽
```
GET /api/admin/stats/dashboard
```

**回應：**
```json
{
  "success": true,
  "data": {
    "overview": {
      "totalUsers": 4,
      "totalTeachers": 1,
      "totalDivinations": 3,
      "totalAppointments": 1,
      "activeSubscriptions": 1,
      "totalRevenue": 0
    },
    "recent": {
      "newUsers7d": 4,
      "divinations30d": 3
    }
  }
}
```

### 用戶增長趨勢
```
GET /api/admin/stats/users/growth?days=30
```

**回應：**
```json
{
  "success": true,
  "data": {
    "2026-01-31": 4,
    "2026-01-30": 2
  }
}
```

### 起卦方法統計
```
GET /api/admin/stats/divinations/methods
```

### 收入統計（按月）
```
GET /api/admin/stats/revenue/monthly?months=12
```

### 老師排行榜
```
GET /api/admin/stats/teachers/ranking
```

---

## 👥 用戶管理 (`/api/admin/users`)

### 用戶列表（分頁）
```
GET /api/admin/users?page=1&limit=20&search=test&role=USER
```

**參數：**
- `page` - 頁碼（預設 1）
- `limit` - 每頁筆數（預設 20）
- `search` - 搜尋關鍵字（email/displayName）
- `role` - 角色篩選（USER/TEACHER/ADMIN）

**回應：**
```json
{
  "success": true,
  "data": {
    "users": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 4,
      "totalPages": 1
    }
  }
}
```

### 用戶詳情
```
GET /api/admin/users/:id
```

**回應包含：**
- 基本資料
- 起卦記錄（最近 10 筆）
- 訂閱記錄
- 點數交易（最近 20 筆）
- 老師資料（如果是老師）
- 預約記錄（最近 10 筆）

### 更新用戶資料
```
PUT /api/admin/users
```

**Body：**
```json
{
  "userId": "xxx",
  "role": "ADMIN",
  "subscriptionTier": "TIER2",
  "creditsBalance": 1000
}
```

### 調整用戶點數
```
POST /api/admin/users/credits/adjust
```

**Body：**
```json
{
  "userId": "xxx",
  "amount": 1000,
  "description": "管理員贈送測試點數"
}
```

**說明：**
- `amount` 可為正（增加）或負（扣除）
- 自動建立 `ADMIN` 類型交易記錄

---

## 👨‍🏫 老師管理 (`/api/admin/teachers`)

### 老師列表（全部狀態）
```
GET /api/admin/teachers?status=PENDING
```

**參數：**
- `status` - 狀態篩選（PENDING/ACTIVE/SUSPENDED/REJECTED）

**回應包含：**
- 老師資料
- 用戶資料
- 證照列表
- 預約數、評價數統計

### 審核老師申請
```
POST /api/admin/teachers/approve
```

**Body：**
```json
{
  "teacherId": "xxx",
  "status": "ACTIVE",
  "notes": "審核通過"
}
```

**說明：**
- `status`: `ACTIVE`（核准）或 `REJECTED`（拒絕）
- 核准後自動更新 User role 為 `TEACHER`
- 設定 `verifiedAt` 時間戳

### 停權/恢復老師
```
POST /api/admin/teachers/status
```

**Body：**
```json
{
  "teacherId": "xxx",
  "action": "SUSPEND"
}
```

**說明：**
- `action`: `SUSPEND`（停權）或 `ACTIVATE`（恢復）

### 驗證老師證照
```
POST /api/admin/teachers/certifications/verify
```

**Body：**
```json
{
  "certificationId": "xxx",
  "verified": true
}
```

---

## 💎 訂閱方案管理 (`/api/admin/plans`)

### 方案列表（含停用）
```
GET /api/admin/plans
```

**回應包含：**
- 方案資料
- 訂閱數統計 (`_count.subscriptions`)

### 建立訂閱方案
```
POST /api/admin/plans
```

**Body：**
```json
{
  "tier": "TIER1",
  "nameZh": "基礎會員",
  "nameEn": "Basic",
  "description": "每日 5 次起卦 + AI 解卦",
  "price": 19900,
  "duration": 30,
  "features": ["每日 5 次起卦", "AI 解卦", "保存記錄"],
  "dailyDivinations": 5,
  "aiInterpretations": true,
  "teacherConsult": false,
  "isActive": true,
  "sortOrder": 1
}
```

**說明：**
- `price` 以分為單位（19900 = NT$ 199）
- `duration` 天數
- `tier` 必須唯一

### 更新訂閱方案
```
PUT /api/admin/plans/:id
```

**Body：** 與建立相同（partial update）

### 停用訂閱方案
```
DELETE /api/admin/plans/:id
```

**說明：**
- 軟刪除（設定 `isActive: false`）
- 不影響已訂閱用戶

---

## 💰 點數包管理 (`/api/admin/packages`)

### 點數包列表（含停用）
```
GET /api/admin/packages
```

### 建立點數包
```
POST /api/admin/packages
```

**Body：**
```json
{
  "nameZh": "限時優惠包",
  "nameEn": "Limited Offer",
  "credits": 2000,
  "price": 99900,
  "bonus": 500,
  "description": "限時特惠！買 2000 送 500",
  "isActive": true,
  "sortOrder": 99
}
```

**說明：**
- `credits` 基礎點數
- `bonus` 額外贈送
- `price` 以分為單位

### 更新點數包
```
PUT /api/admin/packages/:id
```

### 停用點數包
```
DELETE /api/admin/packages/:id
```

---

## 🔒 權限控制

### 中間件實作
```typescript
// src/middlewares/admin.ts
export async function requireAdmin(request, reply) {
  await request.jwtVerify()
  
  if (request.user.role !== 'ADMIN') {
    return reply.status(403).send({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: '需要管理員權限'
      }
    })
  }
}
```

### 錯誤回應

**401 Unauthorized（未登入）：**
```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "請先登入"
  }
}
```

**403 Forbidden（非管理員）：**
```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "需要管理員權限"
  }
}
```

---

## 📁 檔案結構

```
src/
├── middlewares/
│   └── admin.ts              # Admin 權限中間件
└── routes/
    └── admin/
        ├── index.ts          # 主入口
        ├── teachers.ts       # 老師管理
        ├── users.ts          # 用戶管理
        ├── plans.ts          # 訂閱方案管理
        ├── packages.ts       # 點數包管理
        └── stats.ts          # 數據統計
```

---

## 🧪 測試範例

### 完整工作流程
```bash
# 1. 管理員登入
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@iching.com","password":"admin123456"}' \
  | jq -r '.data.token')

# 2. 查看 Dashboard
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  http://localhost:3000/api/admin/stats/dashboard

# 3. 審核老師
curl -X POST \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"teacherId":"xxx","status":"ACTIVE"}' \
  http://localhost:3000/api/admin/teachers/approve

# 4. 調整用戶點數
curl -X POST \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"xxx","amount":1000,"description":"活動贈送"}' \
  http://localhost:3000/api/admin/users/credits/adjust

# 5. 建立新點數包
curl -X POST \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"nameZh":"新春優惠","credits":3000,"price":149900,"bonus":1000}' \
  http://localhost:3000/api/admin/packages
```

---

## ✅ 功能清單

### 老師管理
- ✅ 查看所有老師（含待審核）
- ✅ 審核老師申請（核准/拒絕）
- ✅ 停權/恢復老師
- ✅ 驗證老師證照

### 用戶管理
- ✅ 分頁查詢用戶
- ✅ 搜尋用戶（email/名稱）
- ✅ 角色篩選
- ✅ 用戶詳情（含完整記錄）
- ✅ 更新用戶資料（role/tier/credits）
- ✅ 調整點數（增加/扣除）

### 訂閱方案管理
- ✅ 查看所有方案（含停用）
- ✅ 建立方案
- ✅ 更新方案
- ✅ 停用方案

### 點數包管理
- ✅ 查看所有點數包（含停用）
- ✅ 建立點數包
- ✅ 更新點數包
- ✅ 停用點數包

### 數據統計
- ✅ Dashboard 總覽
- ✅ 用戶增長趨勢
- ✅ 起卦方法統計
- ✅ 收入統計（按月）
- ✅ 老師排行榜

---

## 🎯 下一步建議

### 待實作
1. **批次操作**
   - 批次調整點數
   - 批次更新用戶狀態

2. **操作日誌**
   - 記錄管理員操作
   - 審計追蹤

3. **進階篩選**
   - 多條件組合篩選
   - 日期範圍篩選

4. **導出功能**
   - 用戶列表 CSV
   - 交易記錄 Excel
   - 數據報表 PDF

5. **權限細分**
   - 超級管理員 vs 一般管理員
   - 操作權限管理

---

**更新時間：** 2026-02-01 00:22  
**API 版本：** v1.0  
**API 狀態：** 🟢 Running
