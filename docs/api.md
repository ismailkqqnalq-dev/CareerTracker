[← README](../README.md)

# API başvurusu

Uygulama çalışırken interaktif dokümantasyon: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

Kimlik doğrulaması gereken endpoint'lerde `Authorization: Bearer <token>` gönder. “Opsiyonel” endpoint'ler tokensız ortak katalogla sınırlıdır.

| Alan | Metot ve yol | Giriş | Açıklama |
|---|---|---|---|
| Hesap | `POST /auth/register` | Hayır | Hesap oluşturur |
| Oturum | `POST /auth/token` | Hayır | E-posta (`username` alanında) ve parola ile 15 dakikalık JWT alır; ayrıca httpOnly yenileme çerezi kurar. `remember_me=true` ise çerez 30 gün, değilse tarayıcı kapanana kadar yaşar |
| Oturum | `POST /auth/refresh` | Çerez | `X-Requested-With: CareerTracker` başlığı ister. Yenileme çerezini döndürür (rotasyon) ve yeni erişim token'ı verir; geçersiz, süresi dolmuş veya yeniden kullanılmış çerezde `401` ve `error_code` döner |
| Oturum | `POST /auth/logout` | Çerez | Aynı başlığı ister; yenileme token'ını iptal eder ve çerezi siler (`204`) |
| Oturum | `GET /auth/me` | Evet | Oturum açmış kullanıcıyı döndürür |
| Hesap | `POST /auth/me/password` | Evet | `current_password` doğrulanırsa parolayı `new_password` ile değiştirir; `204`, yanlış parolada `403 password_confirmation_failed` |
| Hesap | `DELETE /auth/me` | Evet | Mevcut parolayı yeniden doğrular, hesabı ve kişisel kayıtlarını siler |
| Hesap | `GET /auth/me/export` | Evet | Kullanıcının tüm kayıtlarını tek bir JSON dosyası olarak indirir (şifre özeti ve oturum token'ları hariç) |
| Skill kataloğu | `GET /skills` | Opsiyonel | Ortak katalogu; oturum varsa kullanıcının kendi skill'lerini de listeler |
| Skill kataloğu | `POST /skills` | Evet | Yalnızca giriş yapan kullanıcıya özel skill oluşturur |
| Skill çözümleme | `GET /skills/resolve?name=...` | Opsiyonel | Görünür skill'i ad veya alias ile bulur |
| Skill alias | `POST /skills/{skill_id}/aliases` | Evet | Kişisel alias ekler; ortak alias kaydını değiştirmez |
| Beceri önerileri | `POST /skills/suggestions` | Evet | Tanınmayan skill adı için öneri oluşturur veya mevcut öneriyi döndürür |
| Beceri önerileri | `GET /skills/suggestions` | Evet | Kullanıcının önerilerini listeler; `status` ile süzülebilir |
| Beceri önerisi | `PATCH /skills/suggestions/{suggestion_id}` | Evet | Öneriyi görünür bir skill ile kişisel olarak eşleştirir |
| Beceri önerisi | `POST /skills/suggestions/{suggestion_id}/reject` | Evet | Bekleyen öneriyi reddeder; beklemede değilse `409 suggestion_not_pending` |
| Adaylar | `GET /skills/suggestions/{suggestion_id}/candidates` | Evet | Bekleyen öneri için `strategy=lexical` (varsayılan) veya isteğe bağlı `strategy=semantic` ile adayları sıralar |
| Profil skill'leri | `GET, POST /users/me/skills` | Evet | Profil skill'lerini listeler veya ekler |
| Profil skill'i | `PATCH, DELETE /users/me/skills/{user_skill_id}` | Evet | Profil kaydını günceller veya siler |
| Fırsat detayı | `GET /opportunities/{opportunity_id}/detail` | Evet | Fırsatı, bağlı kişileri, görevleri (açıklar önce, en yakın son tarih başta), aktiviteleri (en yeni önce) ve becerileri tek yanıtta döndürür; her liste en fazla 200 kayıt. Başka kullanıcının fırsatı `404` |
| Fırsat skill'leri | `POST, GET /opportunities/{opportunity_id}/skills` | Evet | Fırsata skill bağlar veya bağlı skill'leri listeler |
| Fırsat skill'i | `DELETE /opportunities/{opportunity_id}/skills/{skill_id}` | Evet | Bağlantıyı kaldırır (`204`); skill katalogda kalır. Bağlı değilse `404 skill_not_attached` |
| Fırsat skill eşleşmesi | `GET /opportunities/{opportunity_id}/skill-match` | Evet | Profilde bulunan ve eksik skill'leri karşılaştırır |
| OCR | `POST /ocr/extract` | Evet | PNG/JPEG ham ikili gövdesini bellekte işler, metin ve görsel ölçülerini döndürür; sonuç saklanmaz |
| İlan analizi | `POST /job-analysis` | Evet | En fazla 100 KB metinden etiketli ilan alanlarını, rol etiketini veya baştaki kısa unvan satırını ve görünür katalog becerilerini çıkarır; becerileri profilinle karşılaştırır; beceri listelerinde katalogda olmayan aday terimleri `unrecognized_terms` olarak döndürür; sonucu saklamaz |
| Fırsatlar | `GET, POST /opportunities`; `GET, PATCH, DELETE /opportunities/{id}` | Evet | Kullanıcının fırsatlarını yönetir. `GET` isteğe bağlı `q` (en fazla 200 karakter; şirket, pozisyon, tür, konum, sıradaki adım ve notlarda Türkçe harf ve büyük/küçük harf duyarsız arama, `%` ve `_` düz karakterdir) ve `status` (en fazla 50 karakter, büyük/küçük harf duyarsız tam eşleşme) alır; `X-Total-Count` süzülmüş toplamı verir. `POST` için yalnızca `company` ve `position` zorunludur; `status` verilmezse `Başvuruldu` olur, diğer alanlar boş bırakılabilir. `POST` isteğe bağlı `skill_ids` listesi (en fazla 100) alır: beceriler başvuruyla aynı işlemde bağlanır; görünmeyen veya başka kullanıcıya ait bir beceri varsa hiçbir şey kaydedilmez ve `404 unknown_skill` döner |
| Kişiler | `GET, POST /contacts`; `GET, PATCH, DELETE /contacts/{id}` | Evet | Kullanıcının kişilerini yönetir; yalnızca `name` ve `opportunity_id` zorunludur |
| Aktiviteler | `GET, POST /activities`; `GET, PATCH, DELETE /activities/{id}` | Evet | Kullanıcının aktivitelerini yönetir; `notes` isteğe bağlıdır |
| Görevler | `GET, POST /tasks`; `GET, PATCH, DELETE /tasks/{id}` | Evet | Kullanıcının görevlerini yönetir |
| Dashboard | `GET /dashboard` | Evet | Kullanıcının fırsat istatistiklerini döndürür |
| E-posta yönlendirme | `GET, POST, DELETE /email-insights/address` | Evet | Kullanıcının yönlendirme adresini gösterir, oluşturur/yeniler veya kapatır; Gmail doğrulama kodu da burada döner |
| E-posta önerileri | `GET /email-insights/suggestions`; `POST /email-insights/suggestions/{id}/apply`, `/dismiss` | Evet | Bekleyen önerileri listeler; uygular (durum, son temas ve görev tek işlemde) veya reddeder. Bekleyen olmayan öneride `409 suggestion_not_pending` |
| Gelen e-posta | `POST /inbound/email` | Gizli anahtar | Gelen e-posta servisinin çağırdığı uç nokta; `X-Inbound-Secret` ister, her durumda `202` döner |
| E-posta analizi | `POST /email-insights/analyze` | Evet | `{body, subject?, sender?, opportunity_id?, today?}` alır; e-postanın türünü (başvuru alındı, mülakat daveti, test/ödev, teklif, ret, diğer) ve eşleşen başvuru için önerilen değişikliği döndürür. Hiçbir şey kaydetmez ve değiştirmez; başkasının başvurusu `404`, yanıt `Cache-Control: no-store` |
| Asistan | `POST /assistant/ask` | Evet | `{message, today?}` alır; niyeti (başvuru durumu, bugünün işleri, takip, beceri açığı, genel durum, yardım, anlaşılamadı) sınıflandırır ve cevabı yalnızca kullanıcının kayıtlarından üretir. Mesaj saklanmaz, yanıt `Cache-Control: no-store` döner |
| Gündem | `GET /agenda?today=YYYY-AA-GG` | Evet | Geciken ve 7 gün içinde son tarihi olan açık görevleri (son tarihe göre) ve durumu Başvuruldu/Ön görüşme/Teknik mülakat/Son mülakat olup son teması en az 7 gün önce olan başvuruları döndürür; her liste en fazla 20 kayıt. `today` kullanıcının yerel tarihidir, verilmezse sunucu tarihi kullanılır |
| Analitik | `GET /analytics/applications?months=12` | Evet | Sunucunun geçerli takvim ayı dahil son 1–60 aydaki başvuru sayılarını döndürür; boş aylar sıfırdır |
| CSV | `GET /opportunities/export` | Evet | Kullanıcının fırsatlarını CSV olarak indirir |

Koleksiyon liste uç noktaları `limit` (varsayılan `50`, en fazla `200`) ve
`offset` (varsayılan `0`) parametrelerini kabul eder. Yanıt biçimi JSON listesi
olarak kalır; filtre uygulanmış toplam kayıt sayısı `X-Total-Count` başlığında
döner. `GET /skills/suggestions/{id}/candidates` kendi `limit` sınırını kullanır.
Fırsat, kişi, görev ve aktivite listeleri ayrıca `order=oldest|newest` alır
(varsayılan `oldest`); arayüz `newest` kullanır, böylece en yeni kayıtlar ilk sayfada görünür.

CSV dışa aktarma kayıtları akışlı üretir. Elektronik tablo formülü olarak
yorumlanabilecek metin hücrelerinin başına tek tırnak eklenir; güvenlik için bu,
dışa aktarılan hücre içeriğini değiştirir. Türkçe UTF-8 BOM korunur.

CRM yazma şemaları alan uzunluklarını sınırlar. Fırsat `job_link` ve kişi
`linkedin` alanları boş olabilir; doluysa yalnızca HTTP/HTTPS URL kabul edilir.
Maaş 0 ile PostgreSQL `INTEGER` üst sınırı arasında olmalıdır. `type` ve `status`
API'de serbest metin olarak kalır; arayüz `status` için sabit listeden (Başvuruldu, Ön görüşme,
Teknik mülakat, Son mülakat, Teklif, Reddedildi) seçtirir ve listede olmayan eski değeri korur; yanıt şemaları eski verilerle uyum için uzunluk kısıtı
uygulamaz.

