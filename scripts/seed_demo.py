"""Herkese açık demo hesabını örnek verilerle (yeniden) doldurur.

Kullanım:
    python scripts/seed_demo.py --email demo@careertracker.app --password <şifre>
Şifre --password yerine DEMO_ACCOUNT_PASSWORD ortam değişkeninden de verilebilir.
Veritabanı, uygulamanın kullandığı DATABASE_URL ile seçilir.

Betik tekrar çalıştırılabilir: kullanıcı varsa yalnızca o kullanıcının kayıtları silinir,
şifresi sıfırlanır ve örnek veri yeniden yazılır. Başka kullanıcılara dokunulmaz.
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import datetime, time, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.models.activities import Activity  # noqa: E402
from app.models.contacts import Contact  # noqa: E402
from app.models.email_insights import EmailSuggestion, InboundAddress  # noqa: E402
from app.models.opportunity import Opportunity  # noqa: E402
from app.models.opportunity_skills import OpportunitySkill  # noqa: E402
from app.models.password_reset_tokens import PasswordResetToken  # noqa: E402
from app.models.refresh_tokens import RefreshToken  # noqa: E402
from app.models.skills import PersonalSkillAlias, Skill, SkillSuggestion, UserSkill  # noqa: E402
from app.models.tasks import Task  # noqa: E402
from app.models.users import User  # noqa: E402
from app.security import hash_password  # noqa: E402

# (şirket, pozisyon, tür, durum, kaç gün önce başvuruldu, maaş, şehir, son temas kaç gün önce, beceriler)
OPPORTUNITIES = (
    ("Anadolu Yazılım", "Backend Geliştirici (Python)", "İş", "Teknik mülakat", 12, 85000, "İstanbul", 2,
     ("Python", "FastAPI", "PostgreSQL", "Docker")),
    ("Kuzey Teknoloji", "Full Stack Geliştirici", "İş", "Ön görüşme", 20, 90000, "Ankara", 9,
     ("React", "JavaScript", "REST API", "Git")),
    ("Marmara Dijital", "Yazılım Stajyeri", "Staj", "Başvuruldu", 5, None, "İstanbul", None,
     ("Python", "Git", "SQL")),
    ("Ege Bulut Sistemleri", "DevOps Mühendisi", "İş", "Son mülakat", 35, 110000, "İzmir", 3,
     ("Docker", "Kubernetes", "Linux", "CI/CD")),
    ("Boğaziçi Analitik", "Veri Mühendisi", "İş", "Teklif", 58, 105000, "İstanbul", 4,
     ("Python", "SQL", "PostgreSQL")),
    ("Karadeniz Mobil", "React Geliştirici", "Freelance", "Reddedildi", 75, 60000, "Uzaktan", 40,
     ("React", "TypeScript")),
    ("Orion Software GmbH", "Software Engineer", "İş", "Reddedildi", 95, 4500, "Berlin", 70,
     ("Python", "AWS", "Docker")),
    ("Trakya Fintek", "Backend Stajyeri", "Staj", "Ön görüşme", 28, None, "Uzaktan", 14,
     ("Python", "SQLAlchemy", "Git")),
)

# (ad, rol, e-posta, linkedin, bağlı olduğu şirketin sırası)
CONTACTS = (
    ("Elif Yıldız", "İK Uzmanı", "elif.yildiz@example.com", "https://www.linkedin.com/in/elif-yildiz-demo", 0),
    ("Mert Kaya", "Mühendislik Yöneticisi", "mert.kaya@example.com", "https://www.linkedin.com/in/mert-kaya-demo", 0),
    ("Zeynep Arslan", "Teknik İşe Alım Uzmanı", "zeynep.arslan@example.com", None, 3),
    ("Can Demir", "Veri Ekibi Lideri", "can.demir@example.com", "https://www.linkedin.com/in/can-demir-demo", 4),
)

# (açıklama, şirket sırası, bugüne göre gün farkı, tamamlandı mı)
TASKS = (
    ("Teknik mülakat için algoritma soruları tekrar et", 0, -2, False),
    ("Teşekkür e-postası gönder", 1, -1, False),
    ("Portföy bağlantısını güncelle", 2, 0, False),
    ("Son mülakat için sistem tasarımı çalış", 3, 2, False),
    ("Teklif mektubunu incele ve yanıt ver", 4, 5, False),
    ("Başvuru formunu doldur", 2, -6, True),
    ("Ön görüşme notlarını özetle", 7, -10, True),
)

# (şirket sırası, tür, kaç gün önce, not, kişi sırası veya None)
ACTIVITIES = (
    (0, "Mülakat", 7, "İK ile ilk telefon görüşmesi tamamlandı; teknik mülakat planlandı.", 0),
    (0, "E-posta", 2, "Teknik mülakat davetine onay verildi.", 0),
    (1, "Görüşme", 9, "Ön görüşme: ekip yapısı ve React yığını konuşuldu.", None),
    (3, "Mülakat", 14, "Teknik mülakat: Docker ve Kubernetes soruları iyi geçti.", 2),
    (4, "Mülakat", 25, "Son mülakat; veri ekibi lideriyle tanışıldı.", 3),
    (4, "Not", 4, "Teklif geldi: maaş ve yan haklar değerlendirilecek.", 3),
    (5, "E-posta", 40, "Ret e-postası alındı; geri bildirim istendi.", None),
    (7, "Not", 14, "Ön görüşme olumlu geçti, ikinci tur bekleniyor.", None),
)

# (beceri, seviye, deneyim yılı)
PROFILE_SKILLS = (
    ("Python", "advanced", 3.0),
    ("FastAPI", "intermediate", 1.5),
    ("SQL", "intermediate", 2.0),
    ("PostgreSQL", "intermediate", 1.5),
    ("React", "intermediate", 1.0),
    ("Docker", "intermediate", 1.0),
    ("Git", "advanced", 3.0),
)


def _day(today: datetime, offset: int) -> datetime:
    return datetime.combine((today + timedelta(days=offset)).date(), time.min)


def _wipe_user_records(db: Session, user_id: int) -> None:
    """Yalnızca verilen kullanıcıya ait kayıtları, bağımlılık sırasıyla siler."""
    owned_opportunities = db.query(Opportunity.id).filter(Opportunity.user_id == user_id)
    db.query(EmailSuggestion).filter(EmailSuggestion.user_id == user_id).delete(synchronize_session=False)
    db.query(InboundAddress).filter(InboundAddress.user_id == user_id).delete(synchronize_session=False)
    db.query(Activity).filter(Activity.user_id == user_id).delete(synchronize_session=False)
    db.query(Task).filter(Task.user_id == user_id).delete(synchronize_session=False)
    db.query(Contact).filter(Contact.user_id == user_id).delete(synchronize_session=False)
    db.query(OpportunitySkill).filter(
        OpportunitySkill.opportunity_id.in_(owned_opportunities)
    ).delete(synchronize_session=False)
    db.query(Opportunity).filter(Opportunity.user_id == user_id).delete(synchronize_session=False)
    db.query(UserSkill).filter(UserSkill.user_id == user_id).delete(synchronize_session=False)
    db.query(PersonalSkillAlias).filter(PersonalSkillAlias.user_id == user_id).delete(synchronize_session=False)
    db.query(SkillSuggestion).filter(SkillSuggestion.user_id == user_id).delete(synchronize_session=False)
    db.query(Skill).filter(Skill.owner_user_id == user_id).delete(synchronize_session=False)
    db.query(RefreshToken).filter(RefreshToken.user_id == user_id).delete(synchronize_session=False)
    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user_id).delete(synchronize_session=False)


def seed_demo(db: Session, email: str, password: str, today: datetime | None = None) -> dict[str, int]:
    """Demo kullanıcısını oluşturur veya sıfırlar ve örnek veriyi yazar; sayıları döndürür."""
    today = today or datetime.now()
    normalized_email = email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()

    try:
        if user is None:
            user = User(email=normalized_email, hashed_password=hash_password(password))
            db.add(user)
            db.flush()
        else:
            _wipe_user_records(db, user.id)
            user.hashed_password = hash_password(password)
            user.is_active = True

        shared_skills = {
            skill.name: skill
            for skill in db.query(Skill).filter(Skill.owner_user_id.is_(None)).all()
        }

        opportunities = []
        skipped_skills = set()
        links = 0
        for company, position, kind, status, applied_days_ago, salary, location, contact_days_ago, skill_names in OPPORTUNITIES:
            opportunity = Opportunity(
                user_id=user.id,
                company=company,
                position=position,
                type=kind,
                status=status,
                application_date=_day(today, -applied_days_ago),
                salary=salary,
                location=location,
                last_contact_date=None if contact_days_ago is None else _day(today, -contact_days_ago),
            )
            db.add(opportunity)
            db.flush()
            opportunities.append(opportunity)
            for name in skill_names:
                skill = shared_skills.get(name)
                if skill is None:
                    skipped_skills.add(name)
                    continue
                db.add(OpportunitySkill(opportunity_id=opportunity.id, skill_id=skill.id))
                links += 1

        contacts = []
        for name, role, contact_email, linkedin, opportunity_index in CONTACTS:
            contact = Contact(
                user_id=user.id,
                name=name,
                role=role,
                email=contact_email,
                linkedin=linkedin,
                opportunity_id=opportunities[opportunity_index].id,
            )
            db.add(contact)
            contacts.append(contact)
        db.flush()

        for description, opportunity_index, offset, done in TASKS:
            db.add(Task(
                user_id=user.id,
                opportunity_id=opportunities[opportunity_index].id,
                description=description,
                due_date=_day(today, offset),
                is_completed=done,
            ))

        for opportunity_index, kind, days_ago, notes, contact_index in ACTIVITIES:
            db.add(Activity(
                user_id=user.id,
                opportunity_id=opportunities[opportunity_index].id,
                contact_id=None if contact_index is None else contacts[contact_index].id,
                activity_type=kind,
                dates=_day(today, -days_ago),
                notes=notes,
            ))

        profile_skills = 0
        for name, level, years in PROFILE_SKILLS:
            skill = shared_skills.get(name)
            if skill is None:
                skipped_skills.add(name)
                continue
            db.add(UserSkill(user_id=user.id, skill_id=skill.id, proficiency_level=level, years_experience=years))
            profile_skills += 1

        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "opportunities": len(opportunities),
        "contacts": len(contacts),
        "tasks": len(TASKS),
        "activities": len(ACTIVITIES),
        "profile_skills": profile_skills,
        "opportunity_skills": links,
        "skipped_skills": len(skipped_skills),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Demo hesabını örnek verilerle sıfırlar ve doldurur.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--password", default=None, help="Verilmezse DEMO_ACCOUNT_PASSWORD kullanılır.")
    args = parser.parse_args()

    password = args.password or os.getenv("DEMO_ACCOUNT_PASSWORD")
    if not password:
        parser.error("Şifre için --password veya DEMO_ACCOUNT_PASSWORD gerekli.")

    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        counts = seed_demo(db, args.email, password)
    finally:
        db.close()

    print(f"Demo hesabı hazır: {args.email.strip().lower()}")
    for name, value in counts.items():
        print(f"  {name}: {value}")
    if counts["skipped_skills"]:
        print("  Not: bazı beceriler katalogda bulunamadı ve atlandı.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
