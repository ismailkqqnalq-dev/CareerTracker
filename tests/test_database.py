from app.database.session import create_database_engine, normalize_database_url


def test_sqlite_engine_enables_foreign_key_cascades():
    engine = create_database_engine("sqlite:///:memory:")
    try:
        with engine.connect() as connection:
            assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1
    finally:
        engine.dispose()


def test_normalize_database_url_rewrites_postgres_scheme():
    assert (
        normalize_database_url("postgres://user:pass@ep.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg2://user:pass@ep.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://user:pass@ep.neon.tech/neondb")
        == "postgresql+psycopg2://user:pass@ep.neon.tech/neondb"
    )
    assert (
        normalize_database_url("postgresql+psycopg2://user:pass@ep.neon.tech/neondb")
        == "postgresql+psycopg2://user:pass@ep.neon.tech/neondb"
    )
    assert normalize_database_url("sqlite:///careertracker.db") == "sqlite:///careertracker.db"


def test_postgresql_engine_enables_pool_pre_ping_and_recycle_by_default():
    engine = create_database_engine("postgresql://user:pass@localhost:5432/careertracker")
    try:
        assert engine.pool._pre_ping is True
        assert engine.pool._recycle == 300
    finally:
        engine.dispose()


def test_postgresql_engine_allows_pool_overrides():
    engine = create_database_engine(
        "postgresql://user:pass@localhost:5432/careertracker",
        pool_pre_ping=False,
        pool_recycle=60,
    )
    try:
        assert engine.pool._pre_ping is False
        assert engine.pool._recycle == 60
    finally:
        engine.dispose()

