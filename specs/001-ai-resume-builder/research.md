# 技术调研: AI 简历生成器

**创建日期**: 2026-06-03
**用途**: 解决 plan.md 中 NEEDS CLARIFICATION 及关键技术选型

---

## 1. 前端测试方案 (NEEDS CLARIFICATION 已解决)

### 决策

微信小程序单元测试使用 **Jest + miniprogram-simulate**；UI 自动化测试使用 **Minium**（微信官方框架）。

### 理由

- Jest 是前端社区标准，miniprogram-simulate 支持模拟组件渲染、生命周期、事件触发
- Minium 由微信官方维护，一套脚本跑 iOS/Android/模拟器三端
- 分层策略：开发自测用 Jest，提测回归用 Minium

### 备选方案

| 方案 | 缺点 |
|------|------|
| Mocha + jsdom | 社区支持不如 Jest |
| Airtest + Poco | 侧重 UI 图像识别，不适合单元测试 |
| 仅开发者工具手动测试 | 无法自动化回归 |

---

## 2. 微信小程序技术框架

### 决策

使用微信原生开发框架（WXML + WXSS + JavaScript/TypeScript），**不采用 React 或 uni-app**。

### 理由

- 原生框架与微信特性绑定最紧密，wx.login、wx.requestPayment 等接口直接可用
- 微信工具链（开发者工具、云开发、真机调试）原生支持
- 项目为独立微信小程序，无跨端需求，不需要 uni-app 的跨平台能力
- 宪法中 React 要求在此场景不适用（平台约束）

### 备选方案

| 方案 | 缺点 |
|------|------|
| uni-app (Vue) | 增加中间层复杂度，调试困难 |
| Taro (React) | 编译到小程序存在兼容问题 |
| React 直接开发 | 微信小程序不支持 React DOM |

---

## 3. AI 文档解析方案

### 决策

**分层架构**: 专业文档解析工具 → LLM 语义理解。

- **文档结构化层**: 使用腾讯云 OCR / TextIn 等专业 API 将 PDF/图片转为结构化文本
- **语义理解层**: 使用 LLM API（Claude/GPT）进行简历字段提取和语义理解
- **备选方案**: 阿里 SmartResume（0.6B 模型，F1 0.964，速度快），可作为后续优化方向

### 理由

- 不要直接用 LLM 替代文档解析器——LLM 在复杂版面、表格、中文排版上精度不够
- 专业解析工具（OCR + 版面分析）输出结构化 Markdown/JSON，LLM 在此基础上做字段映射更可靠
- 分层解耦：解析层和 LLM 层可独立升级替换

### 备选方案

| 方案 | 优点 | 缺点 |
|------|------|------|
| LLM 直接解析图片/PDF | 集成简单 | 幻觉风险、成本高、精度不稳定 |
| 阿里 SmartResume | F1 0.964，速度快 | 需自部署，增加运维 |
| TextIn/Doc2X API | 中文最佳、极快 | 外部依赖，有调用成本 |
| MinerU 开源 | 免费、可定制 | 自部署，4.5s/页速度慢 |

---

## 4. PDF 导出方案

### 决策

**后端生成**: 使用 Python WeasyPrint 或 pdfkit（wkhtmltopdf），通过 HTML 模板渲染简历 PDF。

### 理由

- 简历排版复杂（多套模板、多板块），后端生成质量最高
- 支持中文排版（WeasyPrint 支持 CSS 分页媒体）
- 不受小程序前端渲染能力限制
- 导出流程: 后端接收简历 JSON → HTML 模板渲染 → 生成 PDF 流 → 小程序下载

### 备选方案

| 方案 | 优点 | 缺点 |
|------|------|------|
| 云开发 + pdf-lib | 无需后端 | Edge 功能受限，复杂排版难 |
| 纯前端 pdf-lib | 隐私好 | 库体积大，排版能力弱 |
| WebView + jsPDF | 复用前端代码 | 小程序 WebView 限制多 |
| **后端渲染（选定）** | 质量最高、模板灵活 | 需后端资源 |

---

## 5. 微信登录方案

### 决策

**标准流程**: 小程序 wx.login → 后端 jscode2session → 获取 openid → 签发 JWT token → 前端缓存 token。

### 关键设计

- 使用 `wx.checkSession()` 维护登录态，session 过期时自动重新登录
- 后端通过 JWT 管理用户会话，设置合理过期时间
- 新用户首次登录时自动创建用户记录并赠送初始积分
- 使用 `cloud.getWXContext()`（如用云开发）或自建后端获取 openid

---

## 6. 微信支付方案

### 决策

**标准流程**: 后端统一下单 → 获取 prepay_id → 后端签名 → 前端 wx.requestPayment → 后端接收回调 + 主动查单确认。

### 关键设计

- 使用 V3 协议（RSA 签名）
- 双重确认机制：后端异步回调 + 前端主动查单
- 订单状态机：待支付 → 已到账 / 已退款
- prepay_id 有效期 2 小时，超时需关单
- 下单 appid 必须与小程序 appid 一致

---

