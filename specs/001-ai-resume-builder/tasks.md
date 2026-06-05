# Tasks: AI 简历生成器

**输入**: `specs/001-ai-resume-builder/`
**前提**: plan.md, spec.md, research.md, data-model.md
**组织**: 按用户故事分组，每个故事可独立实现和测试

## 格式: `[ID] [P?] [Story] 描述`

- **[P]**: 可并行执行（不同文件，无依赖）
- **[Story]**: 所属用户故事（US1~US6）
- 包含完整文件路径

## Phase 1: 搭建 (共享基础设施)

**目的**: 项目初始化和基础结构搭建

- [ ] T001 创建项目目录结构（backend/ + miniprogram/ + backend/app/prompts/）
- [ ] T002 [P] 初始化 FastAPI 项目，创建 app/main.py 及基础入口
- [ ] T003 [P] 初始化微信小程序项目，创建 app.js / app.json / app.wxss
- [ ] T004 [P] 配置 Dockerfile 和 docker-compose.yml
- [ ] T005 [P] 配置后端依赖 requirements.txt 和 requirements-dev.txt
- [ ] T006 [P] 配置 linting 工具（ruff、black、isort）

---

## Phase 2: 基础框架 (阻塞性前置)

**目的**: 所有用户故事依赖的核心基础设施

- [ ] T007 配置数据库连接和 Alembic 迁移框架在 backend/app/core/database.py
- [ ] T008 [P] 实现配置管理在 backend/app/core/config.py（环境变量读取）
- [ ] T009 [P] 实现 Base 模型和通用 Mixin 在 backend/app/models/base.py
- [ ] T010 [P] 实现全局错误处理中间件在 backend/app/core/errors.py
- [ ] T011 [P] 实现日志基础设施在 backend/app/core/logging.py（JSON 结构化日志、correlation_id 追踪、敏感数据脱敏，详见 specs/.../logging.md）
- [ ] T012 [P] 实现微信登录鉴权流程（wx.login → jscode2session → JWT）在 backend/app/api/v1/auth.py
- [ ] T013 [P] 实现 JWT 中间件在 backend/app/core/auth.py
- [ ] T014 创建用户表 User 模型在 backend/app/models/user.py
- [ ] T015 [P] 实现统一 LLM 客户端在 backend/app/services/llm_client.py（chat/embedding 封装、重试、超时、token 计数）
- [ ] T016 [P] 实现文档内容读取服务在 backend/app/services/document_reader.py（格式识别、文本提取、文件验证）
- [ ] T017 [P] 在配置中添加积分 Stub 和 Token 汇率在 backend/app/core/config.py（PointsStub、POINTS_EXCHANGE_RATE）

**检查点**: 基础就绪，可以开始用户故事实现

---

## Phase 3: 用户故事 1 - 上传文档生成第一版简历 (P1) 🎯 MVP

**目标**: 用户上传文档 → AI 解析 → 生成简历初稿

**独立测试**: 上传工作经历文档，验证生成完整简历初稿包含关键信息

### 实现任务

- [ ] T018 [P] [US1] 创建 Document 模型在 backend/app/models/document.py
- [ ] T019 [P] [US1] 创建 DocumentChunk 模型在 backend/app/models/document_chunk.py
- [ ] T020 [P] [US1] 创建 Resume 模型在 backend/app/models/resume.py
- [ ] T021 [P] [US1] 创建 GenerationRecord 模型在 backend/app/models/generation_record.py
- [ ] T022 [P] [US1] 创建 ConversationWindow 模型在 backend/app/models/conversation.py
- [ ] T023 [US1] 实现文档上传接口在 backend/app/api/v1/documents.py（聊天记录/相册/本地文件三种方式）
- [ ] T024 [US1] 实现文档解析服务在 backend/app/services/document_parser.py（文件验证、格式识别）
- [ ] T025 [US1] 实现 AI 文档解析集成在 backend/app/services/ai_service.py（文档结构化 → LLM 字段提取）
- [ ] T026 [US1] 实现简历生成服务在 backend/app/services/resume_generator.py（解析结果 → 简历 JSON）
- [ ] T027 [US1] 实现解析结果概览展示接口（工作经历/项目经历预览）
- [ ] T028 [US1] 实现基础信息补充接口（用户填写缺失字段）
- [ ] T029 [P] [US1] 实现文档文本提取服务在 backend/app/services/document_extractor.py（PDF→PyMuPDF, DOCX→python-docx, 图片→OCR）
- [ ] T030 [US1] 实现语义分块器在 backend/app/services/chunker.py（按文件类型选策略、section_type 分类、短块合并、无效块过滤）
- [ ] T031 [US1] 实现 RAG 异步向量化流程在 backend/app/services/rag_service.py（编排提取→分块→embedding→存入 Chroma）
- [ ] T032 [P] [US1] 实现 Chroma 向量存储管理在 backend/app/services/vector_store.py
- [ ] T033 [US1] 实现 BM25 关键词检索服务在 backend/app/services/bm25_search.py
- [ ] T034 [US1] 实现多路召回融合（RRF）在 backend/app/services/retrieval_service.py
- [ ] T035 [US1] 实现上传页面 UI 在 miniprogram/pages/upload/
- [ ] T036 [US1] 实现解析进度展示组件在 miniprogram/components/
- [ ] T037 [US1] 实现基础信息补充表单 UI

