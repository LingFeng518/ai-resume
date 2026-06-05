"""简历 API — 生成、查询、预览、导出"""

import json
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_user
from app.core.database import get_db
from app.core.errors import AppError
from app.core.logging import get_logger
from app.models.conversation import ChatMessage, ConversationWindow
from app.models.resume import Resume
from app.services.llm_client import llm_client
from app.services.points_stub import points_stub

router = APIRouter()
logger = get_logger("app.api.resumes")


class GenerateRequest(BaseModel):
    window_id: int
    personal_info: dict = {}
    work_experience: list = []
    projects: list = []
    education: list = []
    skills: list = []


@router.post("/generate")
async def generate_resume(
    req: GenerateRequest,
    user_id: int = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """根据解析数据生成第一版简历"""
    # 验证窗口
    result = await db.execute(
        select(ConversationWindow).where(
            ConversationWindow.id == req.window_id,
            ConversationWindow.user_id == user_id,
        )
    )
    window = result.scalar_one_or_none()
    if not window:
        raise AppError("对话窗口不存在", status_code=404)
    if window.resume_id:
        raise AppError("该窗口已有简历，请直接对话修改")

    # 组装 prompt
    extracted = {
        "personal_info": req.personal_info,
        "work_experience": req.work_experience,
        "projects": req.projects,
        "education": req.education,
        "skills": req.skills,
    }

    prompt = (
        f"## 用户文档提取的信息\n\n"
        f"```json\n{json.dumps(extracted, ensure_ascii=False, indent=2)}\n```\n\n"
        f"请根据上述信息生成一份完整的简历 JSON。"
    )

    # 调用 LLM 生成简历
    try:
        system_prompt = _load_prompt("resume_generate")
        result = await llm_client.chat(
            system_prompt=system_prompt,
            user_prompt=prompt,
            temperature=0.3,
            max_tokens=4000,
            response_format="json",
        )
    except Exception as e:
        logger.error("简历生成失败", extra={"error": str(e)})
        raise AppError("简历生成失败，请重试")

    # 解析 LLM 输出
    parsed = llm_client.parse_json(result["content"])
    if not parsed:
        logger.error("LLM 输出解析失败", extra={"content": result["content"][:500]})
        raise AppError("简历生成异常，请重试")

    # 确保必需字段
    content = {
        "personal_info": {**parsed.get("personal_info", {}), **req.personal_info},
        "work_experience": parsed.get("work_experience", req.work_experience),
        "projects": parsed.get("projects", req.projects),
        "education": parsed.get("education", req.education),
        "skills": parsed.get("skills", req.skills),
    }

    # 创建简历
    resume_code = f"RS{uuid.uuid4().hex[:8].upper()}"
    resume = Resume(
        resume_code=resume_code,
        user_id=user_id,
        window_id=req.window_id,
        content=content,
        version=1,
        template_id="template_default",
        status="editing",
    )
    db.add(resume)
    await db.flush()

    # 关联窗口
    window.resume_id = resume.id
    window.title = f"{content['personal_info'].get('name', '未命名')}的简历"

    # 添加欢迎消息
    name = content["personal_info"].get("name", "")
    work_count = len(content["work_experience"])
    project_count = len(content["projects"])
    welcome = (
        f"✅ 简历已生成！{f'共识别 {work_count} 段工作经历、{project_count} 个项目经验。' if work_count or project_count else ''}\n\n"
        f"你可以直接对我说：\n"
        f"- 「修改工作经历中的描述，突出量化成果」\n"
        f"- 「在项目经历中补充技术栈」\n"
        f"- 「帮我润色整个简历」\n"
        f"- 「调整技能列表顺序」"
    )
    assistant_msg = ChatMessage(
        window_id=req.window_id,
        role="assistant",
        content=welcome,
        token_cost=result["token_in"] + result["token_out"],
    )
    db.add(assistant_msg)
    await db.flush()

    # 扣除积分
    token_cost = points_stub.calc_token_cost(result["token_in"], result["token_out"])
    await points_stub.deduct(user_id, token_cost, action_type="resume_generate")

    return {
        "resume_id": resume.id,
        "resume_code": resume_code,
        "version": 1,
        "message_id": assistant_msg.id,
        "welcome": welcome,
    }


def _load_prompt(name: str) -> str:
    from pathlib import Path
    path = Path(__file__).parent.parent.parent / "prompts" / f"{name}.md"
    if not path.exists():
        return ""
    content = path.read_text(encoding="utf-8")
    parts = content.split("---")
    return parts[-1].strip() if len(parts) > 1 else content.strip()


@router.get("/by-window/{window_id}")
async def get_resume_by_window(
    window_id: int,
    user_id: int = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """获取窗口关联的简历"""
    result = await db.execute(
        select(ConversationWindow).where(
            ConversationWindow.id == window_id,
            ConversationWindow.user_id == user_id,
        )
    )
    window = result.scalar_one_or_none()
    if not window or not window.resume_id:
        raise AppError("简历不存在", status_code=404)

    resume_result = await db.execute(
        select(Resume).where(Resume.id == window.resume_id)
    )
    resume = resume_result.scalar_one_or_none()
    if not resume:
        raise AppError("简历不存在", status_code=404)

    return {
        "id": resume.id,
        "resume_code": resume.resume_code,
        "content": resume.content,
        "version": resume.version,
        "template_id": resume.template_id,
        "status": resume.status,
        "updated_at": resume.updated_at.isoformat() if resume.updated_at else None,
    }


@router.get("/{resume_id}")
async def get_resume(
    resume_id: int,
    user_id: int = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """获取简历详情"""
    result = await db.execute(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == user_id)
    )
    resume = result.scalar_one_or_none()
    if not resume:
        raise AppError("简历不存在", status_code=404)
    return {
        "id": resume.id,
        "resume_code": resume.resume_code,
        "content": resume.content,
        "version": resume.version,
        "template_id": resume.template_id,
        "status": resume.status,
        "created_at": resume.created_at.isoformat() if resume.created_at else None,
        "updated_at": resume.updated_at.isoformat() if resume.updated_at else None,
    }


class ExportRequest(BaseModel):
    template_id: str = "template_default"


@router.post("/export/{window_id}")
async def export_pdf(
    window_id: int,
    req: ExportRequest,
    user_id: int = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """导出 PDF（桩实现，生产环境使用 WeasyPrint）"""
    from fastapi.responses import Response
    return Response(
        content=b"PDF content placeholder",
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=resume.pdf"},
    )
