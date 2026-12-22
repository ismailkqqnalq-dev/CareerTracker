import { useRef, useState } from "react";

// JobAnalysisResults.jsx içindeki kategorilerle aynı.
const CATEGORIES = [
  ["language", "Programlama dili"],
  ["framework", "Framework"],
  ["database", "Veritabanı"],
  ["tool", "Araç"],
  ["runtime", "Çalışma ortamı"],
  ["library", "Kütüphane"],
  ["platform", "Platform"],
  ["cloud", "Bulut"],
  ["concept", "Kavram"],
];

const json = (token, method, body) => ({ method, token, body: JSON.stringify(body) });

export default function NewPersonalSkill({ suggestion, api, token, disabled = false, onAdded }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(suggestion.raw_name.slice(0, 120));
  const [category, setCategory] = useState("concept");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const nameId = `new-skill-name-${suggestion.id}`;
  const categoryId = `new-skill-category-${suggestion.id}`;

  async function createOrFind(cleanName) {
    try {
      return await api.request("/skills", json(token, "POST", { name: cleanName, category }));
    } catch (postError) {
      if (postError.status !== 409) throw postError;
      // Beceri zaten var (ya da önceki denemede oluştu, eşleştirme başarısız oldu).
      try {
        return await api.request(`/skills/resolve?name=${encodeURIComponent(cleanName)}`, { token });
      } catch (lookupError) {
        if (lookupError.status === 401) throw lookupError;
        const failure = new Error("exists");
        failure.exists = true;
        throw failure;
      }
    }
  }

  async function submit(event) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const skill = await createOrFind(cleanName);
      await api.request(`/skills/suggestions/${suggestion.id}`, json(token, "PATCH", { skill_id: skill.id }));
      await onAdded?.(skill);
    } catch (failure) {
      if (failure.status === 401) return;
      if (failure.exists) setError("Bu adla bir beceri zaten var ama bulunamadı. Farklı bir ad dene ya da listeden eşleştir.");
      else if (failure.status === 422) setError("Beceri adı veya kategorisi geçersiz.");
      else if (failure.status === 429) setError(failure.message);
      else setError("Beceri eklenemedi. Lütfen tekrar dene.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function cancel() {
    setOpen(false);
    setError("");
    setName(suggestion.raw_name.slice(0, 120));
    setCategory("concept");
  }

  if (!open) {
    return (
      <button type="button" className="button button-quiet" disabled={disabled} onClick={() => setOpen(true)}>
        Yeni beceri olarak ekle
      </button>
    );
  }

  return (
    <form className="crm-form" onSubmit={submit}>
      <div className="crm-field">
        <label htmlFor={nameId}>Beceri adı</label>
        <input id={nameId} required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="crm-field">
        <label htmlFor={categoryId}>Kategori</label>
        <select id={categoryId} value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <p className="analysis-explanation crm-field-wide">
        Bu beceri yalnızca bu hesapta görünür; sonraki ilan analizlerinde tanınır.
      </p>
      {error && <p className="form-error crm-field-wide" role="alert">{error}</p>}
      <div className="crm-form-actions crm-field-wide">
        <button className="button button-primary" disabled={busy || disabled || !name.trim()}>{busy ? "Ekleniyor…" : "Ekle"}</button>
        <button type="button" className="button button-quiet" disabled={busy} onClick={cancel}>Vazgeç</button>
      </div>
    </form>
  );
}
