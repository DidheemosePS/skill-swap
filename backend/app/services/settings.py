from sqlmodel import select
from app.core.engine import SessionDep
from app.core.errors import unprocessable
from app.models.availability import AvailabilitySlot
from app.models.skill import Skill, SkillKind, UserSkill
from app.models.user import AuthAccount, User
from app.schemas.availability import SlotInput
from app.schemas.settings import AvailabilityRead, SettingsUpdate, UserSkillRead
from app.schemas.skill import SkillRead
from app.services.accounts import list_connected_accounts
from app.services.availability import DAYS, replace_availability
from app.services.skills import replace_skills, resolve_skills

async def get_settings(session: SessionDep, user: User):
    """Return the member's profile, skills (sorted by name), weekly hours and connected accounts as settings data.

    Raises 422 if the member hasn't onboarded. Read-only.
    """
    if not user.is_onboarded:
        raise unprocessable("onboarding", "User has not completed onboarding")

    user_skills = (
        await session.exec(
            select(UserSkill, Skill)
            .join(Skill, UserSkill.skill_id == Skill.id)
            .where(UserSkill.user_id == user.id)
            .order_by(Skill.name)
        )
    ).all()

    teach: list[UserSkillRead] = []
    learn: list[UserSkillRead] = []

    for user_skill, skill in user_skills:
        entry = UserSkillRead(
            skill=SkillRead(
                id=skill.id,
                name=skill.name,
                category=skill.category,
            ),
            proficiency=user_skill.proficiency,
        )

        if user_skill.kind == SkillKind.TEACH:
            teach.append(entry)
        elif user_skill.kind == SkillKind.LEARN:
            learn.append(entry)

    read_availability_slots = (
        await session.exec(
            select(AvailabilitySlot)
            .where(AvailabilitySlot.user_id == user.id)
            .order_by(AvailabilitySlot.weekday, AvailabilitySlot.start_hour)
        )
    ).all()

    availability_slots: list[SlotInput] = [
        SlotInput(
            day=DAYS[slot.weekday],
            start_hour=slot.start_hour
        )
        for slot in read_availability_slots
    ]

    availability = AvailabilityRead(timezone=user.timezone, slots=availability_slots)

    connected_accounts = await list_connected_accounts(session, user.id)

    return {
        "name": user.name,
        "headline": user.headline or "",
        "bio": user.bio or "",
        "teach_skills": teach,
        "learn_skills": learn,
        "availability": availability,
        "connected_accounts": connected_accounts
    }

async def validate_settings(session: SessionDep, user: User, body: SettingsUpdate):
    """Check a settings update and return the resolved skill entries, changing nothing the member can see.

    Raises 422 if the member hasn't onboarded, names a provider they haven't connected, or sends bad skills.
    Providers left out of the body are fine. New custom skills are added to the session but not committed.
    """
    if not user.is_onboarded:
        raise unprocessable("onboarding", "User has not completed onboarding")

    connected_accounts = set(   
        (
            await session.exec(
                select(AuthAccount.provider).where(AuthAccount.user_id == user.id)
            )
        ).all()
    )

    requested_providers = {a.provider for a in body.connected_accounts}
    missing = requested_providers - connected_accounts

    if missing:
        raise unprocessable(
            "connected_accounts",
            f"Provider not found in connected accounts: {', '.join(p.value for p in sorted(missing, key=lambda p: p.value))}",
        )

    resolved_skills = await resolve_skills(session, user, body.teach_skills, body.learn_skills)

    return resolved_skills

async def save_settings(session: SessionDep, user: User, body: SettingsUpdate):
    """Validate, then save profile, skills, hours and account visibility in one transaction. Commits once.

    Nothing on the member changes until validation passes. `user` must come from LockedUserDep so two saves can't interleave.
    """
    entries = await validate_settings(session, user, body)

    user.name = body.name
    user.headline = body.headline
    user.bio = body.bio

    await replace_skills(session, user.id, entries)
    await replace_availability(session, user, body.availability.timezone, body.availability.slots)

    accounts = (
        await session.exec(
            select(AuthAccount).where(AuthAccount.user_id == user.id)
        )
    ).all()

    accounts_by_provider = {account.provider: account for account in accounts}

    for item in body.connected_accounts:
        row = accounts_by_provider[item.provider]
        row.show_on_profile = item.show_on_profile

    await session.commit()
    return await get_settings(session, user)