## 7. OCR 方案（扫描件处理）

### 决策

使用 **腾讯云 OCR API**（与微信生态集成度最高）处理用户上传的扫描件和图片。

### 备选方案

| 方案 | 优点 | 缺点 |
|------|------|------|
| **腾讯云 OCR（选定）** | 与微信生态集成好，中文识别强 | 有调用成本 |
| 微信自带 OCR（wx.cloud.ocr） | 云开发内置 | 能力有限 |
| 百度 OCR | 中文识别优秀 | 额外集成工作 |

---

## 8. RAG 文档召回设计

### 决策

用户上传文档后**异步执行分块向量化**，对话时对上传文档进行语义检索，召回相关片段供 LLM 参考。

### 架构

```text
上传文档 → 分块（chunk） → 生成 embedding → 存入 Chroma
                                             ↓
用户对话 → 用户消息 → 生成 embedding → Chroma 检索 → 召回 Top-K 片段 → LLM
```

### 向量数据库选型

方案选择：**Chroma**（嵌入式，Python 原生）。

| 方案 | 部署方式 | MVP 适用性 |
|------|---------|-----------|
| **Chroma（选定）** | 嵌入式，Python 进程中直接运行 | ✅ 最轻量，无需单独部署 |
| Redis Stack + RediSearch | 需切换 Redis 镜像 | ⚠️ 增加 Redis 复杂度 |
| Milvus | 独立分布式服务 | ❌ 太重 |
| Qdrant | 独立服务或云 | ⚠️ 可后续迁移 |

### 分块策略

#### 文档处理链路

```text
上传文件
  → 文件格式识别（pdf/docx/txt/jpg/png）
  → 文本提取（PDF→PyMuPDF, DOCX→python-docx, 图片→OCR）
  → 文本清洗（去多余空白、规范化换行）
  → 语义分块（按文档结构）
  → 块后处理（补齐上下文、过滤无效块）
  → 生成 embedding → 存入 Chroma
```

#### 分块策略（按文档类型）

简历类文档具有明确的章节结构，**语义分块**优于固定大小切分：

| 文档类型 | 分块策略 | 说明 |
|---------|---------|------|
| 已有简历（PDF/DOCX） | 按章节标题分割（教育背景/工作经历/技能等） | 保留完整条目，不跨段 |
| 工作经历文档（TXT） | 按段落 + 500 token 兜底 | 自然段落边界优先 |
| 项目描述文档 | 按项目分割（每个项目独立成块） | 确保单个项目信息完整 |
| OCR 扫描件 | 固定 300 token + 50 overlap | OCR 输出无结构，只能用固定大小 |

#### 块大小与重叠

| 参数 | 值 | 说明 |
|------|-----|------|
| chunk_size | 500 tokens（默认） | 足够容纳一段完整工作/项目经历 |
| chunk_overlap | 50 tokens | 避免句子在切分边界被截断 |
| min_chunk_size | 100 tokens | 小于此值的块合并到前一块 |
| max_chunk_size | 800 tokens | 超过此值的块强制切分 |

#### 块的 metadata 设计

每个块保存结构化 metadata 用于检索过滤和结果展示：

| metadata 字段 | 来源 | 用途 |
|--------------|------|------|
| `user_id` | 上传用户 | 权限过滤 |
| `window_id` | 所属对话窗口 | 窗口隔离 |
| `document_id` | 所属文档 | 按文档检索 |
| `document_name` | 原始文件名 | 按名称检索 |
| `chunk_index` | 分块序号 | 排序/合并 |
| `section_type` | LLM 分类 | 过滤特定板块（如只搜工作经历） |
| `section_label` | 章节标题原文 | 展示给用户看的上下文标签 |

#### 块质量保证

1. **短块合并**: 文档末尾不足 100 token 的块合并到前一块
2. **无效块过滤**: 纯标点、纯空白、只有日期数字的块丢弃
3. **section_type 分类**: 分块后调用 LLM 快速标记每个块的板块类型（work_experience / education / personal_info / skill / project / unknown）

### Embedding 方案

使用同一 LLM 提供商的 embedding API（与对话模型共享供应商），减少集成工作。

### Chroma Collection 设计

| Collection | 内容 | 每个 Document 的 metadata |
|-----------|------|--------------------------|
| `doc_chunks` | 所有用户的文档分块 | `user_id`, `document_id`, `document_name`, `window_id`, `chunk_index` |

**权限过滤**: 检索时通过 metadata 过滤 `user_id` 和 `window_id`，确保只召回当前用户当前窗口的文档内容。

### 异步流程

```text
用户上传文档
  → 保存到对象存储
  → Document.parse_status = 'parsing'
  → AI 文档解析（提取简历字段）
  → 触发异步 RAG 任务
     → 从对象存储拉取文档原文
     → 分块（RecursiveCharacterTextSplitter）
     → 生成 embedding
     → 存入 Chroma（DocumentChunk 记录同步写入 MySQL）
     → Document.vectorize_status = 'done'
```

### MySQL 辅助表

