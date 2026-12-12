"""scripts/seed_demo.py: tekrar çalıştırılabilir demo verisi, başka kullanıcılara dokunmaz."""

import importlib.util
from datetime import datetime
from pathlib import Path

from app.models.activities import Activity
from app.models.contacts import Contact
from app.models.opportunity import Opportunity
from app.models.opportunity_skills import OpportunitySkill
from app.models.skills import UserSkill
from app.models.tasks import Task
from app.models.users import User
from app.security import verify_password
from app.services.skill_catalog_service import seed_skill_catalog

_SPEC = importlib.util.spec_from_file_location(
    "seed_demo", Path(__file__).resolve().parents[1] / "scripts" / "seed_demo.py"
)
seed_demo_module = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(seed_demo_module)

DEMO_EMAIL = "demo@careertracker.app"


def _counts(db, user_id):
    return {
        "opportunities": db.query(Opportunity).filter_by(user_id=user_id).count(),
        "contacts": db.query(Contact).filter_by(user_id=user_id).count(),
        "tasks": db.query(Task).filter_by(user_id=user_id).count(),
        "activities": db.query(Activity).filter_by(user_id=user_id).count(),
        "user_skills": db.query(UserSkill).filter_by(user_id=user_id).count(),
    }


def test_seed_is_idempotent_and_leaves_other_users_alone(db_session):
    db = db_session
    seed_skill_catalog(db)
    other = User(email="other@example.com", hashed_password="x")
    db.add(other)
    db.flush()
    db.add(Opportunity(user_id=other.id, company="Başkasının Şirketi", position="Dev"))
    db.commit()
    other_before = _counts(db, other.id)

    first = seed_demo_module.seed_demo(db, DEMO_EMAIL, "FirstPass123", today=datetime(2026, 12, 12))
    demo = db.query(User).filter_by(email=DEMO_EMAIL).one()
    after_first = _counts(db, demo.id)
    second = seed_demo_module.seed_demo(db, " Demo@CareerTracker.app ", "SecondPass456", today=datetime(2026, 12, 12))
    after_second = _counts(db, demo.id)

    assert first == second
    assert after_first == after_second
    assert after_second == {
        "opportunities": 8, "contacts": 4, "tasks": 7, "activities": 8, "user_skills": 7,
    }
    assert first["skipped_skills"] == 0
    assert db.query(User).filter_by(email=DEMO_EMAIL).count() == 1
    assert db.query(OpportunitySkill).join(
        Opportunity, OpportunitySkill.opportunity_id == Opportunity.id
    ).filter(Opportunity.user_id == demo.id).count() == first["opportunity_skills"]
    db.refresh(demo)
    assert verify_password("SecondPass456", demo.hashed_password)
    assert not verify_password("FirstPass123", demo.hashed_password)
    assert _counts(db, other.id) == other_before
    assert db.query(Opportunity).filter_by(user_id=other.id).one().company == "Başkasının Şirketi"


def test_seed_skips_skills_missing_from_the_catalog(db_session):
    result = seed_demo_module.seed_demo(db_session, DEMO_EMAIL, "FirstPass123", today=datetime(2026, 12, 12))

    assert result["opportunities"] == 8
    assert result["profile_skills"] == 0
    assert result["opportunity_skills"] == 0
    assert result["skipped_skills"] > 0
