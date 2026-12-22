// Eklenti ile CareerTracker'ın ortak sözleşmesi: specs/001-ilan-aktarma-eklentisi/contracts/metin-aktarimi.md
// Sayfaya klasik betik olarak yüklendiği ve tekrar yüklenebildiği için export yerine globalThis kullanılır.
globalThis.CareerTrackerTransfer = {
  // Sunucu metni değil, isteğin tamamını bayt olarak ölçer (app/routes/job_analysis_routes.py).
  MAX_REQUEST_BYTES: 100_000,

  // "empty" | "too_large" | null (sorun yok)
  findProblem(text) {
    const trimmed = text.trim();
    if (!trimmed) return "empty";
    const bytes = new TextEncoder().encode(JSON.stringify({ text: trimmed })).length;
    return bytes > this.MAX_REQUEST_BYTES ? "too_large" : null;
  },

  MAX_PAGE_URL_LENGTH: 2000,

  // Sayfa adresi: yalnızca http/https; # kısmı ve kullanıcı bilgisi atılır. Uygun değilse "".
  cleanPageUrl(pageUrl) {
    if (typeof pageUrl !== "string") return "";
    let url;
    try {
      url = new URL(pageUrl);
    } catch {
      return "";
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    url.username = "";
    url.password = "";
    url.hash = "";
    const clean = url.href;
    return clean.length > this.MAX_PAGE_URL_LENGTH ? "" : clean;
  },

  buildUrl(appUrl, text, pageUrl) {
    const base = `${appUrl}/#ilan-metni=${encodeURIComponent(text.trim().toWellFormed())}`;
    const link = this.cleanPageUrl(pageUrl);
    return link ? `${base}&ilan-adresi=${encodeURIComponent(link)}` : base;
  },
};
