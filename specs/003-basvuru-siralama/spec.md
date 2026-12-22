# Feature Specification: Başvuru Sıralama

**Feature Branch**: `feature/opportunity-ranking` | **Created**: 2026-12-22 | **Status**: Draft

**Input**: "Fayda açısından sıralama": başvuru ve teklifleri maaş, konum ve öğrenme fırsatına göre karşılaştırmak.

## Sorun

Birden çok seçenek arasında kalan kullanıcı, neyin kendisi için önemli olduğunu sayıya dökemediği için kararı erteliyor.

## User Scenarios & Testing

### User Story 1 - Seçenekleri sıralama (P1)

Kullanıcı karşılaştıracağı başvuruları seçer, dört ölçütün önemini belirler ve puana göre sıralı listeyi görür.

1. **Given** seçilmiş en az iki başvuru, **Then** her birinin 0-100 arası puanı ve her ölçütten aldığı değer görünür, liste büyükten küçüğe sıralıdır.
2. **Given** bir ölçütün önemi değişti, **Then** sıralama hemen güncellenir.
3. **Given** bir ölçütün önemi 0, **Then** o ölçüt puanı etkilemez.

### User Story 2 - Kendi puanını verme (P1)

Konum ve öğrenme fırsatı kişiseldir; kullanıcı her başvuru için 1-5 arası puan verir. Verilen puanlar ve önemler aynı tarayıcıda tekrar açılınca durur.

### Edge Cases

- Maaşı yazılmamış veya becerisi eklenmemiş başvuruda o ölçüt sıfır sayılmaz, hesaba katılmaz ve "bilgi yok" yazar. Kaç ölçütle hesaplandığı gösterilir.
- Bütün önemler 0 ise veya hiç bilgi yoksa puan yerine açıklama gösterilir.
- Puanı eşit olanlar aynı sırayı alır.
- Reddedilen başvurular listelenmez.

## Requirements

- **FR-001**: Ölçütler: maaş, beceri uyumu, konum, öğrenme fırsatı. Önem 0-5, varsayılan 3.
- **FR-002**: Maaş, seçilenler içindeki en yüksek maaşa oranlanmalıdır. Beceri uyumu mevcut eşleşme yüzdesidir. Kişisel puan n/5 olarak hesaplanır.
- **FR-003**: Puan, bilgisi olan ölçütlerin önem ağırlıklı ortalamasıdır.
- **FR-004**: Aynı anda en fazla 10 başvuru karşılaştırılabilir. İlk açılışta "Teklif" durumundakiler seçili gelir.
- **FR-005**: Maaşların aynı para birimi ve dönemde olması gerektiği kullanıcıya söylenmelidir.
- **FR-006**: Sonuç tavsiye değil, kullanıcının verdiği önemlerin hesabı olarak sunulmalıdır.

### Kapsam Dışı

Veritabanında saklama, otomatik maaş veya şirket verisi çekme, yapay zekâ önerisi.

## Success Criteria

- **SC-001**: Kullanıcı üç başvuruyu bir dakikadan kısa sürede sıralar.
- **SC-002**: Listedeki her puan, ekranda görünen değerlerden elle hesaplanabilir.

## Plan

- `frontend/src/ranking.js`: hesap ve tarayıcıda saklama (saf fonksiyonlar). `frontend/src/RankingPanel.jsx`: ekran. Mevcut `/opportunities` ve `/opportunities/{id}/skill-match` uçları kullanılır; yalnızca seçilenler için istek atılır.
- **Karar**: Kişisel puanlar ilk sürümde tarayıcıda durur. Elenen: yeni veritabanı alanları (migration ve canlı veritabanı değişikliği ister; özellik tutarsa eklenir). Bedeli: puanlar başka cihazda görünmez.
