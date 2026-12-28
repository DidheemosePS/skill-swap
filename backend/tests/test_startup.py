import asyncio
import pytest
import main


class FakeConnection:
    async def execute(self, *args):
        pass


class FakeEngine:
    """Stands in for the real engine; `down` makes connecting fail like an unreachable database."""
    def __init__(self, down):
        self.down = down
        self.disposed = False

    def connect(self):
        engine = self

        class Context:
            async def __aenter__(self):
                if engine.down:
                    raise ConnectionRefusedError("database is down")
                return FakeConnection()

            async def __aexit__(self, *args):
                pass

        return Context()

    async def dispose(self):
        self.disposed = True


def test_startup_fails_with_a_clear_message_when_the_database_is_down(monkeypatch):
    monkeypatch.setattr(main, "engine", FakeEngine(down=True))

    async def start():
        async with main.lifespan(main.app):
            pass

    with pytest.raises(RuntimeError, match="Can't reach the database"):
        asyncio.run(start())


def test_startup_succeeds_and_disposes_the_engine_on_shutdown_when_the_database_is_up(monkeypatch):
    engine = FakeEngine(down=False)
    monkeypatch.setattr(main, "engine", engine)

    async def start():
        async with main.lifespan(main.app):
            pass

    asyncio.run(start())
    assert engine.disposed
