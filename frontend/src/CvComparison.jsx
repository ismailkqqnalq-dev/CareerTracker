import { useEffect, useRef, useState } from "react";
import { clearSavedCv, groupSkills, isRequired, loadSavedCv, saveCv } from "./cvComparison.js";

const GROUPS = [
  {
    key: "inCv",
    title: "CV'nde var",
    note: "Bu beceriler CV metninde geçiyor.",
    empty: "İlandaki hiçbir beceri CV'nde geçmiyor.",
  },
  {
    key: "profileOnly",
    title: "Profilinde var, CV'nde yok",
    note: "Bu becerileri profilinde kayıtlı olarak tutuyorsun ama CV metninde geçmiyor. Doğruysa ve ilanla ilgiliyse CV'ne ekle.",
    empty: "Profilinde olup CV'nde geçmeyen beceri yok.",
  },
  {
    key: "missing",
    title: "CV'nde de profilinde de yok",
    note: "Bu liste eksiklerin değil, sıradaki adımların. Bildiklerini “Profil ve eşleşme” ekranından profiline, sonra CV'ne ekle. Bilmediklerin öğrenebileceğin konular; CV'ne yazma.",
    empty: "CV'nde de profilinde de olmayan beceri yok.",
  },
];

function compareErrorMessage(error) {
  if (error.errorCode === "job_text_too_large" || error.status === 413) {
    return "CV metni çok uzun (100 KB sınırı; ı, ş, ğ gibi harfler iki kat yer tutar). Biraz kısaltıp tekrar dene.";
  }
  if (error.status === 429) return error.message;
  return "CV karşılaştırılamadı. Lütfen tekrar dene.";
}

// draft: menü değişince bileşen ekrandan kalkar; yazılan CV bu sürede yalnızca App'in belleğinde durur.
export default function CvComparison({ jobAnalysis, api, token, email, draft = "", onDraftChange }) {
  const [text, setText] = useState(draft);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [comparison, setComparison] = useState(null);
  const textRef = useRef(text);
  const rememberRef = useRef(remember);
  const requestId = useRef(0);
  textRef.current = text;
  rememberRef.current = remember;

  useEffect(() => {
    const saved = loadSavedCv(email);
    if (!saved) return;
    setRemember(true);
    if (!textRef.current) setText(saved);
  }, [email]);

  useEffect(() => {
    requestId.current += 1;
    setComparison(null);
    setError("");
    setBusy(false);
    // Ekrandan kalkınca (ör. çıkış) bekleyen cevap CV'yi yeniden saklamasın.
    return () => { requestId.current += 1; };
  }, [jobAnalysis]);

  function changeText(value) {
    setText(value);
    setError("");
    onDraftChange?.(value);
  }

  function changeRemember(checked) {
    setRemember(checked);
    setStorageError(false);
    if (!checked) clearSavedCv();
  }

  async function compare(event) {
    event.preventDefault();
    if (!text.trim()) return;
    const current = ++requestId.current;
    setBusy(true);
    setError("");
    setComparison(null);
    setStorageError(false);
    try {
      const cv = await api.request("/job-analysis", {
        method: "POST",
        token,
        body: JSON.stringify({ text }),
      });
      if (current !== requestId.current) return;
      setStorageError(rememberRef.current && !saveCv(email, text));
      setComparison({ groups: groupSkills(jobAnalysis.skills, cv.skills), cvEmpty: !cv.skills?.length });
    } catch (compareError) {
      if (current === requestId.current && compareError.status !== 401) {
        setError(compareErrorMessage(compareError));
      }
    } finally {
      if (current === requestId.current) setBusy(false);
    }
  }

  // Yeni ilan analiz edilirken sonuç kısa süre boştur; bileşen ekranda kalır ki CV metni kaybolmasın.
  if (!jobAnalysis) return null;
  const noJobSkills = !jobAnalysis.skills?.length;

  return (
    <section className="analysis-profile-match" aria-labelledby="cv-comparison-title">
      <h4 id="cv-comparison-title">CV'nle karşılaştır</h4>
      {noJobSkills ? (
        <p className="analysis-explanation">
          Bu ilandan beceri tanıyamadığımız için CV'nle karşılaştıramıyoruz. Aşağıdan beceri ekleyip ilanı yeniden analiz edebilirsin.
        </p>
      ) : (
        <form className="analysis-form" onSubmit={compare}>
          <p className="analysis-explanation">
            CV'ni Word veya PDF dosyasından kopyalayıp aşağıya yapıştır. Metin yalnızca becerileri bulmak için gönderilir, sunucuda saklanmaz. Sistemin tanımadığı beceriler sonuçta görünmez.
          </p>
          <label htmlFor="cv-text">CV metnin</label>
          <textarea id="cv-text" rows={8} maxLength={100000} value={text} onChange={(e) => changeText(e.target.value)} />
          <label className="crm-checkbox">
            <input type="checkbox" checked={remember} onChange={(e) => changeRemember(e.target.checked)} />
            Bu tarayıcıda hatırla
          </label>
          <p className="muted">İşaretlersen CV'n bu bilgisayardaki tarayıcıda durur; işareti kaldırınca veya çıkış yapınca silinir. Ortak bilgisayarda işaretleme.</p>
          {storageError && (
            <p className="form-error" role="alert">CV bu tarayıcıda saklanamadı. Karşılaştırma yine de yapıldı.</p>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary" disabled={busy || !text.trim()}>
            {busy ? "Karşılaştırılıyor…" : error ? "Tekrar dene" : "CV'mle karşılaştır"}
          </button>
        </form>
      )}

      <div aria-live="polite">
        {comparison && (
          <>
            <p className="analysis-explanation" role="note">
              Bu bir uygunluk veya başarı ölçüsü değildir; yalnızca ilandaki becerilerin CV metninde geçip geçmediğini gösterir.
            </p>
            {comparison.cvEmpty && (
              <p className="analysis-explanation">CV metninde katalogda tanınan beceri bulunamadı.</p>
            )}
            {GROUPS.map(({ key, title, note, empty }) => {
              const skills = comparison.groups[key];
              return (
                <section key={key} aria-label={title}>
                  <h5>{title} ({skills.length})</h5>
                  {skills.length === 0 ? (
                    <p className="muted">{empty}</p>
                  ) : (
                    <>
                      <p className="analysis-explanation">{note}</p>
                      <ul className="analysis-skill-list">
                        {skills.map((skill) => (
                          <li key={skill.skill_id}>
                            <strong>{skill.name}</strong>
                            {isRequired(skill) && <small>zorunlu</small>}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}
