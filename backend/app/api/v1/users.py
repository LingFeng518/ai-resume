"""用户信息 API"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_user
from app.core.database import get_db
from app.core.logging import get_logger
from app.models.user import User
from app.services.points_service import get_balance

router = APIRouter()
logger = get_logger("app.api.users")


class UserProfileResponse(BaseModel):
    user_id: int
    nickname: str | None = None
    avatar_url: str | None = None
    balance: int = 0


@router.get("/me", response_model=UserProfileResponse)
async def get_my_profile(
    user_id: int = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    """获取当前用户信息（头像、昵称、积分余额）"""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        from app.core.errors import AppError
        raise AppError("用户不存在", status_code=404)

    balance = await get_balance(db, user_id)

    return UserProfileResponse(
        user_id=user.id,
        nickname=user.nickname,
        avatar_url=user.avatar_url,
        balance=balance,
    )
