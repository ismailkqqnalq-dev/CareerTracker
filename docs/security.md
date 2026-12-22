[← README](../README.md)

# Güvenlik ve oturumlar

## Yapılandırma

Uygulama başlarken `JWT_SECRET_KEY` değerinin en az 32 bayt ve örnek/placeholder
olmayan bir değer olduğunu doğrular. `.env.example` içindeki anahtar yalnızca
placeholder'dır; yerel `.env` dosyanda yeni bir anahtar üret:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Üretilen değeri yalnızca yerel `.env` dosyasındaki `JWT_SECRET_KEY` alanına koy;
gerçek anahtarı depoya veya `.env.example` dosyasına ekleme.

Yalnızca `APP_ENV=development` açıkça belirtilmişse (büyük/küçük harf duyarsız)
kayıt varsayılan olarak açıktır. `APP_ENV` tanımsız, boş veya bilinmeyen bir değerse
kayıt kapalıdır. `REGISTRATION_ENABLED=true|false` ile varsayılan açıkça
geçersiz kılınabilir. Kapalı kayıt isteği `403 registration_disabled` döndürür.

Hesap sahibi `DELETE /auth/me` isteğiyle mevcut parolasını yeniden doğrulayıp
hesabını silebilir. Kullanıcının CRM kayıtları, profil becerileri, önerileri ve
kişisel becerileri veritabanı `CASCADE` kurallarıyla silinir; ortak beceri
kataloğu ve diğer kullanıcıların kayıtları korunur. Silinen hesabın JWT'si,
hesap bulunamadığı için sonraki istekte geçersiz olur. Yanlış parola
`403 password_confirmation_failed` döndürür. İşlem geri alınamaz; arayüzde
"Hesap ayarları" ekranından şifre onayı ve ek bir onay penceresiyle yapılır.

`GET /auth/me/export` (arayüzde "Hesap ayarları" → "Verilerimi indir") hesabın
tüm kayıtlarını tek bir JSON belgesinde verir: fırsatlar ve becerileri, aktiviteler,
kişiler, görevler, kişisel beceriler ve takma adlar, beceri önerileri, e-posta
yönlendirme adresi ve önerileri, oturum listesi. Bu, KVKK'daki erişim hakkını
karşılamaya yöneliktir. Sütunlar model tanımından okunur; şifre özeti ve oturum
token özetleri belgeye girmez. Kullanıcıya ait veri tutan her tablonun dışa
aktarmada yer aldığı bir testle denetlenir. Yanıt `Cache-Control: no-store` ile döner.

`POST /auth/me/password` mevcut parolayı doğrulayıp yenisini kaydeder ve diğer
cihazlardaki tüm oturumları kapatır; şifreyi değiştiren tarayıcının oturumu aynı
kalıcılıkla yenilenir. Erişim token'ları durumsuz JWT olduğu için zaten verilmiş
bir erişim token'ı süresi dolana kadar (en fazla 15 dakika) geçerli kalır.

## Oturumlar

- **İki token:** Erişim token'ı 15 dakikalık bir JWT'dir ve isteklerde
  `Authorization: Bearer` başlığıyla gönderilir. Uzun ömürlü yenileme token'ı
  `httpOnly`, `SameSite=Strict`, `Path=/` bir çerezde (`careertracker_refresh`)
  durur; JavaScript onu okuyamaz.
- **Saklama:** Veritabanında (`refresh_tokens`) yalnızca SHA-256 özeti tutulur.
- **Rotasyon:** Her yenilemede eski token iptal edilir ve aynı aileden yenisi verilir.
  İptal edilmiş bir token 30 saniyelik tolerans süresinden sonra yeniden gelirse
  bu çalınma belirtisi sayılır ve ailenin tüm token'ları iptal edilir. Tolerans,
  iki sekmenin aynı anda yenilemesini yanlış alarm olmaktan çıkarır. Eski token
  koşullu bir `UPDATE` ile iptal edildiği için aynı token'la eş zamanlı gelen
  isteklerden yalnızca biri yeni token alır; diğerleri `refresh_token_rotated` alır.
- **Süreler:** "Beni hatırla" ile 30 gün, onsuz 1 gün (tarayıcı oturumu çerezi);
  süre her yenilemede baştan başlar.
