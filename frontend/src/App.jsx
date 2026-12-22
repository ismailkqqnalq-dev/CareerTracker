import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SESSION_HEADERS, createApiClient } from "./api.js";
import ProfileMatchPanel from "./ProfileMatchPanel.jsx";
import ApplicationAnalyticsPanel from "./ApplicationAnalyticsPanel.jsx";
import JobAnalysisResults, { SKILL_CATEGORIES } from "./JobAnalysisResults.jsx";
import SaveAnalysisAsOpportunity from "./SaveAnalysisAsOpportunity.jsx";
import CrmWorkspace, { VIEW_DESCRIPTIONS, VIEW_TITLES } from "./CrmWorkspace.jsx";
import AccountPanel from "./AccountPanel.jsx";
import AssistantPanel from "./AssistantPanel.jsx";
import CvComparison from "./CvComparison.jsx";
import { clearSavedCv } from "./cvComparison.js";
import EmailForwardingPanel from "./EmailForwardingPanel.jsx";
import NewPersonalSkill from "./NewPersonalSkill.jsx";
import RankingPanel from "./RankingPanel.jsx";
import { clearJobTextFromUrl, readJobLinkFromUrl, readJobTextFromUrl } from "./jobTextImport.js";
import { ForgotPasswordForm, ResetPasswordForm, clearResetTokenFromUrl, readResetTokenFromUrl } from "./PasswordReset.jsx";
import { PrivacyLink } from "./PrivacyNotice.jsx";

const authApi = createApiClient();
const TOKEN_KEY = "careertracker_token";
// Gizli değil: yalnızca "bu tarayıcıda daha önce oturum açıldı" işareti. Sessiz yenileme
// yalnızca bu işaret varsa denenir; asıl yenileme token'ı JavaScript'in okuyamadığı çerezde.
const SESSION_HINT_KEY = "careertracker_session";
const MAX_OCR_IMAGE_BYTES = 10 * 1024 * 1024;

function hasSessionHint() {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function setSessionHint(active) {
  try {
    if (active) localStorage.setItem(SESSION_HINT_KEY, "1");
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Depolama kapalıysa sessiz geri yükleme olmaz; oturum yine de çalışır.
  }
}
const OCR_IMAGE_TYPES = new Set(["image/png", "image/jpeg"]);
// Bunun altındaki benzerlikler çoğunlukla rastlantısal (ör. Figma ile FPGA %67).
const MIN_CANDIDATE_SCORE = 0.7;

// [görünüm, başlık, simge, mobil alt çubukta mı]
const NAV_GROUPS = [
  { label: "ÇALIŞMA ALANI", items: [
    ["overview", "Genel bakış", "⌂", true],
    ["opportunities", "Başvurular", "▣", true],
    ["contacts", "Kişiler", "♧", false],
    ["tasks", "Görevler", "✓", true],
    ["activities", "Aktiviteler", "◷", false],
    ["assistant", "Asistan", "❝", true],
  ] },
  { label: "BECERİ VE ANALİZ", items: [
    ["suggestions", "İlan analizi", "✧", false],
    ["profile", "Profil ve eşleşme", "◎", false],
    ["analytics", "Başvuru istatistikleri", "▤", false],
    ["ranking", "Başvuru sıralama", "⇅", false],
  ] },
  { label: "HESAP", items: [["account", "Hesap ayarları", "⚙", false]] },
];

function errorMessage(error, context = "İstek") {
  if (context === "Kayıt" && error.errorCode === "registration_disabled") {
    return "Kayıtlar şu anda kapalı.";
  }
  if (error.errorCode === "skill_already_recognized") {
    return "Bu beceri zaten katalogda tanınıyor. Mevcut beceriyi kullanabilirsin.";
  }
  if (error.errorCode === "job_text_too_large") {
    return "İlan metni 100 KB sınırını aşıyor. Daha kısa bir metin deneyin.";
  }
  if (error.errorCode === "invalid_job_text") {
    return "İlan metni okunamadı. Metni kontrol edip tekrar deneyin.";
  }
  if (error.errorCode === "image_too_large") {
    return "Görsel 10 MiB sınırını aşıyor.";
  }
  if (error.errorCode === "unsupported_image_type") {
    return "Yalnızca PNG veya JPEG görselleri yükleyebilirsin.";
  }
  if (error.errorCode === "invalid_image" || error.errorCode === "empty_image") {
    return "Görsel okunamadı. Geçerli ve boş olmayan bir PNG veya JPEG seç.";
  }
  if (error.errorCode === "ocr_engine_unavailable" || error.errorCode === "ocr_engine_initialization_failed") {
    return "OCR motoru şu anda kullanılamıyor. Lütfen daha sonra tekrar dene.";
  }
  if (error.errorCode === "ocr_busy" || error.errorCode === "rate_limited") {
    return "OCR isteği şu anda işlenemiyor. Biraz bekleyip tekrar dene.";
  }
  if (error.status === 401 && context === "Giriş") {
    return "E-posta veya şifre geçersiz.";
  }
  if (error.status === 409 && context === "Kayıt") {
    return "Bu e-posta ile bir hesap zaten bulunuyor.";
  }
  if (error.status === 422 && context === "Kayıt") {
    return "E-posta adresini kontrol et; şifre 8 ile 128 karakter arasında olmalı.";
  }
  if (error.status === 429) return error.message;
  return `${context} tamamlanamadı. Lütfen tekrar dene.`;
}

function AuthScreen({ onAuthenticated, resetToken = null, onResetHandled, initialNotice = "" }) {
  const [mode, setMode] = useState(resetToken ? "reset" : "login");
  const [notice, setNotice] = useState(initialNotice);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        await authApi.request("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
      }
      const form = new URLSearchParams({ username: email, password, remember_me: String(rememberMe) });
      const result = await authApi.request("/auth/token", {
        method: "POST",
        body: form,
      });
      setSessionHint(true);
      onAuthenticated(result.access_token);
    } catch (submitError) {
      setError(errorMessage(submitError, mode === "login" ? "Giriş" : "Kayıt"));
    } finally {
      setBusy(false);
    }
  }

  function showLogin(message = "") {
    setMode("login");
    setError("");
    setNotice(message);
  }

  if (mode === "forgot" || mode === "reset") {
    return (
      <main className="auth-layout">
        <section className="auth-card">
          <Brand />
          {mode === "forgot" ? (
            <ForgotPasswordForm initialEmail={email} onBack={() => showLogin()} />
          ) : (
            <ResetPasswordForm
              token={resetToken}
              onDone={() => { onResetHandled?.(); showLogin("Şifren güncellendi. Yeni şifrenle giriş yapabilirsin."); }}
              onRequestNewLink={() => { onResetHandled?.(); setMode("forgot"); }}
            />
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="auth-layout auth-split">
      <AuthShowcase />
      <section className="auth-card">
        <Brand />
        <p className="eyebrow">KARİYER TAKİBİ</p>
        <h1>{mode === "login" ? "Hesabına giriş yap" : "Hesabını oluştur"}</h1>
        <p className="muted">İş, staj ve freelance başvurularını, görüşmelerini ve takip adımlarını tek yerde düzenli tut.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="email">E-posta</label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="password">Şifre</label>
          <input id="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} maxLength={128} required aria-describedby={mode === "register" ? "password-hint" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
          {mode === "register" && <small id="password-hint" className="muted">En az 8 karakter.</small>}
          {mode === "login" && (
            <button type="button" className="text-button forgot-link" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>
              Şifremi unuttum
            </button>
          )}
          <label className="remember-me" htmlFor="remember-me">
            <input id="remember-me" type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
            Beni hatırla (30 gün açık kalır; ortak bilgisayarda işaretleme)
          </label>
          {mode === "register" && <p className="muted auth-privacy">Kişisel verilerinin nasıl işlendiğini kayıttan önce <PrivacyLink /> sayfasında okuyabilirsin.</p>}
          {notice && <p className="notice" role="status">{notice}</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary full-width" disabled={busy}>
            {busy ? "İşleniyor…" : mode === "login" ? "Giriş yap" : "Kayıt ol"}
          </button>
        </form>
        <p className="auth-switch">
          {mode === "login" ? "Hesabın yok mu?" : "Zaten hesabın var mı?"}{" "}
          <button className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); setNotice(""); }}>
            {mode === "login" ? "Kayıt ol" : "Giriş yap"}
          </button>
        </p>
      </section>
    </main>
  );
}

// Giriş ekranının sol paneli: uygulamanın ne yaptığını küçük bir pano çizimiyle anlatır.
const SHOWCASE_COLUMNS = [
  ["Başvuruldu", "tone-applied", ["Marmara Dijital", "Trakya Fintek"]],
  ["Mülakat", "tone-interview", ["Anadolu Yazılım"]],
  ["Teklif", "tone-offer", ["Boğaziçi Analitik"]],
];

