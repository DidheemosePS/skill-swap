from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from app.api.v1.router import api_router
from app.core.engine import SessionDep, engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Check the database on startup and dispose the engine on shutdown.

    Fails fast with a RuntimeError, because a server without its database can't serve anything useful.
    Tables come from Alembic migrations (uv run alembic upgrade head), never from create_all.
    """
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except Exception as exc:
        raise RuntimeError("Can't reach the database. Check DATABASE_URL in backend/.env and that Postgres is running.") from exc
    yield
    await engine.dispose()

app = FastAPI(title="skill-swap-api", lifespan=lifespan)
app.include_router(api_router)

@app.get("/health", name="health_check", tags=["health_check"])
async def health_check(session: SessionDep):
    """Report database connectivity. No session needed; 503 when the database is down, so load balancers stop sending traffic."""
    try:
        result = await session.exec(text("SELECT 1"))
        return {"status": "healthy", "database": "connected", "result": result.first()[0]}
    except Exception as e:
        raise HTTPException(503, {"status": "unhealthy", "error": str(e)})