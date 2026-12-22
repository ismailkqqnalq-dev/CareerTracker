const JOB_TEXT_HASH = /^#ilan-metni=(.*)$/s;

// Eklenti ilan metnini adresin # kısmında taşır (sunucuya gitmez). Çözülemeyen veya boş metin yok sayılır.
export function readJobTextFromUrl() {
  const match = JOB_TEXT_HASH.exec(window.location.hash);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return null;
  }
}

// Okunduktan sonra metin adres çubuğundan ve tarayıcı geçmişinden silinir.
export function clearJobTextFromUrl() {
  if (JOB_TEXT_HASH.test(window.location.hash)) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
}
