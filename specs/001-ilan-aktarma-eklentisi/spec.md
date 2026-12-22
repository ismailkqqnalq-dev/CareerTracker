# Feature Specification: İlan Aktarma Eklentisi

**Feature Branch**: `feature/browser-extension`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "Eklentiye basılınca sadece istenilen kısım analize dahil edilsin; ekran görüntüsü alma ekranı gibi bir şey çıksın, kullanıcı istediği kısmı seçsin, kopyala-yapıştıra gerek kalmasın."

## Sorun

Bir ilanı CareerTracker'a eklemek için ya ekran görüntüsü alıp yüklemek ya da sayfayı kopyalayıp yapıştırmak gerekiyor. Bu, kullanıcıya uygulamayı bıraktıracak kadar uğraştırıcı.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - İlanın istenen bölümünü aktarma (Priority: P1)

Kullanıcı ilan sayfasında eklentiye basar. Ekran görüntüsü alır gibi bir seçim modu açılır ve farenin üzerindeki bölüm çerçeveyle vurgulanır. Kullanıcı ilan bölümüne tıklar; CareerTracker, yalnızca o bölümün yazısı analiz kutusuna yazılmış halde açılır.

**Why this priority**: Özelliğin varlık sebebi bu. Tek başına bile kopyala-yapıştırı ortadan kaldırır.

**Independent Test**: CareerTracker'a giriş yapılmışken, yanında başka ilanlar da bulunan bir ilan sayfasında bölüm seçilir; kutudaki metin sayfadaki bölümle karşılaştırılır.

**Acceptance Scenarios**:

1. **Given** yan tarafında başka ilanlar bulunan bir ilan sayfası, **When** kullanıcı eklentiye basıp ilan bölümüne tıklar, **Then** CareerTracker açılır, kutuda ilan bölümünün yazısı vardır ve yandaki ilanların yazısı yoktur.
2. **Given** içinde "ç, ğ, ı, İ, ö, ş, ü" geçen bir bölüm, **When** bölüm aktarılır, **Then** harfler kutuda aynen görünür.
3. **Given** ekrana sığmayacak kadar uzun bir bölüm, **When** bölüm seçilir, **Then** ekranda görünmeyen kısmın yazısı da gelir.
4. **Given** metin kutuya gelmiş, **When** kullanıcı hiçbir şeye basmaz, **Then** analiz başlamaz.
5. **Given** seçim modu açık, **When** kullanıcı Esc'e basar, **Then** mod kapanır, hiçbir şey aktarılmaz ve sayfa eski haline döner.

---

### User Story 2 - Giriş yapılmamışken metni koruma (Priority: P2)

Kullanıcı bölümü seçtiğinde CareerTracker'da oturumu kapalıysa giriş ekranını görür. Girişten sonra metin analiz kutusunda onu bekler.

**Why this priority**: Metnin kaybolması, kullanıcıyı çözmeye çalıştığımız zahmete geri döndürür.

**Independent Test**: Oturum kapatılır, bölüm aktarılır, giriş yapılır ve kutuya bakılır.

**Acceptance Scenarios**:

1. **Given** oturum kapalı, **When** kullanıcı bölümü aktarıp giriş yapar, **Then** metin kutuda eksiksiz durur.

---

### User Story 3 - Sorunları anlaşılır biçimde bildirme (Priority: P3)

Aktarma yapılamadığında kullanıcı nedenini ve ne yapacağını Türkçe bir mesajla öğrenir.

**Why this priority**: Ana akış bunsuz da çalışır, ama sessiz hata eklentiyi bozuk gösterir.

**Independent Test**: Uzun bölüm, yazısız bölüm ve eklentinin çalışamadığı bir sayfa ayrı ayrı denenir.

**Acceptance Scenarios**:

1. **Given** yazısı 100 KB sınırını aşan bir bölüm, **When** seçilir, **Then** metin kesilmez ve aktarılmaz, kullanıcıya daha küçük bir bölüm seçmesi söylenir.
2. **Given** yalnızca görselden oluşan bir bölüm, **When** seçilir, **Then** bölümde yazı bulunamadığı söylenir.
3. **Given** eklentinin çalışmasına izin verilmeyen bir sayfa (ör. tarayıcının ayar sayfası), **When** eklentiye basılır, **Then** bu sayfada çalışmadığı belirtilir.

