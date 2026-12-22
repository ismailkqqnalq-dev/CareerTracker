# Tasks: İlan Aktarma Eklentisi

**Input**: `specs/001-ilan-aktarma-eklentisi/` altındaki tasarım belgeleri

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [contracts/metin-aktarimi.md](./contracts/metin-aktarimi.md)

**Tests**: Dahil. Proje kuralı (Constitution II) değişikliğin testle ve çalıştırılarak doğrulanmasını istiyor.

**Organization**: Görevler kullanıcı hikâyelerine göre gruplandı; her hikâye tek başına denenebilir.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Başka bir açık görevi beklemez ve farklı dosyadadır, aynı anda yapılabilir
- **[US1..3]**: spec.md'deki kullanıcı hikâyesi

---

## Phase 1: Setup

**Purpose**: Chrome'un yükleyebildiği boş bir eklenti

- [X] T001 `extension/manifest.json` dosyasını oluştur: Manifest V3, `action`, servis çalışanı olarak `background.js`, yalnızca `activeTab` ve `scripting` izinleri, simge alanı yok (FR-001, FR-011)

---

## Phase 2: Foundational

**Purpose**: Eklenti ile CareerTracker'ın ortak dili. İki taraf da buna bağlı.

- [X] T002 `extension/transfer.js` içinde metni kırpıp sözleşmedeki adresi üreten fonksiyonu yaz; hem eklentide hem testte kullanılabilsin (FR-004, FR-005)

**Checkpoint**: Metin verilince doğru adres üretiliyor

---

## Phase 3: User Story 1 - İlanın istenen bölümünü aktarma (Priority: P1) 🎯 MVP

**Goal**: Eklentiye bas, bölüme tıkla, metni CareerTracker'da analiz kutusunda gör.

**Independent Test**: Oturum açıkken quickstart.md 1–5, 10 ve 11 numaralı denemeler.

### Tests for User Story 1

- [X] T003 [US1] `frontend/src/jobTextImport.test.jsx` içinde önce başarısız olan testleri yaz: `transfer.js` adresinden okunan metin Türkçe harfler, satır sonları, `%`, `&` ve `#` ile aynen döner; bozuk veya boş adres yok sayılır; adres temizlenir; uygulama analiz ekranında dolu kutuyla açılır ve `/job-analysis` çağrılmaz

### Implementation for User Story 1

- [X] T004 [US1] `frontend/src/jobTextImport.js` içinde metni `#ilan-metni=` kısmından okuyan ve adresi temizleyen fonksiyonları yaz; `frontend/src/PasswordReset.jsx` içindeki örneği izle
- [X] T005 [US1] `frontend/src/App.jsx` içinde okunan metni `jobText` başlangıç değeri yap ve metin varsa `suggestions` ekranını aç; T003 testleri geçsin (FR-004, FR-006)
- [X] T006 [P] [US1] `extension/picker.js` içinde seçim modunu yaz: en az 200 karakterlik bölümü vurgula, ↑/↓ ile büyüt/küçült, tıklayınca `innerText` al, bağlantının açılmasını engelle, Esc ile kapat, ikinci kez açılma (FR-002, FR-003, FR-010, FR-013)
- [X] T007 [US1] `extension/background.js` içinde basılınca `transfer.js` ve `picker.js` dosyalarını sekmeye yükle, gelen metinle CareerTracker'ı yeni sekmede aç; adres dosyanın başında tek sabit olsun, metni saklama (FR-001, FR-012)
- [X] T008 [US1] Eklentiyi Chrome'a yükle ve quickstart.md 1–5, 10, 11 denemelerini yap

**Checkpoint**: 🎯 Sunumda gösterilebilir. Süre biterse burada durulabilir.

---

## Phase 4: User Story 2 - Giriş yapılmamışken metni koruma (Priority: P2)

**Goal**: Metin, giriş yapıldıktan sonra kutuda bekler.

**Independent Test**: quickstart.md 6 numaralı deneme.

- [X] T009 [US2] `frontend/src/jobTextImport.test.jsx` içine test ekle: oturum kapalıyken gelen metin girişten sonra kutuda durur; kalırsa `frontend/src/App.jsx` düzelt (FR-007)

**Checkpoint**: Oturum açık ve kapalıyken metin kaybolmuyor

---

## Phase 5: User Story 3 - Sorunları anlaşılır biçimde bildirme (Priority: P3)

**Goal**: Aktarma olmazsa kullanıcı nedenini ve ne yapacağını görür.

**Independent Test**: quickstart.md 7–9 numaralı denemeler.

- [X] T010 [US3] `frontend/src/jobTextImport.test.jsx` içine boyut testleri ekle: isteğin tamamı tam 100.000 bayt ise kabul, 100.001 ise ret; Türkçe harfler 2 bayt sayılır
- [X] T011 [US3] `extension/transfer.js` içine boş metin ve boyut kontrolünü ekle; T010 testleri geçsin (FR-008)
- [X] T012 [US3] `extension/picker.js` içinde "daha küçük bölüm seç" ve "bu bölümde yazı bulunamadı" uyarılarını göster, seçim modu açık kalsın (FR-008, FR-009)
- [X] T013 [P] [US3] `extension/unsupported.html` penceresini yaz ve `extension/background.js` içinde sayfaya erişilemeyince aç (FR-009)

**Checkpoint**: Üç hata durumunun hepsinde uyarı çıkıyor

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T014 [P] `extension/README.md` içine kurulum, kullanım ve adres değiştirme adımlarını yaz
- [ ] T015 quickstart.md dosyasındaki tüm denemeleri yap, 1–3'ü üç farklı ilan sitesinde tekrarla; Chrome geçmişine metin yazılıp yazılmadığına bak ve sonucu `specs/001-ilan-aktarma-eklentisi/research.md` dosyasına ekle
- [X] T016 `.claude/skills/verify/SKILL.md` adımlarını çalıştır: tüm testler ve arayüz derlemesi temiz olsun

Canlı sürüm denemesi (site uykudayken açılış) bu listede yok: önce PR #148'in başarısız yayını düzelmeli.

---

## Dependencies & Execution Order

- **Sıra**: Phase 1 → 2 → 3 → 4 → 5 → 6
- **US1**: T003 → T004 → T005; T006 → T007; T008 ikisini de bekler
- **US2**: T005'i bekler, eklentiden bağımsızdır
- **US3**: T010 → T011 → T012; T013 yalnızca T007'yi bekler

### Parallel Opportunities

T002 bitince iki kol aynı anda ilerleyebilir:

```text
Kol A (CareerTracker): T003 → T004 → T005 → T009
Kol B (eklenti):       T006 → T007
```

## Implementation Strategy

1. **MVP**: T001–T008. Ana akış çalışır, sunumda gösterilir.
2. **Sonra**: US2 (T009), ardından US3 (T010–T013).
3. **Son**: T014–T016, commit ve PR.
