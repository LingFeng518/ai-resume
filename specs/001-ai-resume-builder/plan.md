# Implementation Plan: AI 简历生成器

**Branch**: `001-ai-resume-builder` | **Date**: 2026-06-03 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from WeChat Mini-Program for AI-powered resume generation.

## Summary

微信小程序简历生成工具。用户通过聊天记录/相册/本地文件上传文档，AI 自动解析提取简历信息并生成初稿，通过自然语言对话持续修改简历（差异对比确认），支持多对话窗口、预览导出 PDF、历史记录回溯、积分购买与消费。

## Technical Context

**Language/Version**: Python 3.11+（后端）, WeChat Mini-Program 原生框架（WXML/WXSS/JS/TS）  
**Primary Dependencies**: FastAPI, SQLAlchemy 2.0+, WeChat SDK (登录/支付), LLM API, Embedding API, MySQL 8.0+, Redis 7+, Chroma  
**Storage**: MySQL 8.0+（核心数据）, Chroma（文档向量）, Redis（对话总结）, 云存储/对象存储（文档文件）  
**Testing**: pytest + pytest-asyncio（后端）；Jest + miniprogram-simulate + Minium（前端）  
**Target Platform**: WeChat Mini-Program（iOS/Android 微信内）  
**Project Type**: Web service（后端 API）+ Mini-Program（前端）  
**Performance Goals**: 上传→初稿 ≤60s（SC-001），AI 对话响应 ≤15s（SC-007），预览导出 ≤10s（SC-004）  
**Constraints**: MySQL 8.0+, Python 3.11+, 微信小程序单文件 ≤20MB, 微信支付依赖  
**Scale/Scope**: 小规模起步（DAU < 1000），架构预留水平扩展

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Criteria | Status |
|------|----------|--------|
| Backend framework | FastAPI (Python 3.11+) | ✅ Pass |
| ORM | SQLAlchemy 2.0+ | ✅ Pass |
| Database | MySQL 8.0+, InnoDB, utf8mb4 | ✅ Pass |
| Frontend framework | React 18 + TypeScript | ❌ **VIOLATION** |
| Containerization | Docker + Docker Compose / K8s | ✅ Pass |
| API documentation | OpenAPI (Swagger) | ✅ Pass |
| Testing | pytest + pytest-asyncio（后端）；Jest + miniprogram-simulate + Minium（前端） | ✅ Pass |

**⚠️ 前端框架说明**: 宪法要求 React 18 + TypeScript，但本项目目标平台是微信小程序，只能用微信原生开发框架（WXML/WXSS/JS/TS）。此为平台约束并非设计选择，需在 Complexity Tracking 中记录偏离理由。

## Project Structure

### Documentation (this feature)

```text
specs/001-ai-resume-builder/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── prompts.md           # Prompt 设计（所有 AI prompt 模板）
├── logging.md           # 日志设计（结构化日志、AI 追踪、积分审计）
├── ui-design.md         # UI 设计（页面布局、组件、状态、导航）
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── api/              # FastAPI 路由层
│   │   ├── v1/
│   │   │   ├── auth.py
│   │   │   ├── documents.py
│   │   │   ├── resumes.py
│   │   │   ├── conversations.py
│   │   │   └── points.py
│   ├── core/             # 配置、依赖注入
│   │   ├── config.py
│   │   └── database.py
│   ├── prompts/           # Prompt 模板文件（每个 .md 一个 prompt）
│   ├── models/           # SQLAlchemy 数据模型
│   │   ├── user.py
│   │   ├── document.py
│   │   ├── resume.py
│   │   ├── conversation.py
│   │   └── points.py
│   ├── schemas/          # Pydantic 请求/响应模型
│   ├── services/         # 业务逻辑
│   │   ├── document_parser.py
│   │   ├── resume_generator.py
│   │   ├── ai_service.py
│   │   ├── conversation_service.py
│   │   └── points_service.py
│   └── main.py
├── tests/
│   ├── conftest.py
│   ├── test_api/
│   ├── test_services/
│   └── test_models/
├── requirements.txt
├── requirements-dev.txt
├── Dockerfile
└── docker-compose.yml

miniprogram/            # 微信小程序前端
├── app.js
├── app.json
├── app.wxss
├── pages/
│   ├── index/           # 首页（对话列表/新建）
│   ├── upload/          # 上传文档
│   ├── editor/          # 对话编辑简历
│   ├── preview/         # 预览导出
│   ├── history/         # 历史记录
│   └── points/          # 积分页面
├── components/
│   ├── diff-view/       # 差异对比组件
│   ├── resume-card/     # 简历预览卡片
│   └── template-picker/ # 模板选择器
├── services/
│   ├── api.js           # 后端 API 调用
│   ├── auth.js          # 微信登录
│   └── pay.js           # 微信支付
└── utils/
    └── config.js
```

**Structure Decision**: 使用 Option 2 (Web application) 的变体——后端 FastAPI + 微信小程序前端。微信小程序不支持 React，使用原生框架开发。

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| 前端使用微信原生框架（非 React） | 微信小程序仅支持 WXML/WXSS/JS/TS | React 无法在微信小程序环境中运行 |
| 引入 LLM API 外部依赖 | AI 文档解析和对话编辑为核心功能 | 无法用传统规则引擎替代 AI 解析 |
| 引入 Chroma 向量数据库 | RAG 文档召回需要向量检索 | MySQL 不支持向量检索，关键词搜索精度不足 |