Her hesap varsayılan olarak en fazla 5000 fırsat oluşturabilir. Sınır
`MAX_OPPORTUNITIES_PER_USER` ile değiştirilebilir; kotaya ulaşınca yeni fırsat
isteği `409 quota_exceeded` döndürür. Sayaç yalnızca isteği yapan kullanıcının
fırsatlarını kapsar.

## İstek sınırları

Kimlik doğrulama ve kaynak tüketen işlemler için süreç içi, bellek tabanlı
sınırlar uygulanır. Varsayılanlar: girişte IP başına 30/dakika ve IP+e-posta
çifti başına 8/dakika; kayıtta IP başına 5/saat; OCR ve ilan analizinde kullanıcı
başına 10/dakika ve her işlem türü için aynı kullanıcının aynı anda en fazla bir
isteği. Semantik skill adayı araması yalnızca `strategy=semantic` seçildiğinde
kullanıcı başına varsayılan 10/dakikadır; lexical sıralama bu sınırdan etkilenmez.
Aşımda `429`, `{"detail","error_code":"rate_limited"}` ve
`Retry-After` döner. OCR'ın mevcut süreç-geneli eşzamanlılık sınırı doluysa
`503 ocr_busy` davranışı korunur.

Sınırlar ve bellek anahtarı üst sınırı `.env` içindeki
`RATE_LIMIT_LOGIN_IP_PER_MINUTE`, `RATE_LIMIT_LOGIN_IP_EMAIL_PER_MINUTE`,
`RATE_LIMIT_REGISTER_IP_PER_HOUR`, `RATE_LIMIT_PASSWORD_RESET_IP_PER_HOUR`,
`RATE_LIMIT_PASSWORD_RESET_EMAIL_PER_HOUR`, `RATE_LIMIT_OCR_PER_USER_PER_MINUTE`,
`RATE_LIMIT_JOB_ANALYSIS_PER_USER_PER_MINUTE`,
`RATE_LIMIT_SEMANTIC_CANDIDATES_PER_USER_PER_MINUTE` ve
`RATE_LIMIT_MAX_TRACKED_KEYS` ile ayarlanabilir. Limiter e-posta adreslerini
saklamaz; IP ve e-posta bileşimlerini tek yönlü özetlerle anahtarlar. Süresi
dolmuş anahtarlar yeni isteklerde temizlenir. Bellek anahtar sınırına ulaşıldığında
yeni anahtarlar, en yakın pencere süresi dolana kadar 429 alır.