### Edge Cases

- Seçim modundayken bağlantı içeren bir bölüme tıklanırsa bağlantı açılmaz, yalnızca bölüm seçilir.
- Seçim modu açıkken eklentiye tekrar basılırsa ikinci bir mod açılmaz.
- Türkçe harfler sınır hesabında daha fazla yer tutar; sınırın altında görünen metin sonradan reddedilmemelidir.
- İlan, sayfanın içine gömülü başka bir sayfadaysa seçilemeyebilir; bu durumda kullanıcı kopyala-yapıştıra döner.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Eklenti, yalnızca kullanıcı bastığında seçim modunu açmalıdır.
- **FR-002**: Seçim modunda farenin üzerindeki bölüm görünür biçimde vurgulanmalıdır.
- **FR-003**: Bir bölüme tıklandığında yalnızca o bölümün görünür yazısı, ekrandan taşan kısmı dahil, alınmalıdır.
- **FR-004**: CareerTracker, alınan metin ilan analizi kutusuna yazılmış halde açılmalıdır.
- **FR-005**: Türkçe karakterler ve satır düzeni korunmalıdır.
- **FR-006**: Analiz, kullanıcı başlatmadan başlamamalıdır.
- **FR-007**: Oturum kapalıysa metin girişten sonrasına kadar korunmalıdır.
- **FR-008**: 100 KB analiz sınırını aşan metin kesilmeden reddedilmeli ve kullanıcı yönlendirilmelidir.
- **FR-009**: Yazısız bölümde ve desteklenmeyen sayfada anlaşılır bir uyarı gösterilmelidir.
- **FR-010**: Esc, seçim modunu aktarma yapmadan kapatmalıdır.
- **FR-011**: Eklenti, CareerTracker şifresini veya oturum bilgisini okumamalı ve saklamamalıdır.
- **FR-012**: İlan metni CareerTracker dışında hiçbir yere gönderilmemeli, aktarma bitince eklentide saklanmamalıdır.
- **FR-013**: Kullanıcı, vurgulanan bölümü tıklamadan önce klavyeyle büyütüp küçültebilmelidir.

### Kapsam Dışı

- İlanların kendiliğinden çekilmesi
- İlanların veya tekliflerin fayda açısından sıralanması (ayrı spec olacak)
- Görüntü alma ve görüntüden yazı okuma
- Eklenti mağazasında yayın
- Mobil tarayıcılar

### Key Entities

- **Aktarılan metin**: Seçilen bölümün yazısı. Geçicidir; kullanıcı analiz sonucunu kaydetmedikçe saklanmaz.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Kullanıcı ilanı en fazla 2 tıkla (eklenti + bölüm) ve kopyala-yapıştır yapmadan kutuya aktarır.
- **SC-002**: Oturum açıkken, eklentiye basmaktan metni kutuda görmeye kadar geçen süre 10 saniyeyi aşmaz (sunucu uyanıkken).
- **SC-003**: En az 3 farklı ilan sitesinde yapılan denemelerin hepsinde kutudaki metin seçilen bölümle aynıdır ve yandaki ilanları içermez.
- **SC-004**: User Story 3'teki üç hata durumunun hepsinde kullanıcı bir uyarı görür.
- **SC-005** *(ürün hedefi, yayından sonra ölçülür)*: Deneyen 5 kişiden en az 4'ü ilan eklemeyi eski yönteme göre daha kolay bulduğunu söyler.

## Assumptions

- İlk sürüm masaüstü Chrome'da, geliştirici modunda elle yüklenerek kullanılır.
- CareerTracker'daki ilan analizi, giriş ve 100 KB sınırı olduğu gibi kalır.
- Kullanıcının CareerTracker hesabı vardır (yeni kayıtlar kapalı).
- Ücretsiz sunucu uykudaysa ilk açılış daha uzun sürebilir; bu SC-002'ye dahil değildir.
