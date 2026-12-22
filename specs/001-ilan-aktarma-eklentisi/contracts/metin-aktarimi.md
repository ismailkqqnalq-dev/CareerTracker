# Sözleşme: Eklenti → CareerTracker metin aktarımı

## Biçim

```text
<CareerTracker adresi>/#ilan-metni=<encodeURIComponent(metin)>
```

## Eklentinin yükümlülükleri

- Metnin başındaki ve sonundaki boşluklar atılır; boş metin gönderilmez.
- `JSON.stringify({ text: metin })` UTF-8 olarak 100.000 baytı aşarsa gönderilmez.
- Metin hiçbir zaman kesilmez ve eklentide saklanmaz.

## CareerTracker'ın yükümlülükleri

- `#ilan-metni=` ile açılırsa metin çözülür, adresten hemen silinir ve analiz kutusuna **düz yazı** olarak konur.
- İlan analizi ekranı açılır; analiz kendiliğinden başlamaz.
- Oturum kapalıysa metin, giriş tamamlanana kadar bellekte tutulur.
- Çözülemeyen veya boş metin yok sayılır; uygulama normal açılır.
- Adresi başka biri de hazırlayabilir. Bu yüzden metin güvenilmez sayılır: HTML olarak gösterilmez, kendiliğinden gönderilmez.