- **CSRF:** Çerezle çalışan `/auth/refresh` ve `/auth/logout`,
  `SameSite=Strict` çereze ek olarak `X-Requested-With: CareerTracker` başlığı ister.
  Başka bir site, CORS izni olmadan bu başlığı gönderemez.
- **Secure bayrağı:** Çerez `APP_ENV=development` dışında yalnızca HTTPS üzerinden
  gönderilir. `COOKIE_SECURE=true|false` ile açıkça ayarlanabilir; geçersiz değer
  uygulamanın açılmasını engeller.
- **Arayüz:** Erişim token'ı sekmeye özel `sessionStorage`'da kalır. 401 alan istek
  bir kez sessizce yenilenip tekrarlanır; eş zamanlı 401'ler tek yenilemeyi paylaşır.
  `localStorage`'daki gizli olmayan `careertracker_session` işareti, sekme yeniden
  açıldığında oturumun sessizce geri yüklenmesini sağlar.

## Şifremi unuttum

- `POST /auth/password-reset/request` (`{"email"}`) hesap varsa e-postayla tek
  kullanımlık, 30 dakika geçerli bir bağlantı gönderir ve her durumda aynı `202`
  yanıtını verir. Yeni istek önceki kullanılmamış bağlantıları geçersiz kılar.
  Sınırlar: IP başına 10/saat (`RATE_LIMIT_PASSWORD_RESET_IP_PER_HOUR`), e-posta
  başına 3/saat (`RATE_LIMIT_PASSWORD_RESET_EMAIL_PER_HOUR`).
- Bağlantı `PUBLIC_APP_URL/#sifre-sifirla=<token>` biçimindedir; token `#`
  kısmında olduğu için sunucu günlüklerine ve `Referer` başlığına girmez. Arayüz
  token'ı okuyunca adres çubuğundan siler.
- `POST /auth/password-reset/confirm` (`{"token","new_password"}`) şifreyi değiştirir
  ve kullanıcının tüm oturumlarını kapatır (`204`). Geçersiz, kullanılmış veya süresi
  dolmuş bağlantı `400 reset_token_invalid` döner. Veritabanında
  (`password_reset_tokens`) yalnızca token'ın SHA-256 özeti tutulur.
- **Giden e-posta:** `EMAIL_BACKEND=smtp` ile `SMTP_HOST`, `SMTP_PORT` (varsayılan
  587), `SMTP_SECURITY=starttls|ssl`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`
  ve `PUBLIC_APP_URL` ayarlanır; SMTP veren her servis (Brevo, Resend, alan adı
  e-postası…) çalışır. `APP_ENV=development` iken varsayılan `console`'dur: e-posta
  gönderilmez, sunucu günlüğüne yazılır (üretimde `console` uygulamanın açılmasını
  engeller). Üretimde ayar yoksa `disabled` olur ve istek `503
  password_reset_unavailable` döner.

Kabul edilmiş risk: kayıtlı e-posta için `POST /auth/register` mevcut davranış
gereği `409` döndürür ve bu, e-posta adresinin sistemde olup olmadığını ortaya
çıkarabilir. Şimdilik açık hata mesajı kayıt deneyimi için korunuyor. Bu yanıtı
genelleştirmek, e-posta doğrulama akışıyla birlikte ele alınmalıdır. Şifre
sıfırlama isteği ise hesabın varlığını açığa vurmaz.

## İstek sınırlarının sınırları

- Rate-limit sayaçları süreç içi bellektedir; birden fazla worker veya replika
  arasında paylaşılmaz. Dağıtık kullanımda ortak bir depo, örneğin Redis gerekir.
- Giriş sınırları IP ve IP+e-posta bileşimi bazındadır. Çok sayıda farklı IP'den
  tek hesaba yapılan dağıtık parola denemeleri bu sınırları aşabilir; hesap başına
  sert kilit, hizmet engelleme riski nedeniyle uygulanmıyor.
- `RATE_LIMIT_MAX_TRACKED_KEYS` üst sınırı dolduğunda yeni limiter anahtarları
  pencere süresi dolana kadar `429` alır. Çok sayıda farklı IP'li saldırı bu
  nedenle yeni kullanıcıları geçici olarak etkileyebilir.
- Sabit pencere algoritması, pencere sınırının iki yanında kısa sürede yaklaşık
  iki kat istek geçmesine izin verebilir.