function AuthShowcase() {
  return (
    <aside className="auth-showcase">
      <div className="auth-showcase-copy">
        <h2>Tüm başvuruların tek panoda.</h2>
        <ul>
          <li>Başvurularını aşama aşama sürükleyerek takip et.</li>
          <li>Geciken görevleri ve takip zamanı gelen şirketleri kaçırma.</li>
          <li>İlan metnini yapıştır, becerilerinle karşılaştır.</li>
        </ul>
      </div>
      <div className="auth-showcase-board" aria-hidden="true">
        {SHOWCASE_COLUMNS.map(([title, tone, cards]) => (
          <div key={title} className={`auth-showcase-column ${tone}`}>
            <span className="auth-showcase-title"><span className="kanban-dot" />{title}</span>
            {cards.map((card) => <span key={card} className="auth-showcase-card"><b>{card.slice(0, 1)}</b>{card}</span>)}
          </div>
        ))}
      </div>
    </aside>
  );
}

function Brand() {
  return <div className="brand"><span className="brand-mark">C</span><span>Career<span className="brand-accent">Tracker</span></span></div>;
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY));
  // Sekme yeniden açıldıysa erişim token'ı yoktur ama yenileme çerezi olabilir.
  const [restoring, setRestoring] = useState(() => !sessionStorage.getItem(TOKEN_KEY) && hasSessionHint());
  const sessionLoaded = useRef(false);
  const [user, setUser] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [skills, setSkills] = useState([]);
  const [candidates, setCandidates] = useState({});
  const [selected, setSelected] = useState({});
  const [search, setSearch] = useState({});
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);
  const [importedText] = useState(readJobTextFromUrl);
  const [importedLink] = useState(readJobLinkFromUrl);
  const [jobText, setJobText] = useState(importedText ?? "");
  const [jobAnalysis, setJobAnalysis] = useState(null);
  const [cvDraft, setCvDraft] = useState("");
  const [analyzingJob, setAnalyzingJob] = useState(false);
  const analysisRef = useRef(null);
  const noticeRef = useRef(null);
  const suggestionsRef = useRef(null);
  const [jobImage, setJobImage] = useState(null);
  const [ocrResult, setOcrResult] = useState(null);
  const [extractingText, setExtractingText] = useState(false);
  const [activeView, setActiveView] = useState(importedText ? "suggestions" : "overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetToken, setResetToken] = useState(readResetTokenFromUrl);

  useEffect(() => {
    clearResetTokenFromUrl();
    // Eklentiden gelen metin bellekte; adres, StrictMode çift çalışmasına takılmamak için burada silinir.
    clearJobTextFromUrl();
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setSessionHint(false);
    sessionLoaded.current = false;
    setToken(null);
    setUser(null);
    setSuggestions([]);
    setJobAnalysis(null);
    setCvDraft("");
    setJobImage(null);
    setOcrResult(null);
  }, []);

  // Token, durumdan önce eş zamanlı olarak saklanır: bir efekte bırakılırsa çizim ile
  // efekt arasında yenilenen sayfa yeni token'ı kaybedebilir.
  const applyToken = useCallback((value) => {
    sessionStorage.setItem(TOKEN_KEY, value);
    setToken(value);
  }, []);

  const selectView = useCallback((view) => {
    setActiveView(view);
    setMenuOpen(false);
    // Uzun bir sayfanın altındayken bölüm değişirse yeni bölüm baştan görünsün.
    document.documentElement.scrollTop = 0;
  }, []);

  const api = useMemo(() => createApiClient({ onUnauthorized: logout, onTokenRefreshed: applyToken }), [logout, applyToken]);

  const signOut = useCallback(async () => {
    // Sunucudaki yenileme token'ı iptal edilir; ağ hatası çıkışı engellemez.
    await api.request("/auth/logout", { method: "POST", headers: SESSION_HEADERS }).catch(() => {});
    clearSavedCv();
    setJobText("");
    logout();
  }, [api, logout]);

  // Bir sekmede çıkış yapılınca açık kalan diğer sekmeler de oturumu kapatır.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === SESSION_HINT_KEY && event.newValue === null) logout();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [logout]);

  useEffect(() => {
    if (!restoring) return;
    let active = true;
    api.refreshSession().then((restoredToken) => {
      if (!active) return;
      if (!restoredToken) setSessionHint(false);
      setRestoring(false);
    });
    return () => { active = false; };
  }, [api, restoring]);

  const load = useCallback(async (authToken) => {
    setLoading(true);
    setError("");
    try {
      const [me, pending, catalog] = await Promise.all([
        api.request("/auth/me", { token: authToken }),
        api.requestAll("/skills/suggestions?status=pending", { token: authToken }),
        api.requestAll("/skills", { token: authToken }),
      ]);
      setUser(me);
      setSuggestions(pending);
      setSkills(catalog);
      const ranked = await Promise.all(pending.map(async (suggestion) => {
        const options = await api.request(`/skills/suggestions/${suggestion.id}/candidates?limit=5`, { token: authToken });
        return [suggestion.id, options.filter((option) => option.score >= MIN_CANDIDATE_SCORE)];
      }));
      setCandidates(Object.fromEntries(ranked));
      setSelected((current) => {
        const valid = new Set(pending.map((item) => item.id));
        return Object.fromEntries(Object.entries(current).filter(([id]) => valid.has(Number(id))));
      });
    } catch (loadError) {
      if (loadError.status !== 401) setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (!token) return;
    sessionStorage.setItem(TOKEN_KEY, token);
    // Token her 15 dakikada yenilenir; veriler yalnızca oturum başında yüklenir.
    if (sessionLoaded.current) return;
    sessionLoaded.current = true;
    load(token);
  }, [token, load]);

  const pendingCount = suggestions.length;
  const filteredSkills = useMemo(() => {
    return Object.fromEntries(suggestions.map((suggestion) => {
      const query = (search[suggestion.id] || "").trim().toLocaleLowerCase("tr");
      const skillId = selected[suggestion.id];
      const candidateIds = new Set((candidates[suggestion.id] || []).map((item) => item.id));
      const options = skills.filter((skill) => {
        if (query) return skill.name.toLocaleLowerCase("tr").includes(query);
        return candidateIds.has(skill.id);
      });
      return [suggestion.id, options];
    }));
  }, [candidates, search, selected, skills, suggestions]);

  async function mapSuggestion(suggestion) {
    const skillId = selected[suggestion.id];
    if (!skillId) return;
    setResolving(suggestion.id);
    setError("");
    setNotice("");
    try {
      const result = await api.request(`/skills/suggestions/${suggestion.id}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ skill_id: Number(skillId) }),
      });
      if (result.status !== "accepted") {
        setError("Eşleştirme beklenen durumu döndürmedi. Öneri durumunu yenile.");
        return;
      }
      setNotice(`“${suggestion.raw_name}” becerisi eşleştirildi.`);
      await load(token);
    } catch (resolveError) {
      if (resolveError.status !== 401) setError(errorMessage(resolveError));
    } finally {
      setResolving(null);
    }
  }

  async function rejectSuggestion(suggestion) {
    setResolving(suggestion.id);
    setError("");
    setNotice("");
    try {
      await api.request(`/skills/suggestions/${suggestion.id}/reject`, { method: "POST", token });
      setNotice(`“${suggestion.raw_name}” önerisi reddedildi.`);
      await load(token);
    } catch (rejectError) {
      if (rejectError.status === 409) {
        setError("Bu öneri artık beklemede değil. Liste yenilendi.");
        await load(token);
      } else if (rejectError.status !== 401) setError(errorMessage(rejectError));
    } finally {
      setResolving(null);
    }
  }

  async function suggestAnalysisTerm(term) {
    try {
      const result = await api.request("/skills/suggestions", {
        method: "POST",
        token,
        body: JSON.stringify({ skill: term }),
      });
      if (result.status === "pending") {
        await load(token);
        return { sent: true, message: "Bekleyen önerilere eklendi." };
      }
      if (result.status === "accepted") return { sent: true, message: "Bu öneri daha önce kabul edilmiş." };
      return { sent: false, message: "Beklenmeyen bir yanıt geldi; tekrar deneyebilirsin." };
    } catch (suggestError) {
      if (suggestError.status === 409 && suggestError.errorCode === "skill_already_recognized") {
        return { sent: true, message: "Bu terim katalogda zaten tanınıyor." };
      }
      return { sent: false, message: suggestError.status === 401 ? "" : "Gönderilemedi; tekrar deneyebilirsin." };
    }
  }

  async function submitSuggestion(event) {
    event.preventDefault();
    const skill = newSkill.trim();
    if (!skill) return;
    setSubmittingSuggestion(true);
    setError("");
    setNotice("");
    try {
      const result = await api.request("/skills/suggestions", {
        method: "POST",
        token,
        body: JSON.stringify({ skill }),
      });
      if (result.status === "pending") {
        setNewSkill("");
        setNotice(`“${result.raw_name}” bekleyen önerilere eklendi.`);
        await load(token);
        requestAnimationFrame(() => suggestionsRef.current?.scrollIntoView?.({ block: "start" }));
      } else if (result.status === "accepted" && result.resolved_skill_id == null) {
        setNewSkill("");
        setNotice("Bu öneri daha önce kabul edilmiş, ancak hedef beceri artık mevcut değil. Yeni bir eşleştirme gerekiyor.");
      } else if (result.status === "accepted") {
        setNewSkill("");
        setNotice("Bu beceri önerisi daha önce kabul edilmiş ve eşleştirilmiş.");
      } else {
        setError("Beceri önerisi beklenmeyen bir durumla döndü. Tekrar deneyebilirsin.");
      }
    } catch (submitError) {
      if (
        submitError.status === 409 &&
        submitError.errorCode === "skill_already_recognized"
      ) {
        try {
          const recognizedSkill = await api.request(
            `/skills/resolve?name=${encodeURIComponent(skill)}`,
            { token },
          );
          if (recognizedSkill?.name) {
            setError(
              `Bu beceri katalogda "${recognizedSkill.name}" olarak tanınıyor. Mevcut beceriyi kullanabilirsin.`,
            );
            return;
          }
        } catch (resolveError) {
          if (resolveError.status === 401) return;
        }
        setError(errorMessage(submitError));
      } else if (submitError.status !== 401) {
        setError(errorMessage(submitError));
      }
    } finally {
      setSubmittingSuggestion(false);
    }
  }

  async function analyzeJobText(event) {
    event.preventDefault();
    if (!jobText.trim()) return;
    setAnalyzingJob(true);
    setJobAnalysis(null);
    setError("");
    setNotice("");
    try {
      const result = await api.request("/job-analysis", {
        method: "POST",
        token,
        body: JSON.stringify({ text: jobText }),
      });
      // Eklentinin getirdiği adres yalnızca o ilana aittir; metin değiştiyse kullanılmaz.
      setJobAnalysis({ ...result, sourceUrl: jobText === importedText ? importedLink : "" });
      // Klavye ve ekran okuyucu kullanan sonucu aramak zorunda kalmasın.
      requestAnimationFrame(() => analysisRef.current?.focus());
    } catch (analysisError) {
      if (analysisError.status !== 401) setError(errorMessage(analysisError, "İlan metni analizi"));
    } finally {
      setAnalyzingJob(false);
    }
  }

  function selectJobImage(event) {
    const file = event.target.files?.[0] || null;
    setJobImage(file);
    setOcrResult(null);
    setError("");
    setNotice("");
    if (!file) return;
    if (!OCR_IMAGE_TYPES.has(file.type)) {
      setError("Yalnızca PNG veya JPEG görselleri yükleyebilirsin.");
    } else if (file.size > MAX_OCR_IMAGE_BYTES) {
      setError("Görsel 10 MiB sınırını aşıyor.");
    }
  }

  async function extractImageText(event) {
    event.preventDefault();
    if (!jobImage || !OCR_IMAGE_TYPES.has(jobImage.type) || jobImage.size > MAX_OCR_IMAGE_BYTES) return;
    setExtractingText(true);
    setOcrResult(null);
    setError("");
    setNotice("");
    try {
      const result = await api.request("/ocr/extract", {
        method: "POST",
        token,
        headers: { "Content-Type": jobImage.type },
        body: jobImage,
      });
      setOcrResult(result);
      setNotice(result.text.trim()
        ? "Görseldeki metin çıkarıldı. İstersen ilan analizine aktarabilirsin."
        : "Görsel işlendi ancak okunabilir metin bulunamadı.");
    } catch (ocrError) {
      if (ocrError.status !== 401) setError(errorMessage(ocrError, "Görselden metin çıkarma"));
    } finally {
      setExtractingText(false);
    }
  }

  function useExtractedText() {
    if (!ocrResult?.text.trim()) return;
    setJobText(ocrResult.text);
    setJobAnalysis(null);
    setNotice("Çıkarılan metin ilan analizi alanına aktarıldı.");
  }

  if (resetToken) {
    // Sıfırlama bağlantısı açık bir oturumdan önce gelir; şifre değişince tüm oturumlar kapanır.
    return <AuthScreen onAuthenticated={applyToken} resetToken={resetToken} onResetHandled={() => { logout(); setResetToken(null); }} />;
  }
  if (!token && restoring) {
    return <main className="auth-layout"><p className="muted" role="status">Oturumun açılıyor…</p></main>;
  }
  if (!token) return <AuthScreen onAuthenticated={applyToken} initialNotice={importedText && jobText === importedText ? "İlan metnin hazır. Giriş yapınca analiz kutusunda göreceksin." : ""} />;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-view">Ana içeriğe geç</a>
      <header className="topbar">
        <Brand />
        <div className="account"><span className="account-email">{user?.email || ""}</span><button className="button button-quiet" onClick={signOut}>Çıkış yap</button></div>
      </header>

      <main className="page-content">
        <div className="app-workspace-layout">
          <nav className={`app-section-nav${menuOpen ? " is-open" : ""}`} aria-label="CareerTracker bölümleri">
            <p className="nav-group-label">ÇALIŞMA ALANI</p>
            {NAV_GROUPS.map(({ label, items }, index) => (
              <div key={label} className="nav-group">
                {index > 0 && <p className="nav-group-label nav-group-secondary">{label}</p>}
                {items.map(([view, title, icon, primary]) => (
                  <button key={view} type="button" className={primary ? "nav-primary" : undefined} aria-current={activeView === view ? "page" : undefined} onClick={() => selectView(view)}><span className="nav-icon" aria-hidden="true">{icon}</span>{title}</button>
                ))}
              </div>
            ))}
            {/* Yalnızca mobilde görünür: alt çubukta yer almayan bölümleri açar. */}
            <button type="button" className="nav-more" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><span className="nav-icon" aria-hidden="true">{menuOpen ? "✕" : "☰"}</span>{menuOpen ? "Kapat" : "Menü"}</button>
          </nav>

          <div className="app-main-view" id="main-view" tabIndex={-1}>
        <div className="page-heading">
          <div>
            <p className="eyebrow">{VIEW_TITLES[activeView] || activeView === "assistant" ? "KİŞİSEL ÇALIŞMA ALANIN" : activeView === "account" ? "HESAP" : "BECERİ VE İLAN MERKEZİ"}</p>
            <h1>{VIEW_TITLES[activeView] || (activeView === "suggestions" ? "İlan analizi" : activeView === "profile" ? "Profil ve fırsat eşleşmesi" : activeView === "account" ? "Hesap ayarları" : activeView === "assistant" ? "Asistan" : activeView === "ranking" ? "Başvuru sıralama" : "Başvuru istatistikleri")}</h1>
            <p className="muted heading-copy">{VIEW_TITLES[activeView] ? VIEW_DESCRIPTIONS[activeView] : activeView === "suggestions" ? "İlan metnini yapıştır; istenen becerileri profilinle ve CV'nle karşılaştır." : activeView === "profile" ? "Profil becerilerini yönet ve kendi fırsatlarınla karşılaştır." : activeView === "account" ? "Şifreni değiştir, verilerini indir, e-posta yönlendirmeyi kur veya hesabını sil." : activeView === "assistant" ? "Başvuruların, görevlerin ve becerilerin hakkında soru sor." : activeView === "ranking" ? "Başvurularını senin için önemli olan ölçütlere göre karşılaştır." : "Başvurularının aylara göre dağılımını incele."}</p>
          </div>
          {activeView === "suggestions" && <div className="count-card"><span className="count-number">{pendingCount}</span><span>bekleyen öneri</span></div>}
        </div>

        {VIEW_TITLES[activeView] ? (
          <CrmWorkspace api={api} token={token} view={activeView} onNavigate={setActiveView} />
        ) : activeView === "assistant" ? (
          <AssistantPanel api={api} token={token} />
        ) : activeView === "account" ? (
          <>
            <AccountPanel api={api} token={token} email={user?.email} onAccountDeleted={() => { setActiveView("overview"); clearSavedCv(); logout(); }} />
            <div className="account-panel"><EmailForwardingPanel api={api} token={token} /></div>
          </>
        ) : activeView === "analytics" ? (
          <ApplicationAnalyticsPanel api={api} token={token} />
        ) : activeView === "ranking" ? (
          <RankingPanel api={api} token={token} email={user?.email} />
        ) : activeView === "profile" ? (
          <ProfileMatchPanel api={api} token={token} skills={skills} />
        ) : (
          <>
        <details className="ocr-card fold">
          <summary><h2 id="ocr-title">İlan görselinden metin çıkar</h2></summary>
          <div className="ocr-heading">
            <p className="muted">PNG veya JPEG, en fazla 10 MiB. Görsel ve OCR sonucu sunucuda saklanmaz.</p>
          </div>
          <form className="ocr-form" onSubmit={extractImageText}>
            <label htmlFor="job-image">İlan görseli</label>
            <input
              id="job-image"
              type="file"
              accept="image/png,image/jpeg"
              disabled={extractingText}
              onChange={selectJobImage}
            />
            <button
              className="button button-primary"
              disabled={!jobImage || !OCR_IMAGE_TYPES.has(jobImage.type) || jobImage.size > MAX_OCR_IMAGE_BYTES || extractingText}
            >
              {extractingText ? "Metin çıkarılıyor…" : "Görselden metin çıkar"}
            </button>
          </form>
          {ocrResult && (
            <div className="ocr-result" aria-live="polite">
              <label htmlFor="ocr-text">Çıkarılan metin</label>
              <textarea id="ocr-text" readOnly rows={5} value={ocrResult.text} />
              <div className="ocr-result-footer">
                <span>{ocrResult.image_format} · {ocrResult.width} × {ocrResult.height}</span>
                <button
                  className="button button-quiet"
                  type="button"
                  disabled={!ocrResult.text.trim()}
                  onClick={useExtractedText}
                >
                  Analiz alanına aktar
                </button>
              </div>
            </div>
          )}
        </details>

        <section className="analysis-card" aria-labelledby="job-analysis-title">
          <div className="analysis-heading">
            <h2 id="job-analysis-title">İlan metnini analiz et</h2>
            <p className="muted">İlan metnini yapıştır. Yalnızca sistemin tanıdığı beceriler bulunur; tanımadıklarını aşağıdan ekleyebilirsin. Görselden gelen metni analiz etmeden önce kontrol et.</p>
            <p className="analysis-privacy">Metin saklanmaz. Eşleştirme kural tabanlıdır; yapay zekâ veya doğruluk olasılığı değildir.</p>
          </div>
          <form className="analysis-form" onSubmit={analyzeJobText}>
            <label htmlFor="job-text">İlan metni</label>
            <textarea
              id="job-text"
              maxLength={100_000}
              rows={6}
              value={jobText}
              onChange={(event) => setJobText(event.target.value)}
              placeholder="OCR sonucunu veya ilan metnini buraya yapıştır…"
            />
            <button className="button button-primary" disabled={analyzingJob || !jobText.trim()}>
              {analyzingJob ? "Analiz ediliyor…" : "Metni analiz et"}
            </button>
          </form>
          {jobAnalysis && <div ref={analysisRef} tabIndex={-1} role="group" aria-label="Analiz sonucu"><JobAnalysisResults result={jobAnalysis} onSuggestTerm={suggestAnalysisTerm} /></div>}
          {jobAnalysis && <SaveAnalysisAsOpportunity result={jobAnalysis} api={api} token={token} onNavigate={setActiveView} />}
          <CvComparison jobAnalysis={jobAnalysis} api={api} token={token} email={user?.email} draft={cvDraft} onDraftChange={setCvDraft} />
        </section>

        <section className="suggestion-input-card" aria-labelledby="suggestion-input-title">
          <div>
            <h2 id="suggestion-input-title">Listede olmayan bir beceri mi var?</h2>
            <p className="muted">Beceri adını yaz; aşağıda çıkan karttan yeni beceri olarak ekle ya da var olan bir beceriyle eşleştir.</p>
          </div>
          <form className="suggestion-input-form" onSubmit={submitSuggestion}>
            <label htmlFor="new-skill">Beceri adı</label>
            <div className="suggestion-input-row">
              <input id="new-skill" name="skill" maxLength={120} required value={newSkill} onChange={(event) => setNewSkill(event.target.value)} placeholder="Örn. React, PostgreSQL, Python" />
              <button className="button button-primary" disabled={submittingSuggestion || !newSkill.trim()}>
                {submittingSuggestion ? "Gönderiliyor…" : "Öneri gönder"}
              </button>
            </div>
          </form>
        </section>

        {notice && <div ref={noticeRef} tabIndex={-1} className="notice" role="status">{notice}</div>}
        {error && <div className="alert" role="alert"><span>{error}</span><button className="text-button" onClick={() => setError("")}>Kapat</button></div>}

        {loading ? (
          <div className="empty-state"><span className="loader" /><p>Öneriler yükleniyor…</p></div>
        ) : pendingCount === 0 ? (
          <section className="empty-state"><div className="empty-icon">✓</div><h2>Hepsi güncel</h2><p>Şu anda eşleştirilmeyi bekleyen beceri önerin yok.</p></section>
        ) : (
          <section ref={suggestionsRef} className="suggestion-list" aria-label="Bekleyen beceri önerileri">
            {suggestions.map((suggestion) => {
              const options = filteredSkills[suggestion.id] || [];
              const selectedSkill = skills.find((skill) => skill.id === Number(selected[suggestion.id]));
              return (
                <article className="suggestion-card" key={suggestion.id}>
                  <div className="suggestion-topline">
                    <div><span className="status-pill"><span /> İnceleme bekliyor</span><h2>{suggestion.raw_name}</h2></div>
                    <time dateTime={suggestion.created_at}>{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(suggestion.created_at))}</time>
                  </div>

                  <div className="mapping-area">
                    <div className="mapping-heading"><div><h3>Bu beceri listede başka bir adla var mı?</h3><p className="muted">Varsa eşleştir (ör. Postgres → PostgreSQL). Yoksa “Yeni beceri olarak ekle”yi seç.</p></div></div>
                    {(candidates[suggestion.id] || []).length > 0 && !search[suggestion.id] && <p className="recommendation-label">Yakın eşleşmeler</p>}
                    <div className="candidate-list">
                      {options.slice(0, 5).map((skill) => {
                        const ranked = (candidates[suggestion.id] || []).find((item) => item.id === skill.id);
                        const isSelected = Number(selected[suggestion.id]) === skill.id;
                        return <button type="button" key={skill.id} className={`candidate-option ${isSelected ? "selected" : ""}`} onClick={() => setSelected((current) => ({ ...current, [suggestion.id]: skill.id }))}>
                          <span className="radio-mark">{isSelected && <span />}</span><span className="candidate-name">{skill.name}<small>{SKILL_CATEGORIES[skill.category] || skill.category || "Kategori belirtilmemiş"}</small></span>{ranked && <span className="match-score">{Math.round(ranked.score * 100)}% yakın</span>}
                        </button>;
                      })}
                      {!search[suggestion.id] && options.length === 0 && <p className="no-candidates">Benzer bir beceri bulamadık. Büyük ihtimalle yeni bir beceri; aşağıdan ekleyebilirsin.</p>}
                    </div>
                    <label className="search-label" htmlFor={`catalog-${suggestion.id}`}>Listede başka beceri ara</label>
                    <input id={`catalog-${suggestion.id}`} className="catalog-search" type="search" placeholder="Örn. React, PostgreSQL, Python" value={search[suggestion.id] || ""} onChange={(e) => { setSearch((current) => ({ ...current, [suggestion.id]: e.target.value })); setSelected((current) => ({ ...current, [suggestion.id]: "" })); }} />
                    {search[suggestion.id] && <div className="search-results" role="listbox" aria-label="Katalog becerileri">
                      {options.length ? options.slice(0, 8).map((skill) => <button key={skill.id} role="option" aria-selected={Number(selected[suggestion.id]) === skill.id} onClick={() => { setSelected((current) => ({ ...current, [suggestion.id]: skill.id })); setSearch((current) => ({ ...current, [suggestion.id]: "" })); }}>{skill.name}<span>{SKILL_CATEGORIES[skill.category] || skill.category || ""}</span></button>) : <p>Bu aramayla eşleşen beceri bulunamadı.</p>}
                    </div>}
                    <div className="card-actions"><span className="selection-summary">{selectedSkill ? <>Seçilen: <strong>{selectedSkill.name}</strong></> : "Eşleştirme seçilmedi"}</span><button type="button" className="button button-quiet" disabled={resolving === suggestion.id} onClick={() => rejectSuggestion(suggestion)}>Reddet</button><button className="button button-primary" disabled={!selectedSkill || resolving === suggestion.id} onClick={() => mapSuggestion(suggestion)}>{resolving === suggestion.id ? "Eşleştiriliyor…" : "Eşleştirmeyi onayla"}</button></div>
                    <NewPersonalSkill suggestion={suggestion} api={api} token={token} disabled={resolving === suggestion.id} onAdded={async (skill) => { setError(""); setNotice(`“${skill.name}” becerisi eklendi. Görmek için ilanı yeniden analiz et.`); await load(token); noticeRef.current?.focus(); }} />
                  </div>
                </article>
              );
            })}
          </section>
        )}
        <p className="privacy-note"><span>🔒</span> Eklediğin ve eşleştirdiğin beceriler yalnızca senin hesabında geçerlidir.</p>
          </>
        )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
