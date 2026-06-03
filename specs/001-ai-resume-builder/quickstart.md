# 快速开始: AI 简历生成器

**分支**: `001-ai-resume-builder`
**日期**: 2026-06-03

---

## 环境要求

- Python 3.11+
- MySQL 8.0+
- 微信小程序开发者工具
- 微信小程序 AppID

## 后端启动

```bash
# 克隆并切换到分支
git checkout 001-ai-resume-builder

# 安装后端依赖
cd backend
pip install -r requirements.txt
pip install -r requirements-dev.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env: 配置数据库连接、LLM API Key、微信 AppID/Secret

# 初始化数据库
alembic upgrade head

# 启动开发服务器
uvicorn app.main:app --reload --port 8000

# 运行测试
pytest tests/ -v --cov=app
```

## 环境变量

| 变量 | 说明 | 示例 |
|------|------|------|
| DATABASE_URL | MySQL 连接 | mysql+aiomysql://user:pass@localhost:3306/resume |
| WECHAT_APPID | 微信小程序 AppID | wx1234567890abcdef |
| WECHAT_SECRET | 微信小程序 Secret | abcdef1234567890 |
| LLM_API_KEY | LLM API 密钥 | sk-xxx |
| LLM_API_URL | LLM API 地址 | https://api.xxx.com/v1 |
| POINTS_EXCHANGE_RATE | Token→积分汇率 | 1000:10 |
| FREE_POINTS | 新用户免费积分 | 500 |

## 相关文档

- [spec.md](spec.md) — 功能规格
- [plan.md](plan.md) — 实现计划
- [data-model.md](data-model.md) — 数据模型
- [research.md](research.md) — 技术调研
