# Feature Specification: CV Analizi

**Feature Branch**: `feature/cv-comparison` | **Created**: 2026-12-22 | **Status**: Draft

**Input**: "CV analizi gibi bir şey yapalım, her iş ilanı için CV'yi güncelleyen." Bu spec ilk parçadır: karşılaştırma. CV'yi yeniden yazma ayrı spec olacak.

## Sorun

İlanda istenen bir beceriyi bildiği halde CV'sine yazmayan kullanıcı bunu fark etmiyor.

## User Scenarios & Testing

### User Story 1 - İlanı CV ile karşılaştırma (P1)

İlan analiz edildikten sonra kullanıcı CV metnini yapıştırır ve karşılaştırır. İlandaki her beceri üç gruptan birine düşer.

1. **Given** analiz edilmiş ilan, **When** CV karşılaştırılır, **Then** beceriler "CV'nde var", "Profilinde var, CV'nde yok" ve "İkisinde de yok" olarak ayrılır; hiçbir beceri iki grupta olmaz.
2. **Given** ilanda "zorunlu" geçen bir beceri, **Then** kendi grubunda önce gelir ve zorunlu olduğu yazar.
3. **Given** yeni bir ilan analiz edildi, **Then** eski karşılaştırma ekranda kalmaz, CV metni kalır.

### User Story 2 - CV'yi hatırlama (P2)

Eklenti her ilanı yeni sekmede açar; CV'yi her seferinde yapıştırmak zahmetlidir.

1. **Given** "Bu tarayıcıda hatırla" işaretli, **When** yeni sekme açılır, **Then** CV kutuda hazırdır.
2. **Given** işaretli değil, **Then** CV hiçbir yerde saklanmaz. İşaret kaldırılınca saklanan metin silinir.
3. **Given** kullanıcı çıkış yapar veya başka hesapla girer, **Then** saklanan CV görünmez.
4. **Given** "Bu tarayıcıda hatırla" işaretli, **Then** CV ancak karşılaştırma başarılı olunca saklanır; reddedilen metin saklanmaz.
5. **Given** kullanıcı menüde başka ekrana geçip döner, **Then** yazdığı CV metni kutuda durur; çıkışta silinir.

### Edge Cases

- CV'de tanınan beceri yoksa hata değil, açıklama gösterilir.
- İlanda tanınan beceri yoksa karşılaştırma yapılamayacağı söylenir.
- 100 KB sınırı aşılırsa anlaşılır uyarı çıkar.

## Requirements

- **FR-001**: Gruplama beceri kimliğine göre yapılmalıdır; farklı yazımlar (ör. Postgres / PostgreSQL) aynı sayılır.
- **FR-002**: "İkisinde de yok" grubu CV'ye eklenmesi önerilen beceri gibi sunulmamalıdır; bilmiyorsa öğrenilecek konu olduğu yazmalıdır.
- **FR-003**: Sonuç, işe uygunluk veya başarı olasılığı gibi sunulmamalıdır.
- **FR-004**: CV metni sunucuda saklanmamalıdır. Tarayıcıda yalnızca kullanıcı isterse saklanmalıdır.

### Kapsam Dışı

CV'yi yeniden yazma, PDF/Word yükleme, yapay zekâ modeli, sunucu değişikliği.

## Success Criteria

- **SC-001**: CV hatırlanıyorsa kullanıcı yeni bir ilanda tek tıkla karşılaştırma görür.
- **SC-002**: İlandaki tanınan becerilerin tamamı tam olarak bir grupta yer alır.

## Plan

- CV metni, ilanla aynı `/job-analysis` ucuna gönderilir; bu uç metindeki becerileri bulur ve metni saklamaz. Yeni uç yazılmaz.
- `frontend/src/cvComparison.js`: gruplama ve tarayıcıda saklama (saf fonksiyonlar). `frontend/src/CvComparison.jsx`: ekran.
- **Karar**: Mevcut analiz ucu yeniden kullanıldı. Elenen: ayrı CV ucu (aynı beceri bulma işini ikinci kez yazmak olurdu).
