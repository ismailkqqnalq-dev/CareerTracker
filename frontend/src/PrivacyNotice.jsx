const PRIVACY_HASH = "#aydinlatma-metni";

export function isPrivacyNoticeUrl() {
  return window.location.hash === PRIVACY_HASH;
}

// Yeni sekmede açılır; yarım kalan form ve oturum etkilenmez.
export function PrivacyLink() {
  return <a className="privacy-link" href={`/${PRIVACY_HASH}`} target="_blank" rel="noopener noreferrer">KVKK Aydınlatma Metni</a>;
}

// Derleme sırasında verilir (docs/production-preparation.md); kişisel bilgi kodda tutulmaz.
const MISSING = "Henüz belirtilmedi";
const CONTROLLER = import.meta.env.VITE_PRIVACY_CONTROLLER || MISSING;
const CONTACT = import.meta.env.VITE_PRIVACY_CONTACT || MISSING;
const HOSTING = import.meta.env.VITE_PRIVACY_HOSTING || MISSING;

function PrivacyNotice() {
  return (
    <main className="privacy-page">
      <a className="privacy-link" href="/">CareerTracker’a dön</a>
      <h1>KVKK Aydınlatma Metni</h1>
      <p>Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesi uyarınca kişisel verilerinin nasıl işlendiğini açıklar.</p>

      <h2>Veri sorumlusu</h2>
      <p>Veri sorumlusu: <strong>{CONTROLLER}</strong><br />Başvuru adresi: <strong>{CONTACT}</strong></p>

      <h2>İşlenen veriler ve amaçları</h2>
      <ul>
        <li><strong>Hesap:</strong> e-posta adresin ve şifrenin geri döndürülemeyen özeti; hesabını oluşturmak ve oturumunu yönetmek için.</li>
        <li><strong>Kariyer kayıtların:</strong> başvurular, notlar, görevler, aktiviteler, beceriler ve eklediğin kişilerin ad, görev, e-posta ve LinkedIn bilgileri; takip hizmetini sunmak için.</li>
        <li><strong>E-posta yönlendirme (kullanırsan):</strong> gönderen, konu, tarih, e-postanın türü, önerilen güncelleme ve yönlendirme doğrulama kodu. E-postanın metni analiz edilir, saklanmaz.</li>
        <li><strong>İlan metni ve görseli (kullanırsan):</strong> analiz için işlenir. Sonucu başvuru olarak kaydetmediğin sürece hesabına eklenmez.</li>
        <li><strong>Güvenlik:</strong> IP adresin, kötüye kullanımı sınırlamak için sunucu belleğinde geçici olarak; oturum ve şifre sıfırlama kayıtları veritabanında tutulur.</li>
      </ul>

      <h2>Hukuki sebep ve toplama yöntemi</h2>
      <p>Veriler, formları doldurman ve hizmeti kullanman sırasında elektronik yolla toplanır. Hesap ve kariyer kayıtların sözleşmenin kurulması ve ifası (KVKK m.5/2-c), güvenlik verileri ise hizmetin güvenliğini sağlamaya yönelik meşru menfaat (m.5/2-f) sebebiyle işlenir.</p>
      <p>Not alanlarına sağlık, inanç gibi özel nitelikli veriler yazmamanı öneririz. Başka bir kişinin bilgilerini eklerken yalnızca takibin için gerekli olanları gir.</p>

      <h2>Aktarım</h2>
      <p>Verilerin satılmaz ve reklam için paylaşılmaz. Barındırma: <strong>{HOSTING}</strong>. Şifre sıfırlama e-postası istersen adresin, e-postayı ileten servise aktarılır. Sayfadaki yazı tipleri Google Fonts’tan yüklendiği için tarayıcın IP adresini Google’a iletir; bu sunucular yurt dışında olabilir.</p>

      <h2>Saklama süresi</h2>
      <p>Kayıtların hesabın açık olduğu sürece saklanır. Hesabını sildiğinde hesabın ve bağlı kayıtların canlı veritabanından silinir. Şifreli yedeklerde yaklaşık 15 gün daha kalabilir.</p>

      <h2>Çerez ve tarayıcı depolaması</h2>
      <p>Yalnızca oturumun çalışması için gerekli çerez ve tarayıcı depolaması kullanılır. Reklam veya izleme çerezi yoktur.</p>

      <h2>Hakların</h2>
      <p>KVKK’nın 11. maddesine göre verilerinin işlenip işlenmediğini öğrenme, bilgi isteme, amacına uygun kullanılıp kullanılmadığını ve aktarıldığı kişileri bilme, düzeltilmesini, silinmesini ve bu işlemlerin aktarıldığı kişilere bildirilmesini isteme, yalnızca otomatik analizle aleyhine çıkan sonuca itiraz etme ve zararının giderilmesini talep etme hakların vardır.</p>
      <p>Verilerini Hesap sayfasından indirebilir, hesabını aynı sayfadan silebilirsin. Diğer talepler için yukarıdaki başvuru adresini kullan; talepler en geç 30 gün içinde yanıtlanır.</p>
    </main>
  );
}

export default PrivacyNotice;
