import { useCallback, useEffect, useRef, useState } from "react";
import { CRITERIA, DEFAULT_WEIGHTS, MAX_SELECTED, loadRankingPrefs, rankOpportunities, saveRankingPrefs } from "./ranking.js";

const FILTER_THRESHOLD = 10;
const CRITERIA_LABELS = [
  ["salary", "Maaş"],
  ["skillMatch", "Beceri uyumu"],
  ["location", "Konum"],
  ["learning", "Öğrenme fırsatı"],
];
const LABELS = Object.fromEntries(CRITERIA_LABELS);
const HINTS = {
  salary: "Başvurular'da maaş gir",
  skillMatch: "Profil ve eşleşme'de bu başvuruya beceri ekle",
  location: "yukarıda puan ver",
  learning: "yukarıda puan ver",
};
const RATING_FIELDS = [["location", "Konum"], ["learning", "Öğrenme fırsatı"]];

const formatNumber = (value) => new Intl.NumberFormat("tr-TR").format(value);

// Kayıtlı seçim varsa ona uyulur (listede olmayanlar atılır); yoksa teklifler, azsa ilk başvurular seçilir.
function pickSelection(opportunities, stored) {
  const ids = new Set(opportunities.map((item) => item.id));
  const valid = (stored ?? []).filter((id) => ids.has(id)).slice(0, MAX_SELECTED);
  if (stored && (valid.length || !stored.length)) return valid;
  const offers = opportunities.filter((item) => item.status === "Teklif");
  const picked = offers.length >= 2 ? offers : [...offers, ...opportunities.filter((item) => item.status !== "Teklif")].slice(0, 3);
  return picked.slice(0, MAX_SELECTED).map((item) => item.id);
}

export default function RankingPanel({ api, token, email }) {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [prefs, setPrefs] = useState(() => loadRankingPrefs(email));
  const [matches, setMatches] = useState({});
  const requested = useRef(new Set());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (email) setPrefs(loadRankingPrefs(email));
  }, [email]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const all = await api.requestAll("/opportunities", { token });
      if (!mounted.current) return;
      setOpportunities(all.filter((item) => item.status !== "Reddedildi"));
    } catch (loadError) {
      if (mounted.current && loadError.status !== 401) setError("Fırsatlar yüklenemedi. Tekrar deneyebilirsin.");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [api, token]);

  useEffect(() => { loadData(); }, [loadData]);

  const fetchMatch = useCallback((id) => {
    requested.current.add(id);
    setMatches((current) => ({ ...current, [id]: { state: "loading" } }));
    api.request(`/opportunities/${id}/skill-match`, { token })
      .then((result) => {
        if (mounted.current) setMatches((current) => ({ ...current, [id]: { state: "ok", result } }));
      })
      .catch((matchError) => {
        if (mounted.current && matchError.status !== 401) setMatches((current) => ({ ...current, [id]: { state: "error" } }));
      });
  }, [api, token]);

  const selectedIds = pickSelection(opportunities, prefs.selected);

  useEffect(() => {
    selectedIds.forEach((id) => {
      if (!requested.current.has(id)) fetchMatch(id);
    });
  }, [selectedIds, fetchMatch]);

  function updatePrefs(next) {
    setPrefs(next);
    if (email) saveRankingPrefs(email, next);
  }

  function setWeight(key, value) {
    updatePrefs({ ...prefs, weights: { ...prefs.weights, [key]: Number(value) } });
  }

  function setRating(id, key, value) {
    const current = { ...prefs.ratings[id] };
    if (value) current[key] = Number(value);
    else delete current[key];
    updatePrefs({ ...prefs, ratings: { ...prefs.ratings, [id]: current } });
  }

  function toggle(id) {
    const next = selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id];
    updatePrefs({ ...prefs, selected: next });
  }

  const query = filter.trim().toLocaleLowerCase("tr-TR");
  const visible = opportunities.length > FILTER_THRESHOLD && query
    ? opportunities.filter((item) => `${item.company} ${item.position}`.toLocaleLowerCase("tr-TR").includes(query))
    : opportunities;
  const selected = opportunities.filter((item) => selectedIds.includes(item.id));
  const full = selectedIds.length >= MAX_SELECTED;
  const weights = { ...DEFAULT_WEIGHTS, ...prefs.weights };
  const allZero = Object.values(weights).every((weight) => weight === 0);

  const ranked = rankOpportunities(selected.map((item) => {
    const result = matches[item.id]?.state === "ok" ? matches[item.id].result : null;
    return {
      id: item.id,
      salary: item.salary ?? null,
      skillMatch: result && result.required_skill_count > 0 ? result.match_percentage : null,
      location: prefs.ratings[item.id]?.location ?? null,
      learning: prefs.ratings[item.id]?.learning ?? null,
    };
  }), weights);
  const byId = Object.fromEntries(opportunities.map((item) => [item.id, item]));
  const completeOnes = ranked.filter((entry) => entry.rank !== null);
  const incompleteOnes = ranked.filter((entry) => entry.rank === null);
  const matchState = (id) => matches[id]?.state;
  const waitingForMatch = weights.skillMatch > 0 && selected.some((item) => !["ok", "error"].includes(matchState(item.id)));
  const salaryCount = selected.filter((item) => item.salary > 0).length;

  function chipText(entry, key) {
    if (key === "skillMatch" && matchState(entry.id) === "error") return "alınamadı";
    if (entry[key] === null) return "bilgi yok";
    if (key === "salary") return `${entry.salary} (${formatNumber(byId[entry.id].salary)})`;
    return String(entry[key]);
  }

  function formula(entry) {
    const used = CRITERIA.filter((key) => entry[key] !== null && weights[key] > 0);
    if (!used.length) return null;
    const total = used.reduce((sum, key) => sum + weights[key], 0);
    return `(${used.map((key) => `${weights[key]}×${entry[key]}`).join(" + ")}) ÷ ${total} = ${entry.score}`;
  }

  function renderEntry(entry) {
    const item = byId[entry.id];
    const skillFailed = matchState(entry.id) === "error";
    const missing = entry.missing.filter((key) => !(key === "skillMatch" && skillFailed));
    return (
      <li key={entry.id} className={entry.rank === null ? "ranking-incomplete" : undefined}>
        <strong>{entry.rank ? `${entry.rank}. ` : ""}{item.company} — {item.position}</strong>
        <span className="ranking-score">
          {entry.rank !== null ? `Puan: ${entry.score}/100` : `Eldeki bilgilerle: ${entry.score === null ? "hesaplanamadı" : `${entry.score}/100`}`}
        </span>
        <ul>
          {CRITERIA_LABELS.map(([key, label]) => <li key={key}>{label}: {chipText(entry, key)}</li>)}
        </ul>
        {formula(entry) && <span className="muted">Hesap: {formula(entry)}</span>}
        {missing.length > 0 && (
          <p className="muted">
            Eksik: {missing.map((key) => LABELS[key]).join(", ")}. {missing.map((key) => `${LABELS[key]} → ${HINTS[key]}`).join("; ")}.
          </p>
        )}
        {skillFailed && entry.missing.includes("skillMatch") && (
          <p className="muted">Beceri uyumu alınamadı; yukarıdaki tekrar dene düğmesini kullan.</p>
        )}
      </li>
    );
  }

  return (
    <section className="analysis-card ranking-panel" aria-labelledby="ranking-title">
      <div className="analysis-heading">
        <h2 id="ranking-title" className="visually-hidden">Başvuru sıralama</h2>
        <p className="muted">Karşılaştırmak istediklerini seç, ölçütlerin önemini belirle; puanlara göre sıralansın.</p>
        <p className="analysis-privacy">Sonuç tavsiye değil; senin verdiğin önemlere göre yapılan bir hesaptır.</p>
      </div>

      {loading && <p role="status">Fırsatlar yükleniyor…</p>}
      {error && (
        <div role="alert">
          <p className="form-error">{error}</p>
          <button type="button" className="button button-quiet" onClick={loadData}>Tekrar dene</button>
        </div>
      )}
      {!loading && !error && opportunities.length === 0 && (
        <p className="profile-empty">Karşılaştırmak için önce reddedilmemiş fırsat ekle.</p>
      )}

      {!loading && !error && opportunities.length > 0 && (
        <>
          <fieldset>
            <legend>Karşılaştırılacak fırsatlar ({selectedIds.length}/{MAX_SELECTED})</legend>
            {opportunities.length > FILTER_THRESHOLD && (
              <>
                <label htmlFor="ranking-filter">Fırsat ara</label>
                <input id="ranking-filter" type="search" autoComplete="off" value={filter} onChange={(event) => setFilter(event.target.value)} />
              </>
            )}
            {full && <p className="muted" role="status">En fazla {MAX_SELECTED} fırsat karşılaştırılabilir; yenisini seçmek için birini kaldır.</p>}
            <ul className="ranking-choices">
              {visible.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <li key={item.id}>
                    <label>
                      <input type="checkbox" checked={checked} disabled={!checked && full} onChange={() => toggle(item.id)} />
                      <span>{item.company} — {item.position}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <fieldset>
            <legend>Ölçütlerin önemi (0 = hesaba katma, 5 = çok önemli)</legend>
            <div className="ranking-weights">{CRITERIA_LABELS.map(([key, label]) => (
              <div key={key}>
                <label htmlFor={`weight-${key}`}>{label} önemi</label>
                <select id={`weight-${key}`} value={weights[key]} onChange={(event) => setWeight(key, event.target.value)}>
                  {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            ))}</div>
          </fieldset>

          {selected.length > 0 && (
            <fieldset>
              <legend>Kendi puanların (1-5)</legend>
              {selected.map((item) => (
                <div key={item.id} className="ranking-rating">
                  <strong>{item.company} — {item.position}</strong>
                  {RATING_FIELDS.map(([key, label]) => (
                    <span key={key}>
                      <label htmlFor={`rating-${key}-${item.id}`}>{label}</label>
                      <select aria-label={`${item.company} ${label} puanı`} id={`rating-${key}-${item.id}`} value={prefs.ratings[item.id]?.[key] ?? ""} onChange={(event) => setRating(item.id, key, event.target.value)}>
                        <option value="">puan ver</option>
                        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </span>
                  ))}
                  {matches[item.id]?.state === "error" && (
                    <span className="form-error" role="alert">
                      {" "}{item.company} için beceri uyumu alınamadı.{" "}
                      <button type="button" className="text-button" onClick={() => fetchMatch(item.id)}>{item.company} beceri uyumunu tekrar dene</button>
                    </span>
                  )}
                </div>
              ))}
            </fieldset>
          )}

          <div className="analysis-results" aria-live="polite">
            <h3>Sıralama</h3>
            {selected.length < 2 ? (
              <p className="profile-empty">Sıralama için en az iki fırsat seç.</p>
            ) : allZero ? (
              <p className="profile-empty">Bütün önemler 0; puan hesaplanamaz. En az bir ölçütün önemini 0'dan büyük yap.</p>
            ) : waitingForMatch ? (
              <p role="status">Beceri uyumları yükleniyor…</p>
            ) : (
              <>
                <p className="muted">Maaş değeri = maaş ÷ seçilenlerin en yükseği; 1-5 puanlar 20-100 olur. Puan, ağırlıklı ortalamadır.</p>
                {salaryCount >= 2 && (
                  <p className="ranking-warning" role="note">
                    Maaşlar aynı para biriminde ve aynı dönemde olmalı (örn. aylık net TL). Euro gibi başka bir para birimindeki maaşı önce TL'ye çevirip öyle gir.
                  </p>
                )}
                {completeOnes.length > 0 ? (
                  <ol className="ranking-list">{completeOnes.map(renderEntry)}</ol>
                ) : (
                  <p className="profile-empty">Hiçbir fırsatın bilgisi tam değil. “Kendi puanların” bölümünden her fırsata Konum ve Öğrenme fırsatı puanı ver. Önemsemediğin ölçütün önemini 0 yapabilirsin.</p>
                )}
                {incompleteOnes.length > 0 && (
                  <>
                    <h4>Bilgisi eksik olanlar</h4>
                    <ul className="ranking-list">{incompleteOnes.map(renderEntry)}</ul>
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
