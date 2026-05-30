<!--
  Sync Impact Report
  ==================
  Version change: 1.0.0 → 2.0.0
  Modified principles:
    - I. Google Coding Standards Compliance → 原则1：代码质量优先
    - II. Code Quality & Review → 原则2：安全内建
    - III. Testing & Verification → 原则3：性能可衡量
    - (new) → 原则4：文档即代码
  Added sections:
    - 原则4：文档即代码
    - 后端技术约束
    - 前端技术约束
    - 数据库技术约束
    - 部署技术约束
  Removed sections:
    - Coding Standards — Detailed Reference (Python, TypeScript/JavaScript, HTML, CSS/SCSS)
    - Development Workflow
  Templates requiring updates:
    - .specify/templates/spec-template.md ✅ (no changes needed)
    - .specify/templates/plan-template.md ✅ (Constitution Check is dynamic)
    - .specify/templates/tasks-template.md ✅ (no changes needed)
    - .specify/templates/checklist-template.md ✅ (no changes needed)
  Follow-up TODOs: None
-->

# AI Resume Constitution

## Core Principles

### 原则1：代码质量优先

- 所有代码必须通过 Linter 检查
- 核心业务逻辑单元测试覆盖率 ≥ 80%
- 复杂函数（超过 20 行）必须有单元测试

### 原则2：安全内建

- 禁止硬编码密钥、密码、Token（使用环境变量）
- 所有 API 必须进行身份认证
- 敏感数据（密码、手机号等）必须加密存储
- 所有用户输入必须验证和清理

### 原则3：性能可衡量

- API P95 响应时间 ≤ 200ms（核心接口）
- P99 响应时间 ≤ 500ms（所有接口）
- 系统必须支持水平扩展（无状态设计）
- 数据库查询必须有索引，禁止 N+1 查询

### 原则4：文档即代码

- 所有公共 API、复杂函数必须有文档注释
- 使用 OpenAPI（Swagger）规范定义 API
- 重要架构决策记录在 `docs/adr/`

---

## 技术约束

### 后端

- **运行时**：Python 3.11+
- **框架**：FastAPI
- **包管理器**：pip
- **依赖文件**：`requirements.txt`（生产）、`requirements-dev.txt`（开发）
- **ASGI 服务器**：Uvicorn（开发）/ Gunicorn + Uvicorn（生产）
- **ORM**：SQLAlchemy 2.0+

### 前端

- **框架**：React 18 + TypeScript
- **构建工具**：Vite
- **状态管理**：Zustand / Redux Toolkit

### 数据库：MySQL 8.0+

- **存储引擎**：InnoDB
- **字符集**：`utf8mb4`
- **命名**：表名、字段名用 `snake_case`，主键统一用 `id`
- **禁止**：存储过程、触发器、外键约束、SELECT *
- **索引**：查询必须走索引，唯一字段建唯一索引

### 部署

- **容器化**：Docker + Docker Compose（开发）/ K8s（生产）
- **CI/CD**：GitHub Actions / GitLab CI

---

## 编码风格规范

遵循 [Google 开源项目风格指南](https://zh-google-styleguide.readthedocs.io/)。

### 通用规则

| 类型 | 规范（Python / 前端） | 示例 |
| :--- | :--- | :--- |
| 文件名 | snake_case / kebab-case | `user_service.py` / `user-service.tsx` |
| 类名 | UpperCamelCase | `UserService` |
| 函数 | snake_case / lowerCamelCase | `get_user()` / `getUser()` |
| 常量 | UPPER_SNAKE_CASE | `MAX_RETRY_COUNT` |
| 私有成员 | `_` 前缀 / `#` 前缀 | `_internal` / `#private` |

### 代码结构

- 单文件 ≤ 500 行，单函数 ≤ 50 行
- 嵌套层级 ≤ 4 层
- 导入顺序：标准库 → 第三方 → 本地模块

### 禁止事项

- ❌ 注释掉的无用代码、调试代码（`print`、`console.log`）
- ❌ 魔法数字/字符串
- ❌ 忽略错误处理
- ❌ 使用 `any` 类型（TypeScript）

### Python (FastAPI)

- 格式化：`black` + `isort` + `ruff`
- 类型注解：所有函数必须有类型注解
- 异步优先：数据库、HTTP 调用使用 `async/await`
- 测试：`pytest` + `pytest-asyncio`

**常用命令**：
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
pytest tests/ -v --cov=app
black app/ tests/
```

---

## Governance

本宪法是项目编码标准和技术约束的权威来源。所有 PR 和代码评审
MUST 验证与这些标准的合规性。任何修订需要记录原因、获得至少
一位团队成员的批准，并更新本文件。

**复杂度必须被证明合理。** 每个偏离这些标准的非平凡抽象、
依赖引入或模式选择都必须在 PR 描述中明确说明理由。

本文档使用语义化版本管理：
- **MAJOR**：向后不兼容的核心原则移除或重新定义。
- **MINOR**：新增原则或实质性扩展指导。
- **PATCH**：澄清、措辞修正、错别字更正。

**Version**: 2.0.0 | **Ratified**: 2026-05-30 | **Last Amended**: 2026-05-30
