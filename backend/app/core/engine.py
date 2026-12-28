import os
from typing import Annotated
from dotenv import load_dotenv
from fastapi import Depends
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set. Copy backend/.env.example to backend/.env and fill it in.")
# SQL logging only when ENVIRONMENT is explicitly "development", so a missing setting never logs queries in production.
IS_DEVELOPMENT = os.getenv("ENVIRONMENT") == "development"

# One connection pool for the whole app.
engine = create_async_engine(DATABASE_URL, echo=IS_DEVELOPMENT)

# expire_on_commit=False: objects stay readable after a commit, so an endpoint can return what it just saved.
async_session_maker = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False
)

async def get_session():
    """Yield one database session per request, closed when the request ends; tests swap it for a rolled-back one."""
    async with async_session_maker() as session:
        yield session
        
SessionDep = Annotated[AsyncSession, Depends(get_session)]
