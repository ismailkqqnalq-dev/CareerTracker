"""Satır içi bölüm etiketleri, olumsuzlanmış beceriler ve yalın "Excel" eşleşmesi."""

import pytest

from app.services.job_text_analysis_service import analyze_job_text
from app.services.skill_catalog_service import seed_skill_catalog


def _sections(db_session, text):
    """Beceri adı -> o satırlardaki bölümler (satır sırasıyla)."""
    seed_skill_catalog(db_session)
    result = analyze_job_text(db_session, user_id=1, text=text)
    return {
        item["name"]: [occ["section"] for occ in item["occurrences"]]
        for item in result["skills"]
    }, result


# --- 1. Satır içi bölüm etiketleri -------------------------------------------

@pytest.mark.parametrize(
    "line",
    [
        "Tercihen: Terraform, Docker",
        "Artılar: Terraform, Docker",
        "Artı olarak: Terraform, Docker",
        "Artı puan: Terraform, Docker",
        "- Tercihen: Terraform, Docker",
        "• Artılar：Terraform, Docker",
    ],
)
def test_inline_preferred_label_marks_only_that_line(db_session, line):
    text = f"Aranan nitelikler\nPython\n{line}\nSQL"

    sections, _ = _sections(db_session, text)

    assert sections["Terraform"] == ["preferred"]
    assert sections["Docker"] == ["preferred"]
    assert sections["Python"] == ["required"]
    assert sections["SQL"] == ["required"]  # etiketli satırdan sonra önceki bölüm sürer


def test_inline_required_label_marks_only_that_line(db_session):
    text = "Tercih edilen beceriler\nAranan: Python, SQL\nDocker"

    sections, _ = _sections(db_session, text)

    assert sections["Python"] == ["required"]
    assert sections["Docker"] == ["preferred"]


def test_other_inline_labels_keep_current_section(db_session):
    text = "Aranan nitelikler\nTeknolojiler: Python, Docker"

    sections, _ = _sections(db_session, text)

    assert sections["Python"] == ["required"]


def test_standalone_new_turkish_headings(db_session):
    text = "Aranan\nPython\nArtılar\nDocker\nAranan nitelikler\nSQL"

    sections, _ = _sections(db_session, text)

    assert sections["Python"] == ["required"]
    assert sections["Docker"] == ["preferred"]
    assert sections["SQL"] == ["required"]


# --- 2. Olumsuzlanmış beceriler -----------------------------------------------

@pytest.mark.parametrize(
    "text",
    [
        "Java gerekmiyor",
        "PHP bilgisi aranmıyor",
        "Java bilmiyorum",
        "Java deneyimim yok",
        "Java bilgim yok",
        "Java tecrübem yok",
        "Java gerekmez",
    ],
)
def test_negated_skill_is_skipped(db_session, text):
    sections, result = _sections(db_session, text)

    assert sections == {}
    assert result["unrecognized_terms"] == []


def test_negation_covers_both_skills_in_a_clause(db_session):
    sections, _ = _sections(db_session, "Java ve PHP gerekmiyor")

    assert sections == {}


@pytest.mark.parametrize("phrase", ["gerekli değil", "zorunlu değil", "şart değil"])
def test_not_required_makes_that_occurrence_preferred(db_session, phrase):
    sections, _ = _sections(db_session, f"Aranan nitelikler\nJavaScript {phrase}")

    assert sections == {"JavaScript": ["preferred"]}


def test_english_not_required_makes_it_preferred(db_session):
    sections, _ = _sections(db_session, "Requirements\nDocker not required")

    assert sections == {"Docker": ["preferred"]}


def test_negation_is_limited_to_its_clause(db_session):
    sections, _ = _sections(
        db_session, "Aranan nitelikler\nPython deneyimi şart, Java gerekmiyor"
    )

    assert sections == {"Python": ["required"]}


@pytest.mark.parametrize(
    "text",
    [
        "Python deneyimi şart. Java gerekmiyor",
        "Python gerekli ama Java gerekmiyor",
        "Deneyimin yoksa sorun değil, Python öğretiyoruz",
        "Python gerekli ve Java zorunlu değil",
    ],
)
def test_conservative_cases_keep_the_positive_skill(db_session, text):
    sections, _ = _sections(db_session, f"Aranan nitelikler\n{text}")

    assert sections["Python"] == ["required"]
    assert "Java" not in sections or sections["Java"] == ["preferred"]


def test_dots_inside_node_js_do_not_end_the_clause(db_session):
    sections, _ = _sections(db_session, "Node.js bilgisi aranmıyor")

    assert sections == {}


def test_negation_in_a_cv_text_is_not_reported_as_present(db_session):
    sections, _ = _sections(db_session, "Python biliyorum, Java deneyimim yok")

    assert sections == {"Python": ["unspecified"]}


# --- 3. Yalın "Excel" ---------------------------------------------------------

@pytest.mark.parametrize(
    "text",
    [
        "Excel, Logo ve SAP",
        "Python ve Excel",
        "ileri seviye Excel",
        "Excel bilgisi",
        "Advanced Excel skills",
        "Proficient in Excel",
        "Export data to Excel",
    ],
)
def test_bare_excel_matches_microsoft_excel(db_session, text):
    sections, _ = _sections(db_session, text)

    assert "Microsoft Excel" in sections


@pytest.mark.parametrize(
    "text",
    [
        "You will excel in this role",
        "We want people who excel at Python",
        "Candidates can excel in a fast team",
        "to excel at what they do",
    ],
)
def test_english_verb_excel_does_not_match(db_session, text):
    sections, _ = _sections(db_session, text)

    assert "Microsoft Excel" not in sections


# --- Uzun satırlarda doğrusal çalışma ------------------------------------------

@pytest.mark.parametrize("unit", ["Excel ", "Java, ", "Java gerekmiyor ", "excel at "])
def test_long_lines_are_analyzed_quickly(db_session, unit):
    import time

    seed_skill_catalog(db_session)
    text = unit * (100_000 // len(unit))

    started = time.perf_counter()
    analyze_job_text(db_session, user_id=1, text=text)

    assert time.perf_counter() - started < 3


def test_window_cut_does_not_split_a_word_into_a_negation(db_session):
    text = "Java " + "x" * 74 + " gerekmezlik"  # "gerekmez" would sit at the cut edge

    sections, _ = _sections(db_session, text)

    assert "Java" in sections