**检查点**: US1 完成——用户可以上传文档，AI 解析生成简历初稿，文档已向量化

---

## Phase 4: 用户故事 2 - 通过对话持续修改简历 (P1)

**目标**: 用户通过自然语言对话修改简历，AI 展示差异对比

**独立测试**: 生成初稿后连续多轮对话修改，验证每次修改生效且对话历史可回溯

### 实现任务

- [ ] T038 [P] [US2] 创建 ChatMessage 模型在 backend/app/models/chat_message.py（含 diff_data、confirmed 字段）
- [ ] T039 [US2] 实现对话接口在 backend/app/api/v1/conversations.py
- [ ] T040 [US2] 实现对话服务在 backend/app/services/conversation_service.py（简历上下文组装 + RAG 召回 + LLM 调用）
- [ ] T041 [US2] 实现差异对比解析逻辑（AI 回复 → 结构化 diff_data）
- [ ] T042 [US2] 实现 Redis 对话总结服务在 backend/app/services/summary_service.py（定时任务 + 即时兜底）
- [ ] T043 [US2] 实现对话编辑界面 UI 在 miniprogram/pages/editor/（全屏对话，底部输入框）
- [ ] T044 [US2] 实现差异对比组件在 miniprogram/components/diff-view/（删除线+红色 / 绿色背景）
- [ ] T045 [US2] 实现确认/拒绝交互（用户点击确认/拒绝按钮）
- [ ] T046 [US2] 实现核心身份字段编辑界面 UI（姓名/手机号/邮箱/头像）
- [ ] T047 [US2] 实现对话底部固定预览按钮 UI

**检查点**: US2 完成——用户可在对话中修改简历，AI 展示差异，用户确认后生效

---

## Phase 5: 用户故事 6 - 积分购买与使用 (P1)

**目标**: 积分体系、微信支付购买、积分消耗

**独立测试**: 查看积分余额，完成一次购买验证到账，执行 AI 操作验证扣除

### 实现任务

- [ ] T048 [P] [US6] 创建 PointsAccount 模型在 backend/app/models/points.py
- [ ] T049 [P] [US6] 创建 PointsRecord 模型在 backend/app/models/points_record.py
- [ ] T050 [P] [US6] 创建 RechargeOrder 模型在 backend/app/models/recharge_order.py
- [ ] T051 [P] [US6] 创建 PointsPlan 配置表模型
- [ ] T052 [US6] 实现积分账户服务在 backend/app/services/points_service.py（余额、扣除、赠送）
- [ ] T053 [US6] 实现新用户注册赠送 500 积分
- [ ] T054 [US6] 实现 AI 操作消耗积分逻辑（按 token 换算）
- [ ] T055 [US6] 实现微信支付下单接口在 backend/app/api/v1/points.py
- [ ] T056 [US6] 实现微信支付回调处理（支付成功到账、失败通知）
- [ ] T057 [US6] 实现支付补偿机制（回调超时/丢失对账）
- [ ] T058 [US6] 实现积分防刷限流（频率限制）
- [ ] T059 [US6] 实现积分不足提示与充值引导
- [ ] T060 [US6] 实现积分页面 UI 在 miniprogram/pages/points/（余额、套餐列表、购买按钮）
- [ ] T061 [US6] 实现积分明细页面（收入/支出记录，时间倒序）

**检查点**: US6 完成——用户可购买和使用积分，AI 操作正常扣分

