# 日志设计: AI 简历生成器

**日期**: 2026-06-04
**用途**: 规范日志记录策略，保证问题可排查

---

## 设计原则

1. **结构化 JSON** — 所有日志输出为 JSON 行，可直接被 `jq` 解析
2. **完整上下文** — 每条日志携带足够信息独立定位问题（不依赖时序关联）
3. **敏感数据标记** — 个人身份信息脱敏，AI 调用内容完整记录（debug 刚需）
4. **审计不可篡改** — 积分变更有独立审计日志追加写入

---

## 日志分类

| 类别 | Logger 名称 | 输出 | 用途 |
|------|-----------|------|------|
| 应用日志 | `app` | stdout | 常规业务日志 |
| 访问日志 | `app.access` | stdout | HTTP 请求 |
| AI 调用 | `app.ai` | stdout | LLM 请求/响应 |
| 积分审计 | `app.audit.points` | stdout | 积分变动记录 |

---

## 结构化字段规范

所有日志必须包含以下基础字段，在此基础上叠加业务字段：

### 基础字段

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| ts | string | ✅ | ISO8601 时间戳 |
| level | string | ✅ | DEBUG / INFO / WARN / ERROR |
| logger | string | ✅ | logger 名称 |
| correlation_id | string | ✅ | 请求链路追踪 ID |
| user_id | int | 尽量 | 已登录时必填 |
| duration_ms | int | 业务相关 | 操作耗时 |
| error | object | 异常时 | `{"type": "...", "message": "..."}` |

### 业务字段规则

| 类别 | 必须记录的字段 |
|------|--------------|
| HTTP | method, path, status_code, request_id |
| AI | model, prompt_preview, response_preview, token_in, token_out, success |
| RAG | strategy(hybrid/bm25), n_results, top_k_scores, retrieval_ms |
| Points | action_type, amount, balance_before, balance_after, order_no |
| Document | document_id, file_type, file_size, parse_status |

---

## 各层日志策略

### 1. HTTP 层（Middleware）

每个请求产生一条访问日志（请求结束时写）：

```
{"ts":"...", "level":"INFO", "logger":"app.access",
 "correlation_id":"req_x7k2m9", "user_id":42,
 "method":"POST", "path":"/api/v1/documents/upload",
 "status_code":200, "duration_ms":1234,
 "content_length": 2048}
```

**correlation_id 传递**:
- middleware 在请求入口生成 uuid4
- 注入到 `request.state.correlation_id`
- 通过 logging MDC / context var 传递给所有下层
- AI 调用时通过 HTTP header 传递给 LLM API（方便 provider 侧追踪）

### 2. AI 调用层（llm_client.py）

每条 LLM 请求产生两条日志（调用前 + 调用后）：

**请求**:
```
{"ts":"...","level":"INFO","logger":"app.ai",
 "correlation_id":"req_x7k2m9",
 "action":"chat", "model":"claude-sonnet-4",
 "system_preview":"你是一位专业的简历信息提取助手..." (前100字),
 "user_preview":"请解析以下文档内容..." (前100字),
 "user_length":5230, "temperature":0.1, "max_tokens":4000}
```

**响应**:
```
{"ts":"...","level":"INFO","logger":"app.ai",
 "correlation_id":"req_x7k2m9",
 "action":"chat", "model":"claude-sonnet-4",
 "token_in":1542, "token_out":389,
 "duration_ms":3420, "success":true,
 "response_preview":"{\n  \"personal_info\"" (前200字),
 "output_valid":true, "retry_attempt":0}
```

**失败**:
```
{"ts":"...","level":"ERROR","logger":"app.ai",
 "correlation_id":"req_x7k2m9",
 "action":"chat", "model":"claude-sonnet-4",
 "token_in":1542, "duration_ms":10234,
 "success":false,
 "error":{"type":"JSONParseError","message":"...", "retry_attempt":2},
 "raw_response":"...{截断的响应..."}
```

### 3. RAG 检索层

每次 RAG 多路召回产生一条日志：

