# 数据模型: AI 简历生成器

**创建日期**: 2026-06-03
**来源**: [spec.md](spec.md) §核心实体

---

## 实体关系总览

```mermaid
erDiagram
    User ||--o{ ConversationWindow : has
    User ||--o{ PointsAccount : has
    User ||--o{ RechargeOrder : has
    ConversationWindow ||--o{ Document : contains
    ConversationWindow ||--o| Resume : generates
    ConversationWindow ||--o{ ChatMessage : contains
    Resume ||--o{ GenerationRecord : tracks
    PointsAccount ||--o{ PointsRecord : logs
```

---

## 用户 (User)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| wechat_openid | VARCHAR(64) | UNIQUE, NOT NULL | 微信 OpenID |
| nickname | VARCHAR(100) | NULLABLE | 微信昵称 |
| avatar_url | VARCHAR(500) | NULLABLE | 头像 URL |
| phone | VARCHAR(20) | NULLABLE | 手机号 |
| status | TINYINT | DEFAULT 1 | 状态：1=正常, 0=禁用 |
| created_at | DATETIME | NOT NULL | 注册时间 |
| updated_at | DATETIME | NOT NULL | 最后更新时间 |

**索引**: UNIQUE(wechat_openid), INDEX(status)

---

## 文档 (Document)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| user_id | BIGINT UNSIGNED | FK → User.id, NOT NULL | 所属用户 |
| window_id | BIGINT UNSIGNED | FK → ConversationWindow.id, NOT NULL | 所属对话窗口 |
| file_name | VARCHAR(255) | NOT NULL | 原始文件名 |
| file_type | VARCHAR(20) | NOT NULL | 文件类型 (pdf/docx/txt/jpg/png) |
| file_size | INT UNSIGNED | NOT NULL | 文件大小 (字节) |
| file_url | VARCHAR(1000) | NOT NULL | 存储 URL |
| parse_status | ENUM | 'pending','parsing','done','failed' | 解析状态 |
| parse_result | JSON | NULLABLE | 解析结果摘要 |
| created_at | DATETIME | NOT NULL | 上传时间 |

**索引**: INDEX(user_id), INDEX(window_id), INDEX(parse_status)

---

## 简历 (Resume)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| resume_code | VARCHAR(32) | UNIQUE, NOT NULL | 唯一系统编码 |
| user_id | BIGINT UNSIGNED | FK → User.id, NOT NULL | 所属用户 |
| window_id | BIGINT UNSIGNED | FK → ConversationWindow.id, NOT NULL | 所属对话窗口 |
| version | INT UNSIGNED | DEFAULT 1 | 版本号 |
| template_id | VARCHAR(32) | NOT NULL | 当前模板 ID |
| content | JSON | NOT NULL | 简历完整数据 |
| status | ENUM | 'editing','completed','archived' | 状态 |
| last_exported_at | DATETIME | NULLABLE | 最后导出时间 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 最后修改时间 |

**索引**: UNIQUE(resume_code), INDEX(user_id), INDEX(window_id), INDEX(status)

**content JSON 结构**:
```json
{
  "personal_info": {
    "name": "string",
    "phone": "string",
    "email": "string",
    "avatar": "string (url)"
  },
  "education": [
    {
      "school": "string",
      "degree": "string",
      "major": "string",
      "start_date": "string",
      "end_date": "string",
      "description": "string"
    }
  ],
  "work_experience": [
    {
      "company": "string",
      "position": "string",
      "start_date": "string",
      "end_date": "string",
      "description": "string",
      "highlights": ["string"]
    }
  ],
  "projects": [
    {
      "name": "string",
      "role": "string",
      "start_date": "string",
      "end_date": "string",
      "description": "string",
      "highlights": ["string"]
    }
  ],
  "skills": ["string"]
}
```

---

## 对话窗口 (ConversationWindow)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| user_id | BIGINT UNSIGNED | FK → User.id, NOT NULL | 所属用户 |
| resume_id | BIGINT UNSIGNED | FK → Resume.id, NULLABLE | 关联简历 |
| title | VARCHAR(200) | NULLABLE | 窗口标题（自动生成） |
| status | ENUM | 'editing','completed','archived' | 状态 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 最后活动时间 |
| closed_at | DATETIME | NULLABLE | 关闭/归档时间 |

**索引**: INDEX(user_id), INDEX(resume_id), INDEX(status)

