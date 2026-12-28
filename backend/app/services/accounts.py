from sqlalchemy.exc import IntegrityError
from typing import Literal
from fastapi import HTTPException
from sqlmodel import select, delete
from app.core.engine import SessionDep
from app.core.locks import lock_user
from app.models.user import AuthAccount, AuthProvider, User
from app.schemas.settings import ConnectedAccountRead

async def list_connected_accounts(session: SessionDep, user_id: int):
    """Return the member's connected accounts as ConnectedAccountRead, ordered by provider.

    Shared by GET settings and disconnect so both always show the same list.
    """
    read_connected_accounts = (
        await session.exec(
            select(AuthAccount)
            .where(AuthAccount.user_id == user_id)
            .order_by(AuthAccount.provider)
        )
    ).all()

    connected_accounts: list[ConnectedAccountRead] = [
        ConnectedAccountRead(
            provider=account.provider,
            username=account.username,
            url=account.url,
            show_on_profile=account.show_on_profile
        )
        for account in read_connected_accounts
    ]

    return connected_accounts

async def disconnect_account(user: User, session: SessionDep, provider: Literal["google", "github"]):
    """Delete the member's account for `provider` and return the accounts that remain.

    Returns the list unchanged if that provider isn't connected (checked first, so no 409).
    Raises 409 if it is the only account. Deleting the row frees the identity: signing in
    with it later creates a new member. `user` must come from LockedUserDep, so two simultaneous
    disconnects can't each delete one and leave the member with no account.
    """
    connected_accounts = await list_connected_accounts(session, user.id)

    if not any(account.provider == provider for account in connected_accounts):
        return connected_accounts

    if len(connected_accounts) <= 1:
        raise HTTPException(409, "Connect another account first")

    await session.exec(
        delete(AuthAccount).where(
            (AuthAccount.user_id == user.id) & (AuthAccount.provider == provider)
        )
    )
    await session.commit()

    remaining_accounts = await list_connected_accounts(session, user.id)
    return remaining_accounts

async def _link_conflict(session: SessionDep, user_id: int, provider: AuthProvider, account_id: str) -> str | None:
    """Return "linked" if the member already has this identity, "taken" if another member does, "provider" if
    the member has a different account of that provider, else None (free to link)."""
    owner = (await session.exec(
        select(AuthAccount.user_id).where(
            (AuthAccount.provider == provider) & (AuthAccount.provider_account_id == account_id)
        )
    )).first()
    if owner is not None:
        return "linked" if owner == user_id else "taken"

    has_provider = (await session.exec(
        select(AuthAccount.id).where((AuthAccount.user_id == user_id) & (AuthAccount.provider == provider))
    )).first()
    return "provider" if has_provider is not None else None


async def link_account(session: SessionDep, user_id: int, provider: AuthProvider, account_id: str, username: str, url: str | None):
    """Link a provider identity to a member. Returns None on success, else "taken" or "provider". Commits.

    "taken": the identity belongs to another member. "provider": the member already has another account of
    that provider. Linking an identity the member already has succeeds without a second row.
    """
    await lock_user(session, user_id)  # so two tabs can't both add the same provider

    conflict = await _link_conflict(session, user_id, provider, account_id)
    if conflict:
        return None if conflict == "linked" else conflict

    session.add(AuthAccount(
        user_id=user_id, provider=provider, provider_account_id=account_id,
        username=username, url=url, show_on_profile=False,
    ))
    try:
        await session.commit()
    except IntegrityError:
        # The unique constraints are the last line of defence: another request linked first. Report why.
        await session.rollback()
        conflict = await _link_conflict(session, user_id, provider, account_id)
        if conflict is None:
            raise
        return None if conflict == "linked" else conflict
    return None
