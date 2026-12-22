const STORAGE_KEY = "careertracker.savedCv";

export function isRequired(skill) {
  return (skill.occurrences || []).some((occurrence) => occurrence.section === "required");
}

function isPreferred(skill) {
  return (skill.occurrences || []).some((occurrence) => occurrence.section === "preferred");
}

function rank(skill) {
  if (isRequired(skill)) return 0;
  return isPreferred(skill) ? 1 : 2;
}

function byImportance(a, b) {
  return rank(a) - rank(b) || a.name.localeCompare(b.name, "tr");
}

export function groupSkills(jobSkills, cvSkills) {
  const cvIds = new Set((cvSkills || []).map((skill) => skill.skill_id));
  const groups = { inCv: [], profileOnly: [], missing: [] };
  for (const skill of jobSkills || []) {
    if (cvIds.has(skill.skill_id)) groups.inCv.push(skill);
    else if (skill.profile_status === "in_profile") groups.profileOnly.push(skill);
    else groups.missing.push(skill);
  }
  for (const list of Object.values(groups)) list.sort(byImportance);
  return groups;
}

export function loadSavedCv(email) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    return email && saved?.email === email && typeof saved.text === "string" ? saved.text : "";
  } catch {
    return "";
  }
}

export function saveCv(email, text) {
  if (!email) return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ email, text }));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedCv() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Depolama engelliyse silinecek bir şey de yok.
  }
}
