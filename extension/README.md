# CareerTracker İlan Aktarma eklentisi

İş ilanı sayfasında seçtiğin bölümün yazısını CareerTracker'a aktarır. Derleme adımı yok.

## Kurulum (yalnızca bir kez; bir yakının da yapabilir)

1. Bilgisayarda CareerTracker proje klasörünü aç. İçinde **extension** adlı bir klasör var; kurulumda onu seçeceksin.
2. Chrome'u aç, adres çubuğuna `chrome://extensions` yaz ve Enter'a bas.
3. Sayfanın sağ üstündeki **Geliştirici modu** düğmesini aç.
4. Solda çıkan **Paketlenmemiş öğe yükle** düğmesine bas.
5. Açılan pencerede proje klasörünün içindeki **extension** klasörünü seç ve **Klasörü Seç**'e bas.
6. Chrome'un sağ üstündeki yapboz simgesine bas, "CareerTracker İlan Aktarma"nın yanındaki iğneye bas. Simge artık hep görünür.

Bir kez kurunca bir daha yapmana gerek yok. Klasörü silip başka yere taşırsan eklentiyi yeniden yüklemen gerekir.

## Eklenti neyi görebilir, neyi göremez?

- Yalnızca simgeye bastığın sekmedeki sayfayı ve yalnızca o an görebilir. Başka sekmelere, geçmişine, şifrelerine bakamaz.
- Seçtiğin bölümün yazısını ve o sayfanın adresini CareerTracker'ı açan yeni sekmeye koyar. Başka hiçbir yere göndermez, kaydetmez.
- Hiçbir şeyi kendiliğinden göndermez: sen seçmeden ve onaylamadan (tıklama ya da Enter) yazı aktarılmaz. Analizi de sen başlatırsın.

## Kullanım

1. Bir ilan sayfasında eklenti simgesine bas. Ekranın altında bir çubuk çıkar ve sayfanın ana bölümü mavi çerçeveyle işaretlenir.
2. **Fareyle:** Fareyi gezdir, doğru bölüm mavi olunca tıkla. Yazı CareerTracker'da yeni sekmede dolu gelir.
3. **Klavyeyle:** Fareye dokunmadan da olur. `↑` işaretli bölümü büyütür, `↓` küçültür, `Enter` seçer. Vazgeçmek için `Esc`.
4. CareerTracker, ilanın adresini de bağlantı alanı için hazır tutar. Analizi sen başlatırsın.

## Adresi değiştirme (teknik)

`background.js` dosyasının başındaki `APP_URL` değerini CareerTracker'ın adresiyle değiştir (sonunda `/` olmasın). Sonra `chrome://extensions` sayfasında eklentiyi yenile.

## Bilinen sınırlar

- Bazı sitelerde ilan, sayfanın içine gömülü ayrı bir pencerede (iframe) durur; eklenti oraya giremez. Aynı şekilde PDF görüntüleyicide de seçilemez. Bu durumda ilan yazısını kopyalayıp CareerTracker'ın kutusuna yapıştır.
- Chrome'un kendi sayfalarında (`chrome://...`) ve Chrome Web Mağazası'nda çalışmaz; "Bu sayfada çalışmıyor" uyarısı çıkar.
- Seçilen yazı çok uzunsa (yaklaşık 100 bin harf; normal bir ilandan çok daha uzun) aktarılmaz ve daha küçük bir bölüm seçmen istenir. Yazı asla sessizce kesilmez.
- Sayfanın adresi 2000 karakterden uzunsa ya da `http`/`https` değilse adres taşınmaz; yazı yine aktarılır.
