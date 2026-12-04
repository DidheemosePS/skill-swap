import asyncio
import os
import pytest
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import create_async_engine
from sqlmodel.ext.asyncio.session import AsyncSession

# A migrated, disposable database: never the dev one. Example:
# TEST_DATABASE_URL=postgresql+asyncpg://myuser:password@localhost:5432/skillswap_test uv run pytest
# (or set it in backend/.env)
load_dotenv()
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL")


@pytest.fixture
def in_rollback():
    """Runs an async test body against a session whose writes are always rolled back."""
    if not TEST_DATABASE_URL:
        pytest.skip("TEST_DATABASE_URL is not set")

    def run(body):
        async def wrapper():
            engine = create_async_engine(TEST_DATABASE_URL)
            async with engine.connect() as conn:
                transaction = await conn.begin()
                try:
                    # Savepoints let code under test commit while the outer transaction still rolls everything back.
                    async with AsyncSession(bind=conn, expire_on_commit=False, join_transaction_mode="create_savepoint") as session:
                        await body(session)
                finally:
                    await transaction.rollback()
            await engine.dispose()

        asyncio.run(wrapper())

    return run


@pytest.fixture
def api(in_rollback):
    """Runs an async test body with an HTTP client for the app; its database is the rolled-back test session."""
    import httpx
    from app.core.engine import get_session
    from main import app

    def run(body):
        async def with_client(session):
            async def test_session():
                yield session
            app.dependency_overrides[get_session] = test_session
            try:
                async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
                    await body(client, session)
            finally:
                app.dependency_overrides.clear()

        in_rollback(with_client)

    return run