`/ocr/extract` ve `/job-analysis` dışındaki istek gövdeleri en fazla 1 MiB
olabilir. `Content-Length` büyükse gövde okunmadan `413 request_too_large` döner;
başlık yoksa veya gerçek akış bildirilen boyutu aşarsa alınan baytlar ayrıca
sayılır. OCR'ın 10 MiB ve ilan analizinin 100 KB sınırları kendi uç noktalarında
uygulanır.

`X-Forwarded-For` varsayılan olarak yok sayılır. Yalnızca doğrudan istemci
`TRUSTED_PROXY_IPS` içindeki IP/CIDR ağlarından biriyse zincir güvenilir proxy
sınırına kadar sağdan sola değerlendirilir. Bu ayarı yalnızca uygulamanın önündeki
gerçek proxy ağları için doldur.

Sayaçlar süreç içinde tutulur; birden fazla Uvicorn worker veya uygulama örneği
arasında paylaşılmaz. Bu nedenle çoklu worker dağıtımında sınırlar her worker için
ayrı uygulanır. Paylaşımlı sayaç gereken yayında Redis gibi ortak depolama
kullanılmalı; bu proje içi bellek deposu geliştirme ve tek-worker kullanım içindir.

## Beceri API hata kodları

JSON hata gövdesindeki sabit kodlar:

| `error_code` | Endpoint | Anlamı |
|---|---|---|
| `skill_not_found` | `GET /skills/resolve` | Görünür katalogda bu adla skill bulunamadı (404) |
| `skill_already_recognized` | `POST /skills/suggestions` | Skill zaten tanınıyor; öneri yerine katalogdaki skill kullanılmalı (409) |
| `semantic_engine_unavailable` | `GET /skills/suggestions/{suggestion_id}/candidates?strategy=semantic` | İsteğe bağlı FastEmbed kurulmamış veya model yerel önbellekte yok (503) |
| `semantic_engine_failed` | `GET /skills/suggestions/{suggestion_id}/candidates?strategy=semantic` | Yerel embedding motoru çıkarım yapamadı (502) |
| `opportunity_not_found` | `POST, GET /opportunities/{opportunity_id}/skills`; `GET /opportunities/{opportunity_id}/skill-match` | Fırsat bulunamadı veya kullanıcıya ait değil (404) |
| `unknown_skill` | `POST /opportunities/{opportunity_id}/skills` | Skill tanınmadı (404); öneri kaydedildiyse gövdede `suggestion_id` de bulunur |
| `skill_not_attached` | `DELETE /opportunities/{opportunity_id}/skills/{skill_id}` | Skill bu fırsata bağlı değil (404) |
| `suggestion_not_pending` | `POST /skills/suggestions/{suggestion_id}/reject` | Yalnızca bekleyen öneri reddedilebilir (409) |

## İlan analizi hata kodları

`POST /job-analysis`, `Cache-Control: no-store` ile çalışır; metin veritabanına
yazılmaz. İstek gövdesi UTF-8 JSON'dur ve en fazla 100.000 bayt kabul edilir.
Başarılı yanıt rolü, açık etiketle bulunmuş şirket/konum/çalışma türü/ücret/
deneyim/eğitim/başvuru bağlantısını kaynak satır numarasıyla, katalogda
eşleşen becerileri özgün satırlarıyla ve her becerinin mevcut kullanıcının
profilinde kayıtlı olup olmadığını döndürür. `profile_match`, her benzersiz
beceri için zorunlu/tercih edilen/bölümü belirtilmeyen gruplarda profilinde
kayıtlı olma oranını verir; bu bir işe uygunluk veya başarı olasılığı değildir.

`unrecognized_terms`, katalogda karşılığı olmayan aday terimleri ilk görüldükleri
satırla (en fazla 20, büyük/küçük harf duyarsız tekil) listeler. Kural temkinlidir:
yalnızca virgül, noktalı virgül, `|`, madde işareti veya "ve/veya/and/or" ile
ayrılmış ve en az iki öğesi katalogda tanınan satırlara bakılır; en fazla üç
kelimelik, "deneyim", "bilgi", "vb." gibi genel sözcük içermeyen öğeler aday olur.
`/` ayırıcı sayılmaz (`CI/CD`). Tek bir tanınan beceri içeren satırlar ve düz
cümleler bilerek atlanır. Adaylar saklanmaz; arayüzde kullanıcı istediğini
"Öneri olarak gönder" ile beceri önerisine çevirir.

