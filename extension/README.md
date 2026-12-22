# CareerTracker İlan Aktarma eklentisi

İlan sayfasında seçtiğin bölümün yazısını CareerTracker'ın analiz kutusuna aktarır. Derleme adımı yok.

## Kurulum

1. Chrome'da `chrome://extensions` sayfasını aç.
2. Sağ üstten **Geliştirici modu**'nu aç.
3. **Paketlenmemiş öğe yükle**'ye basıp bu `extension/` klasörünü seç.

## Kullanım

1. Bir ilan sayfasında eklenti simgesine bas.
2. Fareyi gezdir; vurgulanan bölüme tıkla. `↑` bölümü büyütür, `↓` küçültür, `Esc` vazgeçirir.
3. CareerTracker yeni sekmede, ilan metni analiz kutusunda dolu olarak açılır. Analizi sen başlatırsın.

## Adresi değiştirme

`background.js` dosyasının başındaki `APP_URL` değerini CareerTracker'ın adresiyle değiştir (sonunda `/` olmasın). Sonra `chrome://extensions` sayfasında eklentiyi yenile.

## İzinler

- `activeTab`: yalnızca simgeye bastığın sekmeye, o an erişir.
- `scripting`: seçim modunu o sekmeye yüklemek için.

Eklenti başka sitelere erişmez, metni saklamaz ve CareerTracker dışında hiçbir yere göndermez.

## Bilinen sınırlar

- Sayfaya gömülü çerçevelerde (iframe) ve PDF görüntüleyicide bölüm seçilemez; metni kopyalayıp yapıştır.
- `chrome://` sayfalarında ve Chrome Web Mağazası'nda çalışmaz.
- Metin 100 KB'ı aşarsa kesilmez, daha küçük bölüm seçmen istenir.
