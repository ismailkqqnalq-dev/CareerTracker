# Feature Specification: Başvuru Sıralama

**Feature Branch**: `feature/opportunity-ranking` | **Created**: 2026-12-22 | **Status**: Draft

**Input**: "Fayda açısından sıralama": başvuru ve teklifleri maaş, konum ve öğrenme fırsatına göre karşılaştırmak.

## Sorun

Birden çok seçenek arasında kalan kullanıcı, neyin kendisi için önemli olduğunu sayıya dökemediği için kararı erteliyor.

## User Scenarios & Testing

### User Story 1 - Seçenekleri sıralama (P1)

Kullanıcı karşılaştıracağı başvuruları seçer, dört ölçütün önemini belirler ve puana göre sıralı listeyi görür.

1. **Given** seçilmiş en az iki başvuru, **Then** bilgisi tam olanlar 1..n sıralanır; her birinin 0-100 arası puanı, her ölçütten aldığı değer ve hesabın tek satırı ("(3×75 + 3×100) ÷ 6 = 88") görünür.
2. **Given** bir ölçütün önemi değişti, **Then** sıralama hemen güncellenir.
3. **Given** bir ölçütün önemi 0, **Then** o ölçüt puanı etkilemez.
4. **Given** önemi 0'dan büyük bir ölçütün bilgisi eksik bir başvuru, **Then** sıralamaya girmez; "Bilgisi eksik olanlar" listesinde, sıra numarasız ve soluk görünür; "Eldeki bilgilerle: 78/100" ve "Eksik: Maaş, Konum" yazar, nasıl tamamlanacağı söylenir.

### User Story 2 - Kendi puanını verme (P1)

Konum ve öğrenme fırsatı kişiseldir; kullanıcı her başvuru için 1-5 arası puan verir. Verilen puanlar ve önemler aynı tarayıcıda tekrar açılınca durur.

### Edge Cases

- Eksik bilgi sıfır sayılmaz ama o başvuru, bilgisi tam olanların arasına da girmez: önemi 0'dan büyük her ölçütün bilgisi yoksa başvuru "Bilgisi eksik olanlar" listesine gider (eldeki bilgilerle hesaplanan geçici puana göre sıralı). Önemi 0 olan ölçüt hiçbir zaman eksik sayılmaz.
- Hiçbir başvurunun bilgisi tam değilse bir cümleyle söylenir, yalnızca eksik olanlar listesi gösterilir.
- Beceri uyumu isteği başarısız olursa kendi hata mesajı ve "tekrar dene" düğmesi kalır; eksik bilgi sayılmaz. Yüklenirken başvuru eksik diye gösterilmez.
- İki veya daha fazla seçili başvuruda maaş varsa para birimi/dönem uyarısı sonuçların yanında açıkça gösterilir (euro önce çevrilmelidir).
- Bütün önemler 0 ise veya hiç bilgi yoksa puan yerine açıklama gösterilir.
- Puanı eşit olanlar aynı sırayı alır.
- Reddedilen başvurular listelenmez.

## Requirements

- **FR-001**: Ölçütler: maaş, beceri uyumu, konum, öğrenme fırsatı. Önem 0-5, varsayılan 3.
- **FR-002**: Maaş, seçilenler içindeki en yüksek maaşa oranlanmalıdır. Beceri uyumu mevcut eşleşme yüzdesidir. Kişisel puan n/5 olarak hesaplanır.
- **FR-003**: Puan, bilgisi olan ölçütlerin önem ağırlıklı ortalamasıdır. Sıra numarası yalnızca önemi 0'dan büyük bütün ölçütlerin bilgisi olan başvurulara verilir; eksik olanlar ayrı listede, sıra numarasız gösterilir. Puanı eşit olanlar aynı sırayı alır.
- **FR-004**: Aynı anda en fazla 10 başvuru karşılaştırılabilir. Seçim, önemler ve puanlarla birlikte tarayıcıda e-postaya göre saklanır (geçersiz, listede olmayan ve "Reddedildi" id'leri atılır). Saklı seçim yoksa "Teklif" durumundakiler seçili gelir; ikiden azsa ilk diğer başvurularla üçe tamamlanır. Kullanıcının bilerek boşalttığı seçim boş kalır.
- **FR-005**: Maaşların aynı para birimi ve dönemde olması gerektiği kullanıcıya söylenmelidir.
- **FR-006**: Sonuç tavsiye değil, kullanıcının verdiği önemlerin hesabı olarak sunulmalıdır.

### Kapsam Dışı

Veritabanında saklama, otomatik maaş veya şirket verisi çekme, yapay zekâ önerisi.

## Success Criteria

- **SC-001**: Kullanıcı üç başvuruyu bir dakikadan kısa sürede sıralar.
- **SC-002**: Listedeki her puan, ekranda görünen değerlerden elle hesaplanabilir.

## Plan

- `frontend/src/ranking.js`: hesap ve tarayıcıda saklama (saf fonksiyonlar). `frontend/src/RankingPanel.jsx`: ekran. Mevcut `/opportunities` ve `/opportunities/{id}/skill-match` uçları kullanılır; yalnızca seçilenler için istek atılır.
- **Karar (eksik bilgi)**: Eksik ölçütlü başvuru sıralamaya girmez, ayrı listeye gider; böylece maaşı olmayan teklif 100 alıp birinci görünmez. Elenen: eksik ölçütü 0 saymak (haksız cezalandırır) ve eksiği ortalamadan çıkarıp aynı listede sıralamak (kullanıcı testinde yanıltıcı bulundu).
- **Karar**: Kişisel puanlar ilk sürümde tarayıcıda durur. Elenen: yeni veritabanı alanları (migration ve canlı veritabanı değişikliği ister; özellik tutarsa eklenir). Bedeli: puanlar başka cihazda görünmez.
