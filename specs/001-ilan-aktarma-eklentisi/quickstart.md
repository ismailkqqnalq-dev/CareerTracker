# Quickstart: Özelliği deneme

## Hazırlık

1. API: `python -m uvicorn app.main:app --reload`
2. Arayüz: `cd frontend && npm run dev`
3. Chrome'da `chrome://extensions` → Geliştirici modu → "Paketlenmemiş öğe yükle" → `extension/` klasörü

## Otomatik kontrol

`cd frontend && npm test` ve `npm run build` hatasız biter.

## Elle deneme

| # | Yap | Beklenen | Spec |
|---|---|---|---|
| 1 | Yanında başka ilanlar olan sayfada ilanı seç | Kutuda yalnızca seçilen ilan var | US1-1, SC-003 |
| 2 | Türkçe harfli ilan seç | Harfler aynen görünür | US1-2 |
| 3 | Ekrandan uzun ilan seç | Son satır da kutuda | US1-3 |
| 4 | Metin gelince bekle | Analiz başlamaz | US1-4 |
| 5 | Seçim modunda Esc'e bas | Mod kapanır, sekme açılmaz | US1-5 |
| 6 | Oturumu kapat, ilan seç, giriş yap | Metin kutuda bekler | US2-1 |
| 7 | 100 KB'tan uzun bölüm seç | "Daha küçük bölüm seç" uyarısı | US3-1 |
| 8 | Yalnızca görsel içeren bölüm seç | "Yazı bulunamadı" uyarısı | US3-2 |
| 9 | `chrome://extensions` sayfasında eklentiye bas | "Bu sayfada çalışmıyor" penceresi | US3-3 |
| 10 | Bağlantı içeren bölüme tıkla | Bağlantı açılmaz | Edge case |
| 11 | ↑ ve ↓ tuşlarına bas | Vurgulanan bölüm büyür ve küçülür | FR-013 |
| 12 | Simgeye bas, fareye dokunmadan Enter'a bas | Ana bölüm baştan vurgulu; Enter yeni sekmeyi açar | Klavye |
| 13 | Aktarım sonrası açılan adrese bak | `#ilan-metni=...&ilan-adresi=<ilan sayfası>` (ilk gezinti) | Adres |

1–3 en az üç farklı ilan sitesinde tekrarlanır. Canlı sürümde ayrıca 1 numara, site uykudayken denenir.
