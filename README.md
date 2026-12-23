<div align="center">

# CareerTracker

**İş, staj ve freelance başvurularını tek yerden yöneten kariyer CRM'i.**

İlanı oku, becerilerinle ve CV'nle karşılaştır, başvuruyu takip et, seçeneklerini kendi önceliklerine göre sırala.

[![Tests](https://github.com/ismailkqqnalq-dev/CareerTracker/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/ismailkqqnalq-dev/CareerTracker/actions/workflows/tests.yml)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-green)](LICENSE)

[Canlı site](https://careertracker-fguz.onrender.com) · [Özellikler](#özellikler) · [Hızlı başlangıç](#hızlı-başlangıç) · [Mimari](#mimari) · [Belgeler](#belgeler)

![CareerTracker genel bakış ekranı](docs/screenshots/genel-bakis.png)

</div>

## Neden?

Başvurular farklı sitelere, e-postalara ve notlara dağılıyor. Hangi ilan ne istiyordu, kime en son ne zaman yazdım, elimdeki seçeneklerden hangisi bana daha uygun? CareerTracker bu soruları tek yerde, kullanıcının kendi kayıtlarıyla cevaplar.

## Nasıl çalışır?

1. **Aktar:** Tarayıcı eklentisiyle ilan sayfasındaki bölümü seç ya da ilan metnini yapıştır.
2. **Analiz et:** İstenen beceriler zorunlu ve tercih edilen olarak ayrılır, profilinle ve CV'nle karşılaştırılır.
3. **Kaydet ve takip et:** İlanı başvuruya çevir; aşamaları, kişileri, görevleri ve görüşmeleri işle.
4. **Sırala:** Başvurularını maaş, beceri uyumu, konum ve öğrenme fırsatına verdiğin öneme göre karşılaştır.

## Ekranlar

| Başvuru panosu | İlan analizi |
|:---:|:---:|
| ![Başvuruların aşamalara göre dizildiği pano](docs/screenshots/basvurular.png) | ![İlandaki becerilerin profille karşılaştırılması](docs/screenshots/ilan-analizi.png) |
| **CV karşılaştırma** | **Başvuru sıralama** |
| ![İlandaki becerilerin CV'de olup olmadığına göre gruplanması](docs/screenshots/cv-karsilastirma.png) | ![Başvuruların önem ve puanlara göre sıralanması](docs/screenshots/basvuru-siralama.png) |

Görüntülerdeki şirketler ve kişiler örnek veridir.

## Özellikler

**Başvuru takibi**
- Pano ve liste görünümü, Türkçe harf duyarsız arama, durum filtresi
- Kişiler, görevler ve aktiviteler; başvuru başına tek zaman çizelgesi
- Geciken görevleri ve uzun süredir ses çıkmayan başvuruları gösteren gündem
- Aylık başvuru istatistikleri ve CSV dışa aktarma

**İlan ve beceri analizi**
- [Chrome eklentisi](extension/README.md): sayfada seçilen bölümü analiz kutusuna taşır
- 344 becerilik ortak katalog, kişisel beceriler ve takma adlar
- İlanın profille ve CV ile karşılaştırılması
- Önceliklere göre başvuru sıralama; her puanın hesabı ekranda görünür
- İsteğe bağlı OCR ile ilan görselinden metin çıkarma

**Akıllı yardımcılar** (dış yapay zekâ servisi kullanılmaz)
- **Asistan:** "Kimden ses çıkmadı?" gibi soruları kendi kayıtlarından cevaplar
- **E-postadan güncelleme:** Şirketten gelen e-postanın türünü bulur, değişikliği önerir; sen onaylamadan hiçbir şey değişmez

**Hesap ve gizlilik**
- Döndürülen yenileme token'ları, şifre sıfırlama, istek sınırları
- Tüm verini indirme ve hesabını kalıcı olarak silme
- İlan ve CV metinleri sunucuda saklanmaz

## Mimari

```mermaid
flowchart LR
    X["İlan sayfası<br/>+ Chrome eklentisi"] -->|"seçilen metin"| B
    B["Tarayıcı<br/>React + Vite"] -->|"/api"| F
    subgraph S["Sunucu"]
        F["FastAPI<br/>routes"] --> V["services<br/>iş kuralları"]
        V --> R["repositories"]
        V --> M["Yerel modeller<br/>niyet ve e-posta"]
    end
    R --> D[("PostgreSQL<br/>veya SQLite")]
```

| Katman | Teknoloji |
|---|---|
| Backend | Python 3.11+, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Frontend | React 19, Vite |
| Eklenti | Chrome Manifest V3; derleme adımı yok |
| Veritabanı | Yerelde SQLite, Docker'da ve canlıda PostgreSQL |
| Modeller | Bağımlılıksız Naive Bayes; isteğe bağlı RapidOCR ve FastEmbed |
| Test ve CI | pytest, Vitest, GitHub Actions |
| Yayın | Docker, Render ve Neon |

<details>
<summary><strong>Proje yapısı</strong></summary>

```text
app/
├── routes/          FastAPI uç noktaları
├── services/        İş kuralları, ilan analizi, OCR
├── repositories/    Veritabanı sorguları
├── models/          SQLAlchemy modelleri
├── schemas/         İstek ve yanıt şemaları
├── assistant/       Niyet modeli ve eğitim verisi
└── email_insights/  E-posta sınıflandırıcısı
frontend/            React arayüzü
extension/           Chrome eklentisi
migrations/          Alembic migration'ları
scripts/             Değerlendirme, demo verisi ve bakım betikleri
specs/               SpecKit ile yazılan özellik tanımları
tests/               Backend testleri
deploy/              Render ve kendi sunucun için dosyalar
```

</details>

## Hızlı başlangıç

Python 3.11+ ve Node.js 22 gerekir.

```bash
git clone https://github.com/ismailkqqnalq-dev/CareerTracker.git
cd CareerTracker
python -m venv .venv
```

Sanal ortamı etkinleştir (Windows: `.\.venv\Scripts\Activate.ps1`, macOS/Linux: `source .venv/bin/activate`) ve `.env.example` dosyasını `.env` adıyla kopyala. Sonra bir anahtar üretip `.env` içindeki `JWT_SECRET_KEY` alanına yaz:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

**API** (`http://127.0.0.1:8000/docs`):

```bash
python -m pip install -e ".[dev]"
python -m alembic upgrade head
python -m app.seed_skill_catalog
python -m uvicorn app.main:app --reload
```

**Arayüz** (ikinci terminalde, `http://localhost:5173`):

```bash
cd frontend
npm ci
npm run dev
```

İlk hesabını arayüzdeki kayıt ekranından açabilirsin. Eklentiyi kurmak için [eklenti rehberine](extension/README.md), Docker ve PostgreSQL ile çalıştırmak için [geliştirme belgesine](docs/development.md#docker-ile-postgresql) bak.

## Testler

```bash
python -m pytest -q
python -m alembic check
cd frontend && npm test && npm run build
```

Yaklaşık 800 backend ve 220 arayüz testi vardır. GitHub Actions her PR'da bunlara ek olarak PostgreSQL migration'larını, Docker imajlarını, OCR kurulumunu ve bağımlılık açıklarını denetler.

## Modeller ne kadar doğru?

| Model | Test verisi | Doğruluk |
|---|---|---:|
| Asistan niyet modeli | 70 sentetik soru | %88,6 |
| E-posta sınıflandırıcısı | 60 sentetik e-posta | %95 |

Veriler elle yazılmış ve küçüktür; bu sayılar gerçek kullanımdaki başarıyı kanıtlamaz. İlan analizi ise makine öğrenmesi değil, kural tabanlı eşleştirmedir. Yöntem ve sınırlar [modeller belgesinde](docs/analysis-and-models.md) anlatılır.

## Canlı site

[careertracker-fguz.onrender.com](https://careertracker-fguz.onrender.com) adresi ücretsiz planda çalışır; boştayken uyuduğu için ilk açılış bir dakikaya yakın sürebilir. Yeni kayıtlar kapalıdır ve bellek sınırı nedeniyle OCR kullanılamaz. Eklenti varsayılan olarak yerel kuruluma bağlanır; adresi [eklenti rehberindeki](extension/README.md) gibi değiştirebilirsin.

## Bilinen sınırlar

- İlan analizi yalnızca katalogdaki ve senin eklediğin becerileri tanır; "Python veya Java" gibi seçenekli istekleri ayrı ayrı sayar.
- Maaşta para birimi alanı yoktur; sıralama için maaşlar aynı birimde girilmelidir.
- Eklenti gömülü pencerelerdeki (iframe) ve PDF'teki ilanları okuyamaz.
- İstek sınırı sayaçları süreç içindedir; birden fazla sunucu örneğinde paylaşılmaz.

## Yol haritası

- [x] Başvuru, kişi, görev ve aktivite yönetimi
- [x] Beceri kataloğu, ilan analizi ve profil eşleşmesi
- [x] Asistan ve e-postadan güncelleme
- [x] Tarayıcı eklentisi, CV karşılaştırma ve başvuru sıralama
- [ ] Maaş için para birimi alanı
- [ ] CV'yi ilana göre düzenleme önerileri
- [ ] Gerçek ilanlarla daha geniş doğruluk ölçümü
- [ ] Piyasa ve beceri trendi analizi

## Belgeler

| Belge | İçerik |
|---|---|
| [API başvurusu](docs/api.md) | Uç noktalar, istek sınırları, hata kodları |
| [Analiz ve modeller](docs/analysis-and-models.md) | İlan analizi, CV, sıralama, asistan, e-posta |
| [Güvenlik ve oturumlar](docs/security.md) | Token'lar, şifre sıfırlama, hesap silme |
| [Geliştirme ve veritabanı](docs/development.md) | Docker, testler, migration'lar |
| [Render ve Neon kurulumu](docs/render-neon-deploy.md) | Ücretsiz yayın adımları |
| [Kendi sunucunda yayın](docs/production-preparation.md) | HTTPS, yedekleme ve geri yükleme |
| [OCR](docs/ocr-baseline.md) · [Semantik aday sıralama](docs/semantic-candidates.md) | İsteğe bağlı bileşenler |
| [Özellik tanımları](specs/) | SpecKit ile yazılan spec'ler |

## Lisans

[MIT](LICENSE)
