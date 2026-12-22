# Implementation Plan: İlan Aktarma Eklentisi

**Branch**: `feature/browser-extension` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

## Summary

Küçük bir Chrome eklentisi, kullanıcının sayfada seçtiği bölümün yazısını alır ve CareerTracker'ı yeni sekmede, metin adresin `#` kısmında olacak şekilde açar. CareerTracker metni okur, adresten siler ve ilan analizi kutusuna yazar. Sunucu ve veritabanı değişmez.

## Technical Context

**Language/Version**: JavaScript (eklentide derleme adımı yok), React 19 (mevcut arayüz)

**Primary Dependencies**: Chrome Manifest V3; yeni npm paketi yok

**Storage**: N/A (metin yalnızca bellekte ve geçici olarak adreste)

**Testing**: Vitest + jsdom (mevcut `npm test`), gerçek Chrome'da elle deneme

**Target Platform**: Masaüstü Chrome, geliştirici modunda yüklenen eklenti

**Project Type**: Web uygulaması + tarayıcı eklentisi

**Performance Goals**: Sunucu uyanıkken eklentiye basmaktan dolu kutuya en fazla 10 sn

**Constraints**: Analiz isteğinin tamamı en fazla 100.000 bayt; eklenti yalnızca basıldığı sekmeye erişir

**Scale/Scope**: 1 eklenti, arayüzde 1 yeni modül ve `App.jsx` içinde küçük bir bağlantı

## Constitution Check

| İlke | Durum |
|---|---|
| I. Kullanıcı verisi | ✅ Eklenti CareerTracker sayfasına erişmez, şifre ve oturumu göremez |
| II. Çalıştırarak doğrula | ✅ Otomatik testler + [quickstart.md](./quickstart.md) |
| III. Önce sadelik | ✅ Yeni paket, sunucu değişikliği ve ayar ekranı yok |
| IV. Migration | ✅ Şema değişmiyor |
| V. Öğreten geliştirme | ✅ 5'ten fazla dosya olduğu için kod öncesi kullanıcı onayı gerekiyor |

Tasarım sonrası tekrar bakıldı, sonuç aynı.

## Tasarım

| Parça | Tek işi |
|---|---|
| `extension/manifest.json` | Eklentinin kimliği ve izinleri (`activeTab`, `scripting`) |
| `extension/background.js` | Basılınca seçim modunu başlatır, gelen metinle CareerTracker'ı açar |
| `extension/picker.js` | Vurgulama, seçme, Esc ve sayfa içi uyarılar |
| `extension/transfer.js` | Boyut kontrolü ve adres oluşturma (sayfadan bağımsız, test edilebilir) |
| `extension/unsupported.html` | "Bu sayfada çalışmıyor" penceresi |
| `frontend/src/jobTextImport.js` | Metni adresten okur ve adresi temizler |
| `frontend/src/App.jsx` | Metni kutuya koyar, ilgili ekranı açar |

```mermaid
sequenceDiagram
    actor K as Kullanıcı
    participant E as Eklenti
    participant S as İlan sayfası
    participant C as CareerTracker
    K->>E: Eklentiye basar
    E->>S: Seçim modunu açar
    K->>S: Bölüme tıklar
    S->>E: Bölümün yazısı (boyut uygunsa)
    E->>C: Yeni sekme, metin # kısmında
    C->>C: Metni okur, adresten siler
    Note over C: Oturum kapalıysa önce giriş
    C-->>K: Analiz kutusu dolu, analiz başlamadı
```

**Performans**: Metin bir kez alınır, bölüm ararken yalnızca uzunluğuna bakılır. Adres, en kötü durumda (tüm harfler kodlanırsa) yaklaşık 300 KB olur; Chrome'un 2 MB sınırının altındadır.

**Karar**: Metin adresin `#` kısmıyla taşınır, çünkü bu kısım sunucuya gönderilmez ve şifre sıfırlama aynı yöntemi zaten kullanıyor. Elenen: eklentinin CareerTracker sayfasına kod yerleştirmesi (oturuma erişim izni gerektirir). Ayrıntılar: [research.md](./research.md).

## Project Structure

### Documentation (this feature)

```text
specs/001-ilan-aktarma-eklentisi/
├── spec.md
├── plan.md
├── research.md
├── contracts/metin-aktarimi.md
├── quickstart.md
└── tasks.md                     # /speckit-tasks oluşturacak
```

`data-model.md` yok: saklanan veri yok, tek geçici veri olan metin sözleşmede tanımlı.

### Source Code (repository root)

```text
extension/
├── manifest.json
├── background.js
├── picker.js
├── transfer.js
├── unsupported.html
└── README.md                    # Kurulum adımları

frontend/src/
├── App.jsx                      # Değişecek
├── jobTextImport.js             # Yeni
└── jobTextImport.test.jsx       # Yeni; eklentinin transfer.js'ini de dener
```

**Structure Decision**: Eklenti kendi klasöründe durur; yayın paketine girmez. Test, mevcut `npm test` ve CI içinde çalışsın diye `frontend/src` altındadır.

## Riskler

- **İlk açılış**: Ücretsiz sunucu uykudayken Render'ın bekleme ekranı `#` kısmını kaybettirebilir. Canlıda denenecek.
- **Canlı yayın**: PR #148'in yayını başarısız oldu. Düzelene kadar özellik yalnızca yerelde kullanılabilir.
- **Tarayıcı geçmişi**: Metin adresten silinir, ama Chrome ilk adresi yerel geçmişe yazabilir. Denenecek; yazıyorsa kullanıcıya söylenecek.
