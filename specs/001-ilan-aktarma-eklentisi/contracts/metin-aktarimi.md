# Sözleşme: Eklenti → CareerTracker metin aktarımı

## Biçim

```text
<CareerTracker adresi>/#ilan-metni=<encodeURIComponent(metin)>&ilan-adresi=<encodeURIComponent(sayfa adresi)>
```

`&ilan-adresi=...` kısmı isteğe bağlıdır; eski biçim (yalnızca `#ilan-metni=...`) geçerlidir. Metin kodlandığı için içindeki `&` karakteri `%26` olur; kodlanmamış `&ilan-adresi=` yalnızca gerçek ayraç olabilir.

## Eklentinin yükümlülükleri

- Metnin başındaki ve sonundaki boşluklar atılır; boş metin gönderilmez.
- `JSON.stringify({ text: metin })` UTF-8 olarak 100.000 baytı aşarsa gönderilmez.
- Sayfa adresi gönderen sekmeden (`sender.tab.url`, `activeTab` verir) alınır; sayfanın verdiği bir veriden alınmaz. Yalnızca `http:`/`https:` olabilir; `#` kısmı ve kullanıcı bilgisi (`kullanici:parola@`) atılır. Adres uygun değilse veya 2000 karakterden uzunsa parametre hiç eklenmez.
- Metin hiçbir zaman kesilmez ve eklentide saklanmaz.

## CareerTracker'ın yükümlülükleri

- `#ilan-metni=` ile açılırsa metin çözülür, adresten hemen silinir ve analiz kutusuna **düz yazı** olarak konur.
- `readJobLinkFromUrl()` adresi okur: yalnızca `http/https`, 2000 karakteri aşmayan, çözülebilir adres döner; aksi halde `""`. Adres `javascript:`, `data:` gibi şemalarda veya bozuk kodlamada yok sayılır. Hash silinmeden (`clearJobTextFromUrl`) önce okunmalıdır. `readJobTextFromUrl()` adres parametresini metne katmaz.
- İlan analizi ekranı açılır; analiz kendiliğinden başlamaz.
- Oturum kapalıysa metin, giriş tamamlanana kadar bellekte tutulur.
- Çözülemeyen veya boş metin yok sayılır; uygulama normal açılır.
- Adresi başka biri de hazırlayabilir. Bu yüzden metin güvenilmez sayılır: HTML olarak gösterilmez, kendiliğinden gönderilmez.
