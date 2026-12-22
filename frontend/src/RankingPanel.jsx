import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_WEIGHTS, loadRankingPrefs, rankOpportunities, saveRankingPrefs } from "./ranking.js";

const MAX_SELECTED = 10;
const FILTER_THRESHOLD = 10;
const CRITERIA_LABELS = [
  ["salary", "Maaş"],
  ["skillMatch", "Beceri uyumu"],
  ["location", "Konum"],
  ["learning", "Öğrenme fırsatı"],
];
const RATING_FIELDS = [["location", "Konum"], ["learning", "Öğrenme fırsatı"]];

export default function RankingPanel({ api, token, email }) {
  const [opportunities, setOpportunities] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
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
      const active = all.filter((item) => item.status !== "Reddedildi");
      setOpportunities(active);
      setSelectedIds(active.filter((item) => item.status === "Teklif").slice(0, MAX_SELECTED).map((item) => item.id));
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
    setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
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
  // Aynı sayıda ama farklı ölçütle hesaplananlar da birebir kıyaslanamaz; bu yüzden hangi ölçütler olduğuna bakılır.
  const usedSets = new Set(ranked.filter((entry) => entry.score !== null).map((entry) => (
    CRITERIA_LABELS.map(([key]) => entry[key] !== null && weights[key] > 0).join()
  )));

  function criterionText(entry, key) {
    if (key === "skillMatch" && matches[entry.id]?.state === "loading") return "yükleniyor…";
    return entry[key] === null ? "bilgi yok" : String(entry[key]);
  }

  return (
    <section className="analysis-card ranking-panel" aria-labelledby="ranking-title">
      <div className="analysis-heading">
        <h2 id="ranking-title">Başvuru sıralama</h2>
        <p className="muted">Karşılaştırmak istediklerini seç, ölçütlerin önemini belirle; puanlara göre sıralansın.</p>
        <p className="analysis-privacy">Maaşlar aynı para biriminde ve aynı dönemde (örn. aylık net TL) olmalı. Sonuç tavsiye değil; senin verdiğin önemlere göre yapılan bir hesaptır.</p>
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
                      {" "}{item.company} — {item.position}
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
            ) : (
              <>
                {usedSets.size > 1 && (
                  <p className="muted">Bazı fırsatlarda bilgi eksik, farklı ölçütlerle hesaplandı; karşılaştırma daha az güvenilir.</p>
                )}
                <ol className="ranking-list">
                  {ranked.map((entry) => {
                    const item = byId[entry.id];
                    return (
                      <li key={entry.id}>
                        <strong>{entry.rank ? `${entry.rank}. ` : ""}{item.company} — {item.position}</strong>
                        <span className="ranking-score">{entry.score === null ? "Puan hesaplanamadı (bilgi yok)" : `Puan: ${entry.score}/100`}</span>
                        <ul>
                          {CRITERIA_LABELS.map(([key, label]) => (
                            <li key={key}>{label}: {criterionText(entry, key)}</li>
                          ))}
                          <li>Maaş (girilen): {item.salary ? new Intl.NumberFormat("tr-TR").format(item.salary) : "bilgi yok"}</li>
                        </ul>
                        <span className="muted">{entry.usedCriteria}/4 ölçütle hesaplandı</span>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