**约束**: 同一用户的活跃窗口（status='editing'）最多 3 个

---

## 对话消息 (ChatMessage)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| window_id | BIGINT UNSIGNED | FK → ConversationWindow.id, NOT NULL | 所属窗口 |
| role | ENUM | 'user','assistant' | 消息角色 |
| content | TEXT | NOT NULL | 消息内容 |
| ai_action | JSON | NULLABLE | AI 操作详情（影响的板块、修改建议） |
| diff_data | JSON | NULLABLE | 差异对比数据（旧→新内容对照） |
| confirmed | TINYINT | NULLABLE | 用户确认状态：1=确认, 0=拒绝, NULL=待处理 |
| token_cost | INT UNSIGNED | NULLABLE | 本次消耗 token 数 |
| created_at | DATETIME | NOT NULL | 发送时间 |

**索引**: INDEX(window_id), INDEX(created_at)

**diff_data JSON 结构**:
```json
{
  "changes": [
    {
      "section": "work_experience",
      "field": "description",
      "old_value": "string",
      "new_value": "string"
    }
  ]
}
```

---

## 生成记录 (GenerationRecord)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| resume_id | BIGINT UNSIGNED | FK → Resume.id, NOT NULL | 关联简历 |
| user_id | BIGINT UNSIGNED | FK → User.id, NOT NULL | 所属用户 |
| trigger_type | ENUM | 'upload','regenerate','history_fork' | 触发方式 |
| document_ids | JSON | NOT NULL | 关联源文档 ID 列表 |
| created_at | DATETIME | NOT NULL | 生成时间 |

**索引**: INDEX(resume_id), INDEX(user_id), INDEX(created_at)

---

## 积分账户 (PointsAccount)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| user_id | BIGINT UNSIGNED | FK → User.id, UNIQUE, NOT NULL | 所属用户 |
| balance | INT UNSIGNED | DEFAULT 0 | 当前余额 |
| total_earned | INT UNSIGNED | DEFAULT 0 | 累计获得 |
| total_spent | INT UNSIGNED | DEFAULT 0 | 累计消耗 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 最后更新时间 |

**索引**: UNIQUE(user_id)

---

## 积分记录 (PointsRecord)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| user_id | BIGINT UNSIGNED | FK → User.id, NOT NULL | 所属用户 |
| type | ENUM | 'income','expense' | 变动类型 |
| amount | INT UNSIGNED | NOT NULL | 变动数量 |
| action_type | ENUM | 'document_parse','resume_generate','chat_edit','recharge' | 关联操作类型 |
| token_cost | INT UNSIGNED | NULLABLE | 消耗 token 数（支出时） |
| action_id | BIGINT UNSIGNED | NULLABLE | 关联操作 ID |
| description | VARCHAR(500) | NULLABLE | 操作摘要 |
| created_at | DATETIME | NOT NULL | 创建时间 |

**索引**: INDEX(user_id), INDEX(created_at), INDEX(action_type)

---

## 充值订单 (RechargeOrder)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| order_no | VARCHAR(64) | UNIQUE, NOT NULL | 订单号 |
| user_id | BIGINT UNSIGNED | FK → User.id, NOT NULL | 所属用户 |
| plan_id | VARCHAR(32) | NOT NULL | 套餐 ID |
| amount | DECIMAL(10,2) | NOT NULL | 金额（元） |
| points | INT UNSIGNED | NOT NULL | 获得积分 |
| status | ENUM | 'pending','paid','refunded' | 订单状态 |
| wechat_pay_no | VARCHAR(64) | NULLABLE | 微信支付单号 |
| paid_at | DATETIME | NULLABLE | 支付时间 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 最后更新时间 |

**索引**: UNIQUE(order_no), INDEX(user_id), INDEX(status)

---

## 积分套餐配置 (PointsPlan)

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | VARCHAR(32) | PK | 套餐 ID（如 'plan_6'） |
| name | VARCHAR(50) | NOT NULL | 套餐名称 |
| price | DECIMAL(10,2) | NOT NULL | 价格（元） |
| points | INT UNSIGNED | NOT NULL | 获得积分 |
| sort_order | TINYINT UNSIGNED | DEFAULT 0 | 排序 |
| status | TINYINT | DEFAULT 1 | 状态：1=上架, 0=下架 |

**注意**: 此表为配置表，数据量固定，无需自增主键。
