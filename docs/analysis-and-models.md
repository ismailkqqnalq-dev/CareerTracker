[← README](../README.md)

# İlan analizi, eşleştirme ve modeller

## İlan metninden başvuruya

İlan görseli için PNG/JPEG dosyası seçip **Görselden metin çıkar**'a bas. Çıkan
metni gözden geçir; **Analiz alanına aktar** metni ilan analiz kutusuna kopyalar,
ardından analizi ayrıca başlatırsın. Analizden sonra **Bu ilanı başvuru olarak
kaydet** şirket, pozisyon, konum ve ilan bağlantısını analizden dolduran bir form
açar; ilandaki ücret serbest metin olduğu için notlara yazılır, bulunan beceriler
işaretli gelir. Kayıttan sonra yalnızca formda onayladığın alanlar ve beceriler
saklanır; ilan metninin kendisi saklanmaz. Görsel ve OCR sonucu veritabanına veya
tarayıcı depolamasına yazılmaz; OCR isteği kimlik doğrulamalı API'ye gönderilir.
OCR motoru isteğe bağlıdır; kurulumu ve yerel kullanım adımları için
[`ocr-baseline.md`](ocr-baseline.md) belgesine bak.

### İlan metninin okunması

- "Tercihen: X", "Artılar: X" ve "Aranan: X" gibi satır içi başlıklar yalnızca kendi
  satırlarını etkiler; sonraki satırlar önceki bölümde kalır.
- "Java gerekmiyor", "Java bilmiyorum" ve "Java deneyimim yok" gibi ifadelerde beceri
  sayılmaz. "Zorunlu değil", "şart değil" ve "not required" beceriyi tercih edilen yapar.
- Olumsuzluk, beceriden sonra ve aynı cümlecikte aranır. "Java, PHP gerekmiyor" yalnızca
  PHP'yi dışarıda bırakır; "Python veya Java" ikisini de ayrı ayrı istenen sayar.

### CV karşılaştırma

CV metni ilanla aynı `POST /job-analysis` ucuna gönderilir ve sunucuda saklanmaz. İlandaki
her beceri "CV'nde var", "Profilinde var, CV'nde yok" veya "CV'nde de profilinde de yok" gruplarından
birine düşer. "Bu tarayıcıda hatırla" işaretliyse metin yalnızca o tarayıcıda durur ve
çıkışta silinir. Ayrıntı: [spec 002](../specs/002-cv-analizi/spec.md).

### Başvuru sıralama

Seçilen başvurular maaş, beceri uyumu, konum ve öğrenme fırsatı ölçütleriyle, kullanıcının
verdiği önem (0–5) kullanılarak ağırlıklı ortalamayla puanlanır. Hesap ekranda gösterilir.
Bilgisi eksik başvuru sıra numarası almaz. Önemler ve kişisel puanlar tarayıcıda saklanır.
Para birimi alanı olmadığı için maaşlar aynı birimde girilmelidir. Ayrıntı:
[spec 003](../specs/003-basvuru-siralama/spec.md).

## Katalog ve kişisel eşleştirme

- Ortak katalog seed ile yönetilir ve uygulamanın kullanıcıya açık API'sinde salt
  okunurdur. `POST /skills` ortak katalogu değiştirmez; giriş yapan kişiye özel bir
  skill oluşturur.
- `POST /skills/{skill_id}/aliases`, ayrı `PersonalSkillAlias` kaydı ekleyerek
  yalnızca o kullanıcının çözümlemesini etkiler; ortak `SkillAliases` kayıtlarını
  değiştirmez.
- Tanınmayan beceri `POST /skills/suggestions` ile kullanıcıya özel öneri olur.
  `PATCH /skills/suggestions/{suggestion_id}` ile verilen karar
  `SkillSuggestion.resolved_skill_id` üzerinde kişisel olarak saklanır; genel
  kataloğa alias eklenmez.
- Giriş yapan kullanıcı ortak katalogu ve kendi skill/alias kayıtlarını görür.
  Tokensız `GET /skills` ve `GET /skills/resolve` yalnızca ortak kayıtları gösterir.
  Başka kullanıcının özel kayıtları çözümleme ve aday listelerinde görünmez.
- Seed kataloğu yazılım, veri bilimi/ML, web, veritabanı, bulut ve DevOps
  alanlarından seçilmiş teknik beceriler içerir. `Skill.category` serbest metin
  alanıdır; sabit enum veya yeni migration gerektirmez. Seed'in çalışması ortak
  kataloğa beceri ve global alias ekler; komut tekrar çalıştırılabilir ve kişisel
  skill/alias kayıtlarını değiştirmez.

