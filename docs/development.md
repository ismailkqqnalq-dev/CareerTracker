[← README](../README.md)

# Geliştirme ve veritabanı

## Yerel arayüz

Önce API'yi depo kökünden başlat:

```powershell
python -m uvicorn app.main:app --reload
```

Ardından ayrı terminalde frontend komutlarını çalıştır:

```powershell
cd frontend
npm ci
npm test
npm run build
npm run dev
```

Vite'ın verdiği yerel adresi aç. Geliştirme proxy'si `/api` isteklerini varsayılan
olarak `http://127.0.0.1:8000` adresine yönlendirir. Başka API adresi için Vite'ı
başlatmadan önce `CAREERTRACKER_API_URL` ortam değişkenini ayarla.

## Docker ile PostgreSQL

Docker ve Docker Compose kurulu olmalı. Depoyu klonladıktan sonra:

```powershell
Copy-Item .env.example .env
```

`.env` içinde PostgreSQL parolası için güçlü, URL'de güvenle kullanılabilecek
rastgele bir değer belirle ve aynı değeri iki yerde kullan:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

```text
POSTGRES_PASSWORD=<rastgele-güçlü-değer>
DATABASE_URL=postgresql://careertracker:<aynı-değer>@db:5432/careertracker
```

`POSTGRES_PASSWORD` eksikse Compose başlamaz. Bu değerleri `.env.example` veya
depodaki başka bir dosyaya yazma.

Uygulamayı ve veritabanını başlat, migration'ları uygula:

```powershell
docker compose up --build -d
docker compose exec app alembic upgrade head
docker compose exec app python -m app.seed_skill_catalog
```

API: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs). Servisleri durdurmak için `docker compose down` kullan. Veritabanı verileri `postgres_data` volume'unda saklanır.

## Testler

Backend testleri ve migration kontrolleri için:

```powershell
python -m pip install -e ".[dev]"
python -m alembic upgrade head
python -m alembic check
python -m pytest -q
```

Frontend testleri Vitest ile çalışır. `cd frontend` sonrasında `npm ci`, `npm test`
ve `npm run build` komutlarını çalıştır. GitHub Actions, Pull Request'lerde ve `main` push'larında
backend testlerini, migration kontrollerini, frontend testlerini ve frontend build'ini
çalıştırır.

## Migration oluşturma

Boş bir veritabanında tabloları kurmak için `python -m alembic upgrade head`, ortak beceri
kataloğunu eklemek için `python -m app.seed_skill_catalog` çalıştır. İlk migration
fırsat, kişi, aktivite ve görev tablolarını; sonraki migration skill tablolarını
oluşturur. `init_db.py`, Alembic geçmişini kaydetmediği için normal kurulum adımı değildir.

İlk migration önceden boştu ve bu bootstrap düzeltmesiyle tamamlandı. Mevcut
tabloları doğru olan ve `d0fe616da34f` veya `b3b24fd6d532` revision'ında kayıtlı
veritabanlarında ilk migration tekrar çalışmaz. Bu durumdaki veriler korunur.
Eski boş migration ile kurulmuş, temel tabloları eksik bir veritabanı bu değişiklikle
otomatik onarılmaz. `init_db.py` ile kurulmuş fakat Alembic revision'ı olmayan
veritabanlarında da önce yedek alınmalı ve şema/revision eşleşmesi incelenmelidir;
körlemesine `stamp head` uygulanmamalıdır.

### Eski CRM kayıtlarına sahip atama

`opportunities`, `contacts`, `tasks` veya `activities` tablolarında `user_id`
değeri `NULL` olan eski kayıtlar varsa, son sahiplik migration'ı `user_id` alanlarını
`NOT NULL` yapmadan önce bu kayıtların hangi mevcut kullanıcıya ait olduğunu açıkça
belirlemek gerekir. Migration kayıtları silmez veya otomatik olarak bir kullanıcıya
atamaz. Önce uygulamayı durdurup yedek alın; ardından betiği varsayılan salt okunur
dry-run ile çalıştırıp sayıları ve bağlantı tutarsızlıklarını inceleyin:

```powershell
python scripts/claim_orphan_records.py --user-id 1 --database-url "sqlite:///C:/path/to/careertracker.db"
```

SQLite'ta `--apply`, değişikliklerden hemen önce veritabanının tutarlı bir kopyasını
aynı dizine `careertracker.db.bak-claim-YYYYMMDD-HHMMSS` adıyla alır ve yedek yolunu
çıktıda gösterir. Yolu not edip yedeğin oluşturulduğunu doğruladıktan sonra sahipliği
atanabilir:

```powershell
python scripts/claim_orphan_records.py --user-id 1 --database-url "sqlite:///C:/path/to/careertracker.db" --apply
```

PostgreSQL için önce `pg_dump` ile elle yedek alın ve yedeği doğrulayın; betik
PostgreSQL yedeği oluşturmaz. Uygulamadan önce bu onayı ayrıca verin:

```powershell
python scripts/claim_orphan_records.py --user-id 1 --database-url "postgresql://..." --apply --i-have-a-backup
```

Betiğin bağlantı tutarsızlığı raporladığı durumda otomatik düzeltme yapmayın; ilgili
kayıtların sahipliğini inceleyin. Betik başarıyla tamamlandıktan ve sahipsiz satır
kalmadığı doğrulandıktan **sonra** migration'ı çalıştırın:

```powershell
python -m alembic upgrade head
```

Yeni kurulan veritabanlarında bu sahiplik devri adımı gerekmez. CRM kayıtları artık
her zaman bir kullanıcıya bağlı olmalıdır; downgrade bu kısıtı kaldırır.

`alembic downgrade base` artık temel tabloları da siler; yalnızca atılabilir test
veritabanlarında kullanılmalıdır. CI, SQLite ve PostgreSQL'de temiz kurulumu ve
model/şema uyumunu; ayrıca PostgreSQL'de geri alma ve tekrar kurulumu kontrol eder.

Model değişikliğinden sonra yeni migration üretip gözden geçir:

```powershell
python -m alembic revision --autogenerate -m "migration açıklaması"
python -m alembic upgrade head
```
