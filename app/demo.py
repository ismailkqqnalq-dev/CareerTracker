"""Herkese açık demo hesabının kilitlenmesini engelleyen küçük yardımcılar.

DEMO_ACCOUNT_EMAIL tanımlıysa o hesabın şifresi README'de yayımlanır; ziyaretçiler kayıtları
değiştirebilir ama şifreyi değiştirip, hesabı silip veya şifre sıfırlayıp başkalarını dışarıda bırakamaz.
"""

import os

from fastapi import status
from fastapi.responses import JSONResponse

DEMO_LOCKED_DETAIL = "Demo hesabında bu işlem kapalı."


def is_demo_email(email: str | None) -> bool:
    demo_email = os.getenv("DEMO_ACCOUNT_EMAIL", "").strip().casefold()
    return bool(demo_email) and (email or "").strip().casefold() == demo_email


def demo_locked_response() -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_403_FORBIDDEN,
        content={"detail": DEMO_LOCKED_DETAIL, "error_code": "demo_account_locked"},
    )