---

## Phase 6: 用户故事 3 - 预览与导出简历 (P2)

**目标**: 预览简历效果，导出 PDF

**独立测试**: 生成简历，选择模板预览，导出 PDF 验证内容完整

### 实现任务

- [ ] T062 [US3] 实现简历预览接口在 backend/app/api/v1/resumes.py（返回简历 HTML/JSON + 模板样式）
- [ ] T063 [US3] 实现 PDF 导出服务在 backend/app/services/pdf_service.py（WeasyPrint HTML→PDF）
- [ ] T064 [US3] 实现 PDF 模板渲染（HTML + CSS 分页媒体）
- [ ] T065 [US3] 实现至少 3 套简历模板样式
- [ ] T066 [P] [US3] 实现预览页面 UI 在 miniprogram/pages/preview/（格式化展示）
- [ ] T067 [P] [US3] 实现模板切换组件在 miniprogram/components/template-picker/
- [ ] T068 [US3] 实现导出 PDF 下载（后端生成 → 小程序保存本地）
- [ ] T069 [US3] 实现修改后重新导出提示（标记已导出版本为过期）

**检查点**: US3 完成——用户可预览、切换模板、导出 PDF

---

## Phase 7: 用户故事 4 - 多对话窗口管理 (P2)

**目标**: 用户同时开启多个独立对话窗口

**独立测试**: 开启两个窗口，上传不同文档，验证互不干扰

### 实现任务

- [ ] T070 [US4] 实现对话窗口管理服务（创建、切换、关闭、上限 3 个）
- [ ] T071 [US4] 实现窗口列表接口在 backend/app/api/v1/conversations.py
- [ ] T072 [US4] 实现窗口数据隔离（各窗口独立文件/简历/对话）
- [ ] T073 [US4] 实现首页对话窗口列表 UI 在 miniprogram/pages/index/（新建按钮、窗口列表）
- [ ] T074 [US4] 实现窗口切换交互（用户点击切换窗口）
- [ ] T075 [US4] 实现关闭窗口归档逻辑

**检查点**: US4 完成——用户可创建和管理多个对话窗口

---

## Phase 8: 用户故事 5 - 查看历史生成记录 (P2)

**目标**: 查看历史简历生成记录，还原对话窗口

**独立测试**: 生成多份简历后，进入历史记录页面验证时间倒序展示和窗口还原

### 实现任务

- [ ] T076 [US5] 实现历史记录查询接口在 backend/app/api/v1/history.py（时间倒序、摘要信息）
- [ ] T077 [US5] 实现历史记录还原对话窗口逻辑（加载原始文件/对话/简历）
- [ ] T078 [US5] 实现"基于此版本新建"接口
- [ ] T079 [US5] 实现历史记录页面 UI 在 miniprogram/pages/history/（记录列表、空状态引导）
- [ ] T080 [US5] 实现历史记录空状态引导（无记录时提示上传文档）

**检查点**: US5 完成——用户可查看历史记录、还原对话、基于旧版本新建

---

## Phase 9: 用户故事 7 - 模拟面试 (P2)

**目标**: 基于简历内容进行模拟面试，AI 出题、评分、记录薄弱项

**独立测试**: 从历史记录页开启模拟面试，验证 AI 基于简历出题、用户回答后评分、关闭后生成面试总结

### 实现任务

- [ ] T081 [P] [US7] 创建 InterviewSession 模型在 backend/app/models/interview_session.py
- [ ] T082 [P] [US7] 更新 ConversationWindow 模型添加 mode 字段在 backend/app/models/conversation.py
- [ ] T083 [P] [US7] 更新 Resume 模型添加 interview_focus_areas 字段在 backend/app/models/resume.py
- [ ] T084 [P] [US7] 更新 ChatMessage 模型添加 interview_qa 字段在 backend/app/models/chat_message.py
- [ ] T085 [P] [US7] 更新 PointsRecord 添加 interview_action 枚举值在 backend/app/models/points_record.py
- [ ] T086 [P] [US7] 创建面试教练 prompt 文件在 backend/app/prompts/interview_coach.md
- [ ] T087 [US7] 实现面试服务在 backend/app/services/interview_service.py（开启面试、处理问答、评分标记、会话总结）
- [ ] T088 [US7] 实现面试 API 接口在 backend/app/api/v1/interviews.py
- [ ] T089 [US7] 更新历史记录页 UI：添加"模拟面试"按钮在 miniprogram/pages/history/
- [ ] T090 [US7] 实现面试列表与详情页 UI（面试记录与编辑记录并列展示）
- [ ] T091 [US7] 实现面试对话界面 UI（复用 editor 组件，切换 interview 模式）