见 data-model.md §DocumentChunk——用于跟踪分块状态、提供 fallback 原文、方便人工校验。

### 多路召回策略

单路向量召回可能遗漏精确匹配（公司名、技能名、人名），采用**双路召回 + RRF 融合**：

```text
用户查询
  ├── 向量检索（语义相似度） → Chroma
  │                              └── Top 10
  │                                  ↓
  └── BM25 检索（关键词精确匹配） → MySQL DocumentChunk 全文检索
                                     └── Top 10
                                         ↓
                              RRF 融合排序 → Top 5 → LLM
```

**向量检索**: embedding 语义匹配，处理同义词、句式变化。

**BM25 检索**: 精确匹配公司名、技能关键词、职位名称（如"腾讯"、"React"、"后端开发"）。通过 MySQL DocumentChunk.chunk_text 做全文索引即可，无需额外依赖。

**RRF 融合**: Reciprocal Rank Fusion，对两条召回结果按排名加权合并：

```python
# RRF 公式：score = 1 / (k + rank)
# k=60 是常见默认值
```

**查询改写**: 用户消息发送前，先用 LLM 提取关键词短语（公司名、技能等），分别用于向量检索和 BM25 检索，提高命中率。

### 对话中的检索逻辑

```python
# 用户发送消息时
def chat(user_message, window_id):
    # 1. 查询改写：提取关键词
    keywords = extract_keywords(user_message)  # LLM 提取公司名、技能等
    
    # 2. 多路召回
    query_embedding = embed(user_message)
    
    vector_results = chroma_collection.query(           # 向量检索
        query_embeddings=[query_embedding],
        n_results=10,
        where={"window_id": window_id}
    )
    
    bm25_results = bm25_search(keywords, window_id)      # BM25 检索
    
    # 3. RRF 融合
    final_results = rrf_merge(vector_results, bm25_results, k=60)[:5]
    
    # 4. 组装上下文
    context = {
        "resume": current_resume_content,
        "retrieved_docs": final_results,              # 多路召回融合结果
        "conversation_summary": redis_summary,         # 历史总结
        "recent_messages": today_messages              # 当天消息
    }
    
    # 5. 调用 LLM
    response = llm_chat(context, user_message)
```

### Fallback

Chroma 数据丢失时，从 MySQL DocumentChunk 读取 chunk_text 原文，退化为**纯 BM25 召回**，保证服务不中断。

---

## 9. 对话历史总结与缓存方案

### 决策

引入 **Redis 7+** 存储历史对话总结内容。每天凌晨定时任务总结前一天的对话，当天内容保持原始粒度不总结。

### 数据流

```
请求对话上下文时：
  1. 从 Redis 读取历史总结（key: conv:{window_id}:summary）
  2. 从 MySQL 查询当天原始消息
  3. 合并：先历史总结 → 再当天消息

定时任务（每日凌晨）：
  1. 遍历所有活跃对话窗口
  2. 提取前一天未总结的消息
  3. 合并已有总结 → 调用 LLM 生成新总结
  4. 写入 Redis（覆盖旧总结）
```

### Redis 数据结构

| Key | Value | TTL |
|-----|-------|-----|
| `conv:{window_id}:summary` | `{"summary": "...", "last_summary_date": "2026-06-02", "last_msg_id": 456}` | 持久化 |
| `conv:{window_id}:lock` | `"1"` | 30 秒（定时任务互斥锁） |

### 理由

- 当天对话不总结，用户可查看完整原始记录
- 之前日期的对话压缩为总结，节省 LLM 上下文空间
- Redis 存储而非 MySQL，避免把大文本混入关系型数据库
- 定时任务只需要处理有新增消息的窗口，开销可控

### 注意事项

1. **Redis 持久化**: 总结是业务数据而非缓存，必须开启 AOF 持久化（appendfsync everysec）。Redis 丢失时：临时从 MySQL 读取最近 N 条消息作为上下文 → 异步触发 AI 重新生成总结 → 写回 Redis。用户无感知。
2. **当天消息兜底**: 单日消息超过 30 轮时，不等到凌晨定时任务，立即触发即时总结，避免上下文溢出。
3. **互斥锁**: Redis 分布式锁防止定时任务并发执行（key: `conv:{window_id}:lock`, TTL 30s）。
4. **总结最多保留 30 天**的原始消息粒度，超时的消息数据可归档清理。

### 备选方案

| 方案 | 缺点 |
|------|------|
| 不用总结，所有历史消息全量加载 | 长期对话上下文窗口溢出 |
| 总结存 MySQL 字段 | 大文本不适合关系型数据库，增加备份体积 |
| MongoDB 存消息+总结 | 引入新数据库，运维成本高 |

---

## 10. 小程序前端测试方案

| 测试层级 | 工具 | 用途 |
|---------|------|------|
| 单元测试 | Jest + miniprogram-simulate | 测试 Component/Page JS 逻辑 |
| UI 自动化 | Minium（微信官方） | 跨端回归测试 |
| E2E | miniprogram-automator | 模拟用户操作 |
| 真机调试 | 微信开发者工具 | 手动验证 |
