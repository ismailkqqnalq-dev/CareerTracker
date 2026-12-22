# Research: İlan Aktarma Eklentisi

## 1. Metin CareerTracker'a nasıl gider?

- **Decision**: Adresin `#ilan-metni=` kısmıyla.
- **Rationale**: `#` kısmı sunucuya gönderilmez. `PasswordReset.jsx` aynı yöntemi kullanıyor. Eklentinin CareerTracker'a erişim izni istemesi gerekmez.
- **Alternatives considered**:
  - CareerTracker sekmesine kod yerleştirmek: oturum bilgisine erişebilecek bir izin gerektirir.
  - Eklentinin API'yi doğrudan çağırması: eklentinin oturum bilgisi tutması gerekir, FR-011'e aykırı.
  - Pano: kullanıcı yine yapıştırmak zorunda kalır ve panosundaki veri silinir.

## 2. Bölüm nasıl seçilir?

- **Decision**: Fare altındaki öğeden yukarı çıkılır ve en az 200 karakter yazısı olan ilk bölüm vurgulanır. ↑ daha büyük, ↓ daha küçük bölüme geçer.
- **Rationale**: Farenin altındaki en küçük öğe çoğu zaman tek bir paragraftır; kullanıcı ilanın tamamını ister.
- **Alternatives considered**:
  - Yalnızca en küçük öğe: ilan yerine tek satır gelir.
  - Fareyle dikdörtgen çizmek: ekrandan uzun ilanlarda kaydırma gerektirir.

## 3. Yazı nasıl alınır?

- **Decision**: `innerText`.
- **Rationale**: Gizli yazıları atlar, satır düzenini korur ve ekrandan taşan kısmı da verir.
- **Alternatives considered**: `textContent` gizli yazıları da alır ve satırları birleştirir.

## 4. Boyut nasıl ölçülür?

- **Decision**: Gönderilecek isteğin (`JSON.stringify({ text })`) UTF-8 bayt uzunluğu; sınır 100.000.
- **Rationale**: Sunucu (`job_analysis_routes.py`) isteğin tamamını bayt olarak ölçüyor. Karakter saymak, Türkçe harfler 2 bayt olduğu için yanıltır.

## 5. İzinler

- **Decision**: Yalnızca `activeTab` ve `scripting`.
- **Rationale**: Eklenti yalnızca kullanıcının bastığı sekmeye, o an erişir. "Tüm sitelerdeki verilerinizi okur" izni gerekmez.

## 6. Desteklenmeyen sayfa uyarısı

- **Decision**: Eklenti simgesinin altında açılan küçük pencere (`unsupported.html`).
- **Rationale**: `chrome://` gibi sayfaların içine uyarı yerleştirilemez. Sistem bildirimi ek izin ister ve kullanıcı bildirimleri kapatmış olabilir.

## 7. Chrome'da deneme (2026-12-22)

- Chrome 159'da, eklenti gerçekten yüklenerek ve örnek bir ilan sayfasıyla quickstart.md'deki akışlar denendi; 18 kontrolün 18'i geçti. Oturum açıkken kutunun dolması yaklaşık 0,8 sn sürdü.
- **Tarayıcı geçmişi**: Metin geçmişte görünmedi; yalnızca temizlenmiş adres kaldı.
- **Denenmedi**: Gerçek ilan siteleri (T015) ve canlı sunucunun uykudan açılışı.