| `error_code` | HTTP | Anlamı |
|---|---:|---|
| `invalid_content_length` | 400 | Geçersiz `Content-Length` başlığı |
| `job_text_too_large` | 413 | İstek gövdesi 100 KB sınırını aşıyor |
| `invalid_job_text` | 422 | JSON veya `text` alanı geçersiz |
| `empty_job_text` | 422 | Metin boş veya yalnızca boşluk içeriyor |

## OCR API hata kodları

`POST /ocr/extract` hataları aynı `{detail, error_code}` zarfını kullanır. İstek gövdesi
`image/png` veya `image/jpeg` ham baytlarıdır; multipart kullanılmaz. `Content-Length`
yalnızca erken ret için okunur, boyut sınırı akış sırasında da uygulanır. Endpoint
görseli uygulama dosya sistemine veya veritabanına yazmaz; proxy ya da ASGI sunucusunun
gövdeyi uygulamaya iletmeden önce tamponlayıp tamponlamadığı dağıtım ayarlarına bağlıdır.

| `error_code` | HTTP | Anlamı |
|---|---:|---|
| `invalid_content_length` | 400 | Geçersiz uzunluk başlığı |
| `request_body_timeout` | 408 | Görsel gövdesi 20 saniyelik okuma süresinde tamamlanmadı |
| `image_too_large` | 413 | Gövde 10 MiB sınırını aşıyor |
| `image_pixel_limit_exceeded` | 413 | Görsel piksel sınırını aşıyor |
| `unsupported_image_type` | 415 | İçerik PNG/JPEG değil |
| `animated_image_unsupported` | 415 | Animasyonlu görsel desteklenmiyor |
| `invalid_image_input`, `empty_image`, `invalid_image` | 422 | Gövde boş, bozuk veya çözümlenemiyor |
| `empty_ocr_result` | 200 | Görsel geçerli, okunabilir metin yok; `text` boş, ölçüler yine döner |
| `invalid_ocr_result`, `ocr_engine_failed` | 502 | Motor geçersiz sonuç verdi veya çıkarım başarısız oldu |
| `ocr_engine_unavailable`, `ocr_engine_initialization_failed`, `ocr_busy` | 503 | OCR bağımlılığı/motor yok, başlatılamadı, dört yükleme yuvası dolu veya OCR yuvası dolu |
| `ocr_timeout` | 504 | OCR çıkarımı bekleme sınırını aştı; çalışan CPU çıkarımı durdurulamaz ve bitene kadar yuva tutulur |

Süreç başına en fazla 4 gövde okuması eşzamanlı yürür; her biri 10 MiB ile
sınırlandırıldığı için birikmiş istek gövdeleri için nominal üst sınır 40 MiB'dir.
ASGI sunucusunun teslim ettiği tek bir büyük parça ve bayta dönüştürme sırasındaki
geçici kopya ek bellek kullanabilir. Gövde okuması 20 saniyeyi aşarsa 408 döner ve
okuma yuvası bırakılır. Yükleme tamamlanınca bu yuva OCR için serbest kalır.

OCR eşzamanlılık sınırı süreç başına 1'dir. Gövde yuvaları veya OCR yuvası doluysa
istek bekletilmeden `ocr_busy` / 503 döner. Birden fazla Uvicorn worker varsa her
işçi kendi limitlerine sahiptir; host genelindeki limit worker sayısıyla çarpılır.
OCR çıkarım beklemesi 30 saniyedir; zaman aşımı çalışan OCR işini durdurmaz ve yuva
iş bitene kadar tutulur. OCR gövdesi ve çıkarılan metin uygulama loglarına yazılmaz. Swagger `/docs` sayfasında
`POST /ocr/extract` için şemada PNG/JPEG ikili gövde tanımlıdır. Swagger UI'da
**Try it out** ile dosya seçip **Execute**'a basarak tokenli isteği deneyebilirsin;
canlı tarayıcıda bu kontrol bu değişiklikte tamamlanmadı.