**检查点**: US7 完成——用户可在历史记录页开启模拟面试，AI 出题评分记录薄弱项，面试记录可回溯

---

## Phase 10: 打磨与横切关注点

**目的**: 跨用户故事的优化和完善

- [ ] T092 [P] 实现 Alembic 迁移文件（所有模型）
- [ ] T093 实现 OCR 服务集成在 backend/app/services/ocr_service.py（腾讯云 OCR）
- [ ] T094 [P] 实现端到端测试（miniprogram-automator）
- [ ] T095 执行安全审计（数据加密、访问控制验证）
- [ ] T096 [P] 更新文档（README、API 文档）

---

## 依赖与执行顺序

### 阶段依赖

- **Phase 1 (搭建)**: 无依赖，可立即开始
- **Phase 2 (基础框架)**: 依赖 Phase 1 完成 — **阻塞所有用户故事**
- **Phase 3~9 (用户故事)**: 依赖 Phase 2 完成
  - US6 独立于其他用户故事
  - US7 依赖 US1（需要简历存在）
  - US4 依赖 US1（需要简历存在）
  - US5 依赖 US1~US4（需要有数据）
- **Phase 10 (打磨)**: 依赖前序阶段完成

### 用户故事依赖

| 故事 | 优先级 | 依赖 | 可独立测试？ |
|------|--------|------|-------------|
| US1 上传生成 | P1 | Phase 2 | ✅ 上传文档→生成初稿 |
| US2 对话修改 | P1 | US1 | ✅ 需先有初稿 |
| US6 积分 | P1 | Phase 2 | ✅ 完全独立 |
| US7 模拟面试 | P2 | US1 | ✅ 需要简历内容 |
| US3 预览导出 | P2 | US1/US2 | ✅ 需要简历内容 |
| US4 多窗口 | P2 | US1 | ✅ 需要简历 |
| US5 历史记录 | P2 | US1~US4 | ✅ 需要已有数据 |

### 并行机会

- Phase 1 中 T002~T006 可并行
- Phase 2 中 T008~T017 可并行（含共享服务）
- Phase 3~9 中各故事的 [P] 任务可并行
- US6 (积分) 与 US1 可同时开发（无数据依赖）
- US7 (面试) 与 US3/US4/US5 可同时开发（依赖 US1 但独立于 US2/US3/US4/US5）

---

## 实现策略

### MVP 第一阶段 (US1 + US2)

1. Phase 1: 搭建
2. Phase 2: 基础框架
3. Phase 3: US1 上传生成 — **MVP 最小可行**
4. Phase 4: US2 对话修改
5. **验证**: 完成一次上传→生成→对话修改的完整链路

### 第二阶段 (US6 积分 + US3 预览导出)

6. Phase 5: US6 积分体系
7. Phase 6: US3 预览导出

### 第三阶段 (US4 多窗口 + US5 历史记录)

8. Phase 7: US4 多窗口
9. Phase 8: US5 历史记录

### 第四阶段 (US7 模拟面试 + 打磨)

10. Phase 9: US7 模拟面试
11. Phase 10: 打磨

---

## 统计

| 阶段 | 任务数 | 说明 |
|------|--------|------|
| Phase 1: 搭建 | 6 | 项目初始化 |
| Phase 2: 基础框架 | 11 | 核心基础设施 + 共享服务（LLM客户端/文档读取/积分Stub） |
| Phase 3: US1 上传生成 | 18 | 文档上传+AI解析+RAG |
| Phase 4: US2 对话修改 | 10 | 对话编辑+差异对比 |
| Phase 5: US6 积分 | 14 | 积分+支付 |
| Phase 6: US3 预览导出 | 8 | 预览+PDF |
| Phase 7: US4 多窗口 | 6 | 多窗口管理 |
| Phase 8: US5 历史记录 | 5 | 历史记录 |
| Phase 9: US7 模拟面试 | 11 | 面试出题/评分/薄弱项记录 |
| Phase 10: 打磨 | 5 | 迁移、OCR、安全 |
| **合计** | **96** | |