```
{"ts":"...","level":"INFO","logger":"app.rag",
 "correlation_id":"req_x7k2m9", "user_id":42, "window_id":7,
 "strategy":"hybrid",
 "query":"帮我突出腾讯实习的技术贡献",
 "keywords":["腾讯","实习","技术贡献"],
 "vector_top_k":10, "bm25_top_k":10,
 "final_top_k":5, "retrieval_ms":230,
 "results":[
   {"chunk_id":101,"score":0.89,"section_type":"work_experience","document_name":"工作经历.docx"},
   {"chunk_id":204,"score":0.72,"section_type":"work_experience","document_name":"项目描述.docx"}
 ]}
```

**RAG 命中率监控**: 每天统计 `results` 不为空的检索占比，低于阈值说明 chunk 策略或 embedding 有问题。

### 4. 积分审计层（独立 Logger）

积分变动使用独立的 audit logger，每条日志同时写入 `stdout`：

```
{"ts":"...","level":"INFO","logger":"app.audit.points",
 "correlation_id":"req_x7k2m9", "user_id":42,
 "action_type":"chat_edit", "token_cost":283,
 "points_delta":-28, "balance_before":472, "balance_after":444,
 "action_id":156}
```

### 5. 业务异常层

```
{"ts":"...","level":"ERROR","logger":"app",
 "correlation_id":"req_x7k2m9", "user_id":42,
 "operation":"document_parse",
 "error":{"type":"ParseTimeout","message":"文档解析超时"},
 "context":{
   "document_id":12, "file_type":"pdf", "file_size":5242880,
   "parse_stage":"ai_extract", "retry_count":2
 }}
```

---

## 调试支持

### 按用户追踪

```bash
# 查看某个用户最近的所有操作
grep '"user_id":42' app.log | tail -50 | jq '.[] | {ts, level, logger, operation, duration_ms}'

# 追踪一次完整请求的链路
grep '"correlation_id":"req_x7k2m9"' app.log | jq '.'
```

### 按异常类型统计

```bash
# 统计各类型错误占比
grep '"level":"ERROR"' app.log | jq -r '.error.type' | sort | uniq -c | sort -rn
```

### AI 质量监控

```bash
# 查看 token 消耗趋势
grep '"logger":"app.ai"' app.log | jq '[.token_in, .token_out] | add'

# 查看 JSON 解析失败率
grep '"logger":"app.ai"' app.log | jq -r '.output_valid' | sort | uniq -c
```

---

## 敏感数据处理

| 数据类别 | 处理方式 | 说明 |
|---------|---------|------|
| 姓名、手机、邮箱 | 禁止记录 | 日志中自动替换为 `[REDACTED]` |
| AI prompt 内容 | 完整记录 | 排查 LLM 输出问题必需 |
| AI response 内容 | 记录前200字 | 全量记录太大，异常时记录完整 raw_response |
| 用户聊天内容 | 记录前100字 | 同上 |
| 微信 openid | 禁止记录 | 替代方案：记录 user_id |
| JWT token | 禁止记录 | 中间件层已过滤 Authorization header |
| 积分余额 | 完整记录 | 审计需求 |

**实现方式**: 在 `logging.py` 中实现 `sanitize(dict) -> dict` 函数，递归检查已知敏感字段名（`phone`, `email`, `openid`, `password`, `avatar_url`），替换值为 `[REDACTED]`。

---

## MVP 日志配置

```yaml
version: 1
formatters:
  json:
    class: app.core.logging.JSONFormatter
    format: "%(message)s"
handlers:
  console:
    class: logging.StreamHandler
    stream: ext://sys.stdout
    formatter: json
loggers:
  app:
    level: INFO
    handlers: [console]
  app.ai:
    level: DEBUG  # AI 调用记录完整信息
  app.audit.points:
    level: INFO
root:
  level: WARNING
```

**关键选择**:
- 只输出到 stdout（Docker 环境标准做法），日志收集由容器编排层负责
- AI logger 默认 `DEBUG` 级别，保留完整 prompt/response 细节
- 不引入 filebeat/fluentd，DAU < 1000 时 `grep + jq` 够用
