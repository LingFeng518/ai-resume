"""微信登录 API"""

from fastapi import APIRouter, Depends
from httpx import AsyncClient
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import create_token
from app.core.config import settings
from app.core.database import get_db
from app.core.errors import AuthError, AppError
from app.core.logging import get_logger
from app.models.user import User

router = APIRouter()
logger = get_logger("app")


class LoginRequest(BaseModel):
    code: str
    nickname: str | None = None
    avatar_url: str | None = None


class LoginResponse(BaseModel):
    token: str
    user_id: int
    nickname: str | None = None
    avatar_url: str | None = None
    is_new: bool


@router.post("/login", response_model=LoginResponse)
async def wechat_login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    """微信登录: wx.login → jscode2session → JWT"""
    if not settings.WECHAT_APPID or not settings.WECHAT_SECRET:
        raise AppError("微信登录未配置")

    async with AsyncClient() as client:
        resp = await client.get(
            "https://api.weixin.qq.com/sns/jscode2session",
            params={
                "appid": settings.WECHAT_APPID,
                "secret": settings.WECHAT_SECRET,
                "js_code": req.code,
                "grant_type": "authorization_code",
            },
        )
        data = resp.json()

    if "openid" not in data:
        logger.error("微信登录失败", extra={"response": data})
        # 开发模式：模拟登录
        if settings.DEBUG:
            logger.warning("开发模式：使用模拟 openid")
            openid = f"dev_openid_{req.code[-8:]}"
        else:
            raise AuthError("微信登录失败，请重试")
    else:
        openid = data["openid"]

    result = await db.execute(select(User).where(User.wechat_openid == openid))
    user = result.scalar_one_or_none()

    is_new = False
    if user is None:
        user = User(wechat_openid=openid)
        db.add(user)
        await db.flush()
        is_new = True

    # 每次登录更新用户信息
    if req.nickname:
        user.nickname = req.nickname
    if req.avatar_url:
        user.avatar_url = req.avatar_url

    token = create_token(user.id)
    return LoginResponse(
        token=token,
        user_id=user.id,
        nickname=user.nickname,
        avatar_url=user.avatar_url,
        is_new=is_new,
    )
