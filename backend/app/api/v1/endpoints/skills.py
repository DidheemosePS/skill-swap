from typing import List

from fastapi import APIRouter
from sqlmodel import select
from app.models.skill import Skill
from app.core.engine import SessionDep
from app.schemas.skill import SkillRead
from app.api.v1.deps import CurrentUserDep

skills = APIRouter(tags=["skills"])

@skills.get("/skills", response_model=List[SkillRead])
async def list_skills(session: SessionDep, _: CurrentUserDep):
    """List the curated skill catalog, sorted by category then name; members' custom skills are excluded.

    Requires a session; 401 otherwise.
    """
    result = await session.exec(
        select(Skill)
        .where(Skill.is_custom.is_(False))
        .order_by(Skill.category, Skill.name)
    )
    return result.all()