# Render + Neon (Ücretsiz) Kurulum Rehberi

Bu rehber CareerTracker'ı kredi kartı gerekmeden **Render (Free Web Service, 512 MB RAM)** ve **Neon (Free PostgreSQL)** üzerinde tek alan adından çalıştırmak için hazırlanmıştır.

> [!note] Mevcut Docker/Caddy yapısına dokunulmaz
> Kök dizindeki `Dockerfile`, `deploy/compose.production.yml` ve `deploy/Caddyfile` kendi sunucunuz (VPS/Oracle/Azure) için korunmuştur. Render kurulumu `render.yaml`, `deploy/Dockerfile.render` ve `app/render_asgi.py` dosyalarını kullanır.

---

## 1. Neon veritabanı oluşturma (~2 dk)

1. [neon.tech](https://neon.tech) adresine girin ve **GitHub** ile oturum açın.
2. **Create a project** seçin:
   - **Project name:** `careertracker`
   - **Postgres version:** `16` (veya güncel)
   - **Region:** `Europe (Frankfurt)` (Render Frankfurt bölgesiyle en düşük gecikme için)
3. Açılan panelde **Connection string** (`postgresql://...`) değerini kopyalayın.
   - `psql '...'` sarmalayıcısı olmadan yalnızca `postgresql://...` (veya `postgres://...`) adresini alın; `app/database/session.py` şemayı otomatik normalize eder.

---

## 2. Render üzerinde yayına alma (Blueprint ile)

1. [dashboard.render.com](https://dashboard.render.com) adresine **GitHub** ile giriş yapın.
2. **New + → Blueprint** seçin ve `ismailkqqnalq-dev/CareerTracker` deposunu bağlayın.
3. Render `render.yaml` dosyasını otomatik okuyacak ve sizden şu üç gizli/özel değişkeni isteyecektir:
   - **`DATABASE_URL`**: Neon'dan kopyaladığınız PostgreSQL bağlantı adresi.
   - **`VITE_PRIVACY_CONTROLLER`**: KVKK Aydınlatma Metni'nde görünecek veri sorumlusu adı.
   - **`VITE_PRIVACY_CONTACT`**: KVKK başvuruları için iletişim e-posta adresi.
4. `JWT_SECRET_KEY` Render tarafından otomatik üretilir (`generateValue: true`).
5. **Apply** butonuna basın. İlk Docker derlemesi hem `frontend/dist` çıktısını üretir hem de başlangıçta `alembic upgrade head` çalıştırıp `app.render_asgi:app` üzerinden yayına başlar.

### Alternatif: Manuel Web Service
Blueprint yerine **New + → Web Service** seçerseniz:
- **Runtime:** `Docker`
- **Dockerfile Path:** `./deploy/Dockerfile.render`
- **Docker Build Context:** `.`
- **Region:** `Frankfurt`
- **Instance Type:** `Free`
- **Health Check Path:** `/api/`
- Ortam değişkenlerini `render.yaml` içindeki listeye göre ekleyin.

---

## 3. Kayıt politikası ve ilk hesap

`render.yaml` içinde `REGISTRATION_ENABLED` varsayılan olarak `"false"` gelir (yeni kayıtlar kapalı; mevcut hesaplar ve demo hesap çalışır).

1. `VITE_PRIVACY_CONTROLLER` ve `VITE_PRIVACY_CONTACT` değişkenlerinin doğru girildiğinden emin olun (`PrivacyNotice` derleme sırasında bu değerleri kullanır; sonradan değiştirirseniz **Manual Deploy → Clear build cache & deploy** çalıştırın).
2. İlk hesabınızı açmak için `REGISTRATION_ENABLED` değerini geçici olarak `"true"` yapın, hesabınızı oluşturun, sonra tekrar `"false"` yapın. Kalıcı değişiklik için `render.yaml` dosyasını da güncelleyin; yoksa Blueprint senkronizasyonu değeri geri çeker.

---

## 3.1 Herkese açık demo hesabı (isteğe bağlı)

Portföy için şifresi README'de yayımlanan bir demo hesabı kullanılacaksa:

1. Render → **Environment** sekmesinde `DEMO_ACCOUNT_EMAIL` değişkenini demo e-postasına (ör. `demo@careertracker.app`) ayarlayın. Bu hesapta şifre değiştirme, hesap silme ve şifre sıfırlama `403 demo_account_locked` ile kapanır; ziyaretçiler kayıtları düzenleyebilir ama başkalarını dışarıda bırakamaz. Değişken boşsa hiçbir şey değişmez.
2. Örnek verileri Neon'a yerel kabuktan yükleyin. `DATABASE_URL`'i yalnızca bu oturum için ayarlayın (dosyaya yazmayın, `.env`'e koymayın). Önce uygulamanın en az bir kez açılmış olması gerekir (migration'lar ve beceri kataloğu hazır olsun):

   ```powershell
   $env:DATABASE_URL = "postgresql://...neon.tech/..."   # Neon bağlantı adresi
   $env:DEMO_ACCOUNT_PASSWORD = "<demo-şifresi>"
   python scripts/seed_demo.py --email demo@careertracker.app
   Remove-Item Env:DATABASE_URL, Env:DEMO_ACCOUNT_PASSWORD
   ```

   Betik tekrar çalıştırılabilir: hesap varsa yalnızca o hesabın kayıtlarını siler, şifresini sıfırlar ve örnek veriyi yeniden yazar; başka kullanıcılara dokunmaz. Demo verisini sıfırlamak için aynı komutu yeniden çalıştırın.

---

## 4. İsteğe bağlı: Özel alan adı ve e-posta (Şifremi Unuttum)

- **Özel alan adı (GitHub Student Pack `.me` vb.):** Render → **Settings → Custom Domains** üzerinden alan adınızı ekleyin; Render otomatik HTTPS sertifikası tanımlar. Aynı origin korunduğu için oturum yenileme çerezleri (`SameSite=Strict`) ek ayar gerekmeden çalışır.
- **SMTP ile şifre sıfırlama:** Ücretsiz bir SMTP sağlayıcısı (ör. Brevo) aldıktan sonra Render ortam değişkenlerine aşağıdakileri ekleyin:
  - `EMAIL_BACKEND=smtp`
  - `PUBLIC_APP_URL=https://alan-adiniz.onrender.com` (veya özel alan adınız)
  - `SMTP_HOST`, `SMTP_PORT=587`, `SMTP_SECURITY=starttls`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`

---

## 5. Ücretsiz plan notları

- **Soğuk başlangıç (Cold start):** Render Free 15 dakika istek gelmezse servisi uyutur; ilk istek ~30–50 saniye sürebilir. Neon da 5 dakika boşta kalınca uyur; `pool_pre_ping=True` ve `pool_recycle=300` sayesinde uyanma sırasında kopuk bağlantı hatası oluşmaz.
- **OCR devre dışı:** 512 MB RAM sınırına sığmak için `deploy/Dockerfile.render` opsiyonel `rapidocr` / `onnxruntime` paketlerini kurmaz. `/api/ocr/extract` çağrıları `503 ocr_engine_unavailable` döner; tüm CRM, ilan metni analizi, beceri eşleştirme, gündem, asistan ve e-posta yönlendirme özellikleri çalışır.
- **Tarayıcı eklentisi:** `extension/` varsayılan olarak yerel arayüze bağlanır. Canlı siteyle kullanmak için `extension/background.js` içindeki `APP_URL` değerini sitenin adresiyle değiştirip eklentiyi yenileyin.
