export const CRITERIA = ["salary", "skillMatch", "location", "learning"];
export const DEFAULT_WEIGHTS = { salary: 3, skillMatch: 3, location: 3, learning: 3 };

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

export const MAX_SELECTED = 10;

// Ekranda görünen tamsayı değerler üzerinden hesaplanır; böylece puan elle yeniden bulunabilir.
// Önemi 0'dan büyük bir ölçütün bilgisi eksikse kayıt "tam" sayılmaz; sıra numarası yalnızca tam olanlara verilir.
export function rankOpportunities(items, weights) {
  const salaries = items.map((item) => item.salary).filter((value) => isNumber(value) && value > 0);
  const maxSalary = salaries.length ? Math.max(...salaries) : 0;

  const entries = items.map((item) => {
    const values = {
      salary: isNumber(item.salary) && item.salary > 0 ? Math.round((item.salary / maxSalary) * 100) : null,
      skillMatch: isNumber(item.skillMatch) ? Math.round(item.skillMatch) : null,
      location: isNumber(item.location) ? Math.round((item.location / 5) * 100) : null,
      learning: isNumber(item.learning) ? Math.round((item.learning / 5) * 100) : null,
    };
    const used = CRITERIA.filter((key) => values[key] !== null && weights[key] > 0);
    const missing = CRITERIA.filter((key) => values[key] === null && weights[key] > 0);
    const totalWeight = used.reduce((sum, key) => sum + weights[key], 0);
    const score = used.length
      ? Math.round(used.reduce((sum, key) => sum + weights[key] * values[key], 0) / totalWeight)
      : null;
    return { id: item.id, ...values, usedCriteria: used.length, score, missing, complete: missing.length === 0, rank: null };
  });

  const complete = entries.filter((entry) => entry.complete && entry.score !== null);
  for (const entry of complete) entry.rank = 1 + complete.filter((other) => other.score > entry.score).length;
  const incomplete = entries.filter((entry) => !complete.includes(entry));
  return [
    ...complete.sort((a, b) => b.score - a.score),
    ...incomplete.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)),
  ];
}

const storageKey = (email) => `careertracker.ranking.${email}`;
const emptyPrefs = () => ({ weights: { ...DEFAULT_WEIGHTS }, ratings: {} });
const validInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function loadRankingPrefs(email) {
  const prefs = emptyPrefs();
  try {
    const stored = JSON.parse(window.localStorage.getItem(storageKey(email)));
    if (!stored || typeof stored !== "object") return prefs;
    for (const key of CRITERIA) {
      if (validInt(stored.weights?.[key], 0, 5)) prefs.weights[key] = stored.weights[key];
    }
    if (Array.isArray(stored.selected)) {
      const ids = stored.selected.filter((id) => Number.isInteger(id) && id > 0);
      prefs.selected = [...new Set(ids)].slice(0, MAX_SELECTED);
    }
    if (stored.ratings && typeof stored.ratings === "object") {
      for (const [id, rating] of Object.entries(stored.ratings)) {
        const clean = {};
        for (const key of ["location", "learning"]) {
          if (validInt(rating?.[key], 1, 5)) clean[key] = rating[key];
        }
        if (Object.keys(clean).length) prefs.ratings[id] = clean;
      }
    }
  } catch {
    return emptyPrefs();
  }
  return prefs;
}

export function saveRankingPrefs(email, prefs) {
  try {
    window.localStorage.setItem(storageKey(email), JSON.stringify(prefs));
  } catch {
    // Depolama kapalıysa tercihler yalnızca bu oturumda kalır.
  }
}
