const JOB_TEXT_HASH = /^#ilan-metni=(.*)$/s;
const LINK_SEPARATOR = "&ilan-adresi=";
const MAX_LINK_LENGTH = 2000;

// Eklenti ilan metnini adresin # kısmında taşır (sunucuya gitmez). Çözülemeyen veya boş metin yok sayılır.
export function readJobTextFromUrl() {
  const match = JOB_TEXT_HASH.exec(window.location.hash);
  if (!match) return null;
  try {
    // Metin kodlandığı için "&ilan-adresi=" yalnızca gerçek ayraç olabilir.
    const encodedText = match[1].split(LINK_SEPARATOR)[0];
    return decodeURIComponent(encodedText).trim() || null;
  } catch {
    return null;
  }
}

// Eklentinin taşıdığı ilan adresi; yalnızca http/https. Yoksa veya geçersizse "".
// clearJobTextFromUrl çağrılmadan önce okunmalı.
export function readJobLinkFromUrl() {
  const match = JOB_TEXT_HASH.exec(window.location.hash);
  if (!match) return "";
  const at = match[1].indexOf(LINK_SEPARATOR);
  if (at === -1) return "";
  try {
    const url = new URL(decodeURIComponent(match[1].slice(at + LINK_SEPARATOR.length)));
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    url.username = "";
    url.password = "";
    url.hash = "";
    return url.href.length > MAX_LINK_LENGTH ? "" : url.href;
  } catch {
    return "";
  }
}

// Okunduktan sonra metin adres çubuğundan ve tarayıcı geçmişinden silinir.
export function clearJobTextFromUrl() {
  if (JOB_TEXT_HASH.test(window.location.hash)) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
}
