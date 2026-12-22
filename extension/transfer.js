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

  buildUrl(appUrl, text) {
    return `${appUrl}/#ilan-metni=${encodeURIComponent(text.trim().toWellFormed())}`;
  },
};