## Aday sıralaması ve eşleştirme

Aday sıralamasında varsayılan `lexical` stratejisi `difflib.SequenceMatcher` metin
benzerliği ve token örtüşmesi kullanan bir heuristiktir. `semantic` stratejisi,
isteğe bağlı yerel FastEmbed/ONNX çok dilli embedding modelini kullanır. İki skor
da benzerliktir; doğruluk olasılığı veya becerilerin aynı olduğuna dair güven ölçüsü
değildir. Model CareerTracker verisiyle eğitilmemiştir. `C#` ve `C++` gibi sembollü
adlar için yazım eşlemeleri yalnızca varsayılan lexical stratejide kullanılır.
Semantik model kurulumu ve küçük sentetik değerlendirme için
[semantik aday sıralama notlarına](semantic-candidates.md) bak.
`skill-match` endpoint'i de ML kullanmaz: fırsat becerilerini kullanıcının profil
beceri ID'leriyle karşılaştırır ve eşleşen/eksik becerileri döndürür.

## Asistan ve niyet modeli

Asistan iki parçadan oluşur. Sorunun ne tür bir soru olduğunu **eğitilmiş bir niyet
modeli** bulur; cevabı ise kurallar kullanıcının kendi kayıtlarından üretir. Hiçbir
cevap uydurulmaz ve hiçbir dış servis (dil modeli API'si vb.) kullanılmaz.

- **Model:** Bağımlılıksız, saf Python Multinomial Naive Bayes
  ([`app/assistant/intent_model.py`](../app/assistant/intent_model.py)). Metin Türkçe
  harfler ASCII'ye katlanarak sadeleştirilir; özellikler kelimeler ve kelime sınırlı
  2-4 harflik parçalardır, böylece "Trendyol'dan" gibi ekli biçimler de tanınır.
  Model uygulama ilk soruyu aldığında eğitim setinden milisaniyeler içinde eğitilir;
  diske ikili model dosyası yazılmaz.
- **Veri:** Elle yazılmış sentetik Türkçe sorular. Eğitim seti 7 niyette 245 cümle
  (`intents_train.json`), ayrı yazılmış test seti 70 cümledir (`intents_test.json`);
  iki setin ortak cümlesi olmadığı testle korunur.
- **Seçim:** Aynı veriyle scikit-learn'ün MultinomialNB ve TF-IDF + LogisticRegression
  modelleri de denendi; üçü test setinde aynı doğruluğu verdi. Bağımlılık ve Docker
  imajı yükü getirmediği için kendi uygulamamız seçildi.
- **Güven eşiği:** 0.98'in altındaki tahminler "anlaşılamadı" sayılır. Eşik yalnızca
  eğitim setinde leave-one-out ile seçildi; test seti seçime karışmadı.
- **Ölçüm:** `python -m scripts.evaluate_assistant_intents` doğruluğu, niyet bazında
  precision/recall değerlerini, karışıklık matrisini ve hataları raporlar. Mevcut
  sonuç: test setinde %88,6 doğruluk, 70 soruda 6 yanlış cevap. Hataların çoğu konu
  dışı sorular ("euro ne kadar") ve çok kısa selamlaşmalardır ("slm").
- **Sınırlar:** Veri seti küçük ve sentetiktir; gerçek kullanıcı soruları daha
  çeşitli olacaktır. Asistan bir sohbet botu değildir; desteklenen soru türleri
  dışında örnek sorular önerir. Şirket eşleşmesi, şirket adının ilk ayırt edici
  kelimesinin mesajdaki bir kelimenin başında geçmesine dayanır.

## E-postadan güncelleme ve e-posta sınıflandırıcısı

Başvuru detay ekranına şirketten gelen e-posta yapıştırılır; uygulama e-postanın
türünü bulur ve başvuru için değişiklik **önerir**. Kullanıcı onaylamadan hiçbir
şey değişmez, e-posta metni saklanmaz.

- **Türler ve öneriler:** başvuru alındı (son temas), mülakat daveti (bir sonraki
  görüşme aşaması: Başvuruldu → Ön görüşme → Teknik mülakat → Son mülakat), test/ödev
  daveti (3 gün sonra son tarihli görev), teklif ("Teklif"), olumsuz dönüş
  ("Reddedildi") ve diğer (öneri yok).
- **Model:** Asistanla aynı Naive Bayes uygulaması
  ([`app/email_insights/classifier.py`](../app/email_insights/classifier.py)). Modelden
  önce e-posta temizlenir: başa yapıştırılmış başlıklar, alıntılanmış eski mesajlar
  ve imzalar atılır.
- **Veri:** Elle yazılmış sentetik Türkçe ve İngilizce işe alım e-postaları; eğitim
  180, ayrı yazılmış test 60 e-posta. İki setin ortak e-postası olmadığı testle korunur.
- **Ölçüm:** `python -m scripts.evaluate_email_classifier`. Test setinde %95 doğruluk,
  60 e-postada 2 yanlış öneri. Aynı veriyle scikit-learn MultinomialNB ve TF-IDF +
  LogisticRegression %96,7 verdi (bir e-posta fark); bağımlılık eklememek için kendi
  uygulamamız korundu. Güven eşiği (0.99) yalnızca eğitim setinde leave-one-out ile
  seçildi.
- **Eşleştirme:** `POST /email-insights/analyze` başvuru belirtilmeden çağrılırsa
  e-posta, gönderen alan adı (işe alım platformları ve kişisel e-posta servisleri hariç)
  veya metinde geçen şirket adıyla kullanıcının kendi başvurularına eşleştirilir; birden
  fazla eşleşmede tahmin yapılmaz, adaylar döner.
- **Sınırlar:** Sentetik e-postalar gerçeklerden daha düzenli ve kalıplıdır; ölçülen
  doğruluk gerçek gelen kutularındaki başarıyı kanıtlamaz.

## E-posta yönlendirme (otomatik öneriler)

Kullanıcı "Hesap ayarları"nda kendisine özel, tahmin edilemeyen bir adres oluşturur
(`<20 hex karakter>@INBOUND_EMAIL_DOMAIN`) ve şirketlerden gelen e-postaları oraya
yönlendirir (ör. Gmail filtresiyle). Gelen e-posta servisi (Mailgun, Postmark vb.)
her e-postayı `POST /inbound/email` ile iletir.

- **İşleme:** E-posta sınıflandırılır ve kullanıcının başvurularıyla eşleştirilir.
  Yalnızca tek bir başvuruyla eşleşen ve değişiklik doğuran e-postalar **bekleyen öneri**
  olarak kaydedilir; genel bakışta "E-postadan gelen öneriler" kartında tek tıkla
  uygulanır veya reddedilir. Aynı bekleyen öneri ikinci kez oluşturulmaz.
- **Saklanan:** gönderen, konu, tür, güven ve önerilen değişiklik. E-postanın metni
  saklanmaz; eşleşmeyen e-postalardan hiçbir iz kalmaz.
- **Gmail doğrulaması:** Gmail yönlendirme adresine gönderdiği onay kodunu tanıyıp
  kullanıcının ayarlar ekranında gösterir.
- **Güvenlik:** `POST /inbound/email` kullanıcı oturumu değil, `X-Inbound-Secret`
  başlığıyla paylaşılan gizli anahtar ister (sabit süreli karşılaştırma).
  `INBOUND_EMAIL_SECRET` tanımlı değilse uç nokta `503 inbound_disabled` döner.
  Bilinmeyen veya yenilenmiş bir adrese gelen e-posta da aynı `202` yanıtını alır;
  hangi adreslerin var olduğu dışarıdan anlaşılamaz. Adres yenilenince eskisine gelenler
  işlenmez.
- **Asistan bağlantısı:** "X başvurum ne alemde?" cevabı, o başvuru için gelen son
  e-postanın türünü de gösterir (ör. "Son e-posta (22.11.2026): olumsuz dönüş").
- **Yayına alırken:** Alan adının MX kayıtlarını gelen e-posta servisine yönlendirin,
  servisin "inbound route/webhook" ayarında hedefi `https://<site>/api/inbound/email`
  yapın ve `X-Inbound-Secret` başlığını ekleyin. Servisin kendi gövde biçimini
  `{recipient, sender, subject, text}` alanlarına çeviren küçük bir uyarlama gerekebilir.

## Ölçüm ve bilinen sınırlar

```powershell
python -m scripts.evaluate_job_text_analysis
python -m scripts.evaluate_public_job_postings
python -m scripts.evaluate_assistant_intents
python -m scripts.evaluate_email_classifier
```

`evaluate_job_text_analysis` precision/recall/F1, tanınmayan sentetik terimleri ve OCR benzeri yazım
bozulmalarındaki sonuçları JSON olarak terminale yazar; veritabanına veya dosyaya
çıktı kaydetmez.

- `PATCH /skills/suggestions/{suggestion_id}` kabul edilmiş öneriyi yeniden
  eşleştirebilir.
- Kabul edilmiş önerinin hedef skill'i silinirse foreign key `resolved_skill_id`'yi
  boş bırakır; önerinin durumu `accepted` kalır. Bu davranış testle belgelenmiştir.
- Aday sıralamasının varsayılanı yazım/metin benzerliği heuristiğidir. İsteğe bağlı
  semantik model küçük sentetik kümede denenmiştir; gerçek kullanıcı/ilan verisinde
  başarı ölçümü değildir. Her iki stratejinin skoru doğruluk olasılığı değildir.
- Fırsat silinince ona bağlı kişiler, görevler, aktiviteler ve fırsat-skill
  bağlantıları veritabanı `CASCADE` kurallarıyla silinir. Kişi silinince aktivite
  kaydı korunur ve `contact_id` boşaltılır (`SET NULL`).
- İlan analizi yalnızca ortak katalogu, kullanıcının kendi skill'lerini ve kişisel eşleştirmelerini görür. Katalog dışında kalan terimleri otomatik olarak öneri veya alias yapmaz.
- İlan analizi ML değildir: becerileri ad/alias sözlüğü ve sözcük sınırlarıyla arar; yalnızca katalogda karşılığı olan becerileri algılayabilir. Uygulama bu sınırlamayı analiz sonucunda kullanıcıya gösterir. Şirket, konum ve ücret gibi bilgileri yalnızca açık etiketlerden alır. Rolü açık etiketten alır; etiket yoksa ilk beş satırdaki kısa, iş unvanı biçimine benzeyen satırı daha düşük güvenli başlık adayı olarak gösterebilir. Gereksinim türünü tanınan bölüm başlıklarından, satır içi başlıklardan ve "zorunlu değil" gibi ifadelerden belirler.
- Profil karşılaştırması, bölüm başına katalogda eşleşen benzersiz becerilerden kaçının mevcut kullanıcının profilinde kayıtlı olduğunu gösterir. Profilde kayıtlı olmamak kişinin beceriyi bilmediğini kanıtlamaz. Profil seviyesi ve deneyim yılı gösterilir, ilandaki serbest deneyim ifadesiyle otomatik kıyaslanmaz.
- Ortak katalog küratörlü ve sınırlıdır; beceri dışarıda kalabilir. Yeni global alias eklemeden önce hem `normalize_text` hem ilan analizindeki Türkçe/OCR katlama sonrası çakışmalar denetlenmelidir. `Spark`, `Iceberg`, `Airflow`, `Redshift` ve `Modal` katalogda bağlam kontrollü alias'lardır; örneğin lakehouse/veri işleme, orkestrasyon, veri ambarı veya ML/model çalıştırma bağlamı olmadan eşleşmez. `BERT`, `BART`, `JAX`, `embeddings`, `Braintrust`, `reranking` ve `spelling correction` gibi adlar da yakındaki NLP/ML, değerlendirme veya arama bağlamını gerektirir. `Argo` tek başına katalog alias'ı değildir. `Spring`, `Word` ve `Dash` gibi genel sözcükler de tek başına alias yapılmaz. `Excel` katalogda alias değildir ama ilan analizi onu Microsoft Excel olarak tanır; "you will excel" gibi İngilizce fiil kullanımı sayılmaz. Kısa `C`, `R`, `Go` adları yalnızca programlama bağlamı filtresini geçen satırlarda eşleşir.
- İlan analizi eşleştirme sırasında Unicode NFC/NFD eşdeğerlerini kanonikleştirir ve `matched_text` alanında kaynak metindeki özgün yazımı korur. OCR harf hatalarını ve Türkçe ekleri anlamsal olarak düzeltmez; bu nedenle gerçek ilanlarda beceri kaçırabilir veya metne göre istenmeyen eşleşmeler olabilir.
- `scripts.evaluate_job_text_analysis` sentetik ilan/OCR varyantlarını, `scripts.evaluate_public_job_postings` yedi kısa ve elle etiketlenmiş gerçek ilan kırpıntısını ölçer. Gerçek ilan kümesi veri mühendisliği, yazılım, makine öğrenmesi ve DevOps rollerinden seçilmiştir; küçük ve temsil gücü olmayan bir regresyon kümesidir. Katalogda bilerek yer almayan belirsiz yalın adlar (ör. Rust ve Scala) kapsama notu olarak raporlanır, precision/recall/F1 hesabına girmez. Hiçbir sonuç gerçek ilanlardaki genel başarıyı kanıtlamaz.
