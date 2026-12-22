import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import RankingPanel from "./RankingPanel.jsx";
import { loadRankingPrefs, rankOpportunities, saveRankingPrefs } from "./ranking.js";

const W = { salary: 3, skillMatch: 3, location: 3, learning: 3 };
const ONLY_SKILL = { salary: 0, skillMatch: 3, location: 0, learning: 0 };

describe("rankOpportunities", () => {
  it("scores as weighted average of known criteria and sorts descending", () => {
    const result = rankOpportunities([
      { id: 1, salary: 30000, skillMatch: 100, location: 3, learning: 2 },
      { id: 2, salary: 60000, skillMatch: 50, location: 4, learning: 5 },
    ], { salary: 5, skillMatch: 1, location: 0, learning: 2 });
    // id2: (5*100 + 1*50 + 2*100) / 8 = 93.75 -> 94 ; id1: (5*50 + 1*100 + 2*40) / 8 = 53.75 -> 54
    expect(result.map((entry) => [entry.id, entry.score, entry.rank, entry.usedCriteria])).toEqual([[2, 94, 1, 3], [1, 54, 2, 3]]);
    expect(result[0]).toMatchObject({ salary: 100, skillMatch: 50, location: 80, learning: 100 });
    expect(result[1]).toMatchObject({ salary: 50, skillMatch: 100, location: 60, learning: 40 });
  });

  it("changing a weight changes the order, and weight 0 removes the criterion", () => {
    const items = [
      { id: 1, salary: 100, skillMatch: 100 },
      { id: 2, salary: 200, skillMatch: 10 },
    ];
    expect(rankOpportunities(items, { ...W, skillMatch: 5 })[0].id).toBe(1);
    const noSkill = rankOpportunities(items, { ...W, skillMatch: 0 });
    expect(noSkill[0].id).toBe(2);
    expect(noSkill[0].usedCriteria).toBe(1);
  });

  it("treats null and 0 as unknown, not as zero", () => {
    const [b, a] = rankOpportunities([
      { id: 1, salary: 0, skillMatch: 80, location: null, learning: null },
      { id: 2, salary: 50, skillMatch: 70, location: null, learning: null },
    ], W);
    expect(a).toMatchObject({ id: 1, salary: null, usedCriteria: 1, score: 80 });
    expect(b).toMatchObject({ id: 2, salary: 100, usedCriteria: 2, score: 85 });
  });

  it("puts entries without any usable data last without a rank", () => {
    const result = rankOpportunities([
      { id: 1 },
      { id: 2, salary: 10, skillMatch: 10, location: 1, learning: 1 },
    ], W);
    // id2: (3*100 + 3*10 + 3*20 + 3*20) / 12 = 37.5 -> 38
    expect(result.map((entry) => [entry.id, entry.score, entry.rank])).toEqual([[2, 38, 1], [1, null, null]]);
    expect(rankOpportunities([{ id: 1, skillMatch: 10 }], { salary: 0, skillMatch: 0, location: 0, learning: 0 })[0].score).toBeNull();
  });

  it("gives equal scores the same rank (1, 1, 3)", () => {
    const result = rankOpportunities([
      { id: 1, skillMatch: 50 },
      { id: 2, skillMatch: 50 },
      { id: 3, skillMatch: 20 },
    ], ONLY_SKILL);
    expect(result.map((entry) => entry.rank)).toEqual([1, 1, 3]);
  });

  it("judges ties on the rounded, displayed score", () => {
    const result = rankOpportunities([
      { id: 1, skillMatch: 50.2 },
      { id: 2, skillMatch: 49.8 },
    ], ONLY_SKILL);
    expect(result.map((entry) => [entry.score, entry.rank])).toEqual([[50, 1], [50, 1]]);
  });

  it("never ranks an entry with missing criteria above or among complete ones", () => {
    const result = rankOpportunities([
      { id: 3, salary: 100, skillMatch: 100 },
      { id: 1, salary: 60, skillMatch: 52, location: 3, learning: 3 },
    ], W);
    // id1: (3*60 + 3*52 + 3*60 + 3*60) / 12 = 58 ; id3 eldeki bilgilerle 100 ama eksik
    expect(result.map((entry) => [entry.id, entry.score, entry.rank, entry.complete])).toEqual([[1, 58, 1, true], [3, 100, null, false]]);
    expect(result[1].missing).toEqual(["location", "learning"]);
  });

  it("sorts incomplete entries by provisional score and never counts weight 0 as missing", () => {
    const items = [
      { id: 1, salary: 50, skillMatch: 10 },
      { id: 2, salary: 100, skillMatch: 90 },
    ];
    const open = rankOpportunities(items, { ...W, location: 0, learning: 0 });
    expect(open.map((entry) => [entry.id, entry.rank, entry.missing])).toEqual([[2, 1, []], [1, 2, []]]);
    const partial = rankOpportunities(items, { ...W, learning: 0 });
    // id2: (3*100 + 3*90) / 6 = 95 ; id1: (3*50 + 3*10) / 6 = 30
    expect(partial.map((entry) => [entry.id, entry.score, entry.rank, entry.missing])).toEqual([[2, 95, null, ["location"]], [1, 30, null, ["location"]]]);
  });

  it("does not mutate its input", () => {
    const items = [{ id: 1, salary: 5 }, { id: 2, salary: 10 }];
    const copy = JSON.parse(JSON.stringify(items));
    rankOpportunities(items, W);
    expect(items).toEqual(copy);
  });
});

describe("ranking preferences", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("round-trips per email and defaults for others", () => {
    const prefs = { weights: { salary: 5, skillMatch: 0, location: 2, learning: 1 }, ratings: { 7: { location: 4 } } };
    saveRankingPrefs("a@x.com", prefs);
    expect(loadRankingPrefs("a@x.com")).toEqual(prefs);
    expect(loadRankingPrefs("b@x.com")).toEqual({ weights: W, ratings: {} });
  });

  it("keeps a valid selection, drops bad ids, caps at 10, and loads old prefs without one", () => {
    saveRankingPrefs("a@x.com", { weights: W, ratings: {}, selected: [] });
    expect(loadRankingPrefs("a@x.com").selected).toEqual([]);
    window.localStorage.setItem("careertracker.ranking.a@x.com", JSON.stringify({ selected: [3, 3, "a", 2.5, -1, 5] }));
    expect(loadRankingPrefs("a@x.com").selected).toEqual([3, 5]);
    window.localStorage.setItem("careertracker.ranking.a@x.com", JSON.stringify({ selected: Array.from({ length: 14 }, (_, i) => i + 1) }));
    expect(loadRankingPrefs("a@x.com").selected).toHaveLength(10);
    window.localStorage.setItem("careertracker.ranking.a@x.com", JSON.stringify({ weights: W, selected: "1,2" }));
    expect("selected" in loadRankingPrefs("a@x.com")).toBe(false);
  });

  it("falls back on broken JSON and out-of-range values", () => {
    window.localStorage.setItem("careertracker.ranking.a@x.com", "{bozuk");
    expect(loadRankingPrefs("a@x.com")).toEqual({ weights: W, ratings: {} });
    window.localStorage.setItem("careertracker.ranking.a@x.com", JSON.stringify({
      weights: { salary: 9, skillMatch: "x", location: 4 },
      ratings: { 1: { location: 0, learning: 6 }, 2: { location: 5 } },
    }));
    expect(loadRankingPrefs("a@x.com")).toEqual({
      weights: { ...W, location: 4 },
      ratings: { 2: { location: 5 } },
    });
  });

  it("never throws when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(loadRankingPrefs("a@x.com")).toEqual({ weights: W, ratings: {} });
    expect(() => saveRankingPrefs("a@x.com", { weights: W, ratings: {} })).not.toThrow();
  });
});

function opp(id, company, salary, status = "Başvuruldu") {
  return { id, company, position: "Geliştirici", salary, status };
}

function makeApi({ opportunities, matches = {}, failMatch = new Set() }) {
  return {
    requestAll: vi.fn(async () => opportunities),
    request: vi.fn(async (path) => {
      const id = Number(path.split("/")[2]);
      if (failMatch.has(id)) throw Object.assign(new Error("x"), { status: 500 });
      return { opportunity_id: id, ...matches[id] };
    }),
  };
}

const PROVISIONAL = /Eldeki bilgilerle/;

const standard = () => makeApi({
  opportunities: [
    opp(1, "Alfa", 60000, "Teklif"),
    opp(2, "Beta", 30000, "Teklif"),
    opp(3, "Gama", 90000, "Başvuruldu"),
    opp(4, "Delta", 99999, "Reddedildi"),
  ],
  matches: {
    1: { required_skill_count: 5, match_percentage: 40 },
    2: { required_skill_count: 2, match_percentage: 100 },
    3: { required_skill_count: 1, match_percentage: 100 },
  },
});

const rows = (container) => [...container.querySelectorAll(".ranking-list > li")].map((li) => li.textContent);

describe("RankingPanel", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it("preselects offers, hides rejected, and keeps entries with missing info unranked", async () => {
    const api = standard();
    const { container } = render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText("Eldeki bilgilerle: 75/100");
    // Beta: maaş 50, uyum 100 -> (3×50 + 3×100) ÷ 6 = 75 ; Alfa: maaş 100, uyum 40 -> 70
    expect(screen.getByText(/Hiçbir fırsatın bilgisi tam değil/)).toBeTruthy();
    expect(container.querySelector("ol")).toBeNull();
    expect(screen.getByRole("heading", { name: "Bilgisi eksik olanlar" })).toBeTruthy();
    const list = rows(container);
    expect(list[0]).toMatch(/^Beta/);
    expect(list[0]).toContain("Eldeki bilgilerle: 75/100");
    expect(list[0]).toContain("Maaş: 50 (30.000)");
    expect(list[0]).not.toContain("Maaş (girilen)");
    expect(list[0]).toContain("Beceri uyumu: 100");
    expect(list[0]).toContain("Konum: bilgi yok");
    expect(list[0]).toContain("Hesap: (3×50 + 3×100) ÷ 6 = 75");
    expect(list[0]).toContain("Eksik: Konum, Öğrenme fırsatı.");
    expect(list[0]).toContain("Konum → yukarıda puan ver; Öğrenme fırsatı → yukarıda puan ver");
    expect(list[1]).toMatch(/^Alfa/);
    expect(list[1]).toContain("Eldeki bilgilerle: 70/100");
    expect(list[1]).toContain("Maaş: 100 (60.000)");
    expect(list.join("")).not.toMatch(/\d\. (Alfa|Beta)/);
    expect(screen.queryByLabelText(/Delta/)).toBeNull();
    expect(screen.getByRole("checkbox", { name: /Alfa/ }).checked).toBe(true);
    expect(screen.getByRole("checkbox", { name: /Gama/ }).checked).toBe(false);
    expect(screen.getByText(/tavsiye değil/)).toBeTruthy();
    expect(screen.getByText(/maaş ÷ seçilenlerin en yükseği; 1-5 puanlar 20-100 olur/)).toBeTruthy();
    expect(api.request.mock.calls.map((call) => call[0]).sort()).toEqual(["/opportunities/1/skill-match", "/opportunities/2/skill-match"]);
  });

  it("ranks complete entries and lists a higher-scoring incomplete one below them", async () => {
    saveRankingPrefs("a@x.com", { weights: W, ratings: { 1: { location: 5, learning: 4 }, 2: { location: 5 } } });
    const { container } = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText("Puan: 80/100");
    // Alfa: (3×100 + 3×40 + 3×100 + 3×80) ÷ 12 = 80 ; Beta: (3×50 + 3×100 + 3×100) ÷ 9 = 83.3 -> 83 ama öğrenme puanı yok
    const ranked = [...container.querySelectorAll("ol > li")].map((li) => li.textContent);
    expect(ranked).toHaveLength(1);
    expect(ranked[0]).toMatch(/^1\. Alfa/);
    expect(ranked[0]).toContain("Hesap: (3×100 + 3×40 + 3×100 + 3×80) ÷ 12 = 80");
    const muted = container.querySelector("ul.ranking-list > li");
    expect(muted.textContent).toMatch(/^Beta/);
    expect(muted.textContent).toContain("Eldeki bilgilerle: 83/100");
    expect(muted.textContent).toContain("Eksik: Öğrenme fırsatı.");
    expect(muted.textContent).toContain("Hesap: (3×50 + 3×100 + 3×100) ÷ 9 = 83");
    expect(screen.queryByText(/Hiçbir fırsatın bilgisi tam değil/)).toBeNull();
  });

  it("never calls a criterion with importance 0 missing", async () => {
    saveRankingPrefs("a@x.com", { weights: { ...W, location: 0, learning: 0 }, ratings: {} });
    const { container } = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText("Puan: 75/100");
    // Beta: (3×50 + 3×100) ÷ 6 = 75 ; Alfa: (3×100 + 3×40) ÷ 6 = 70
    const list = rows(container);
    expect(list[0]).toMatch(/^1\. Beta/);
    expect(list[0]).not.toContain("Eksik");
    expect(list[0]).not.toContain("Konum →");
    expect(list[1]).toMatch(/^2\. Alfa.*Puan: 70\/100/);
    expect(screen.queryByText("Bilgisi eksik olanlar")).toBeNull();
  });

  it("tells how to fill salary and skill match, and a salary-less entry never leads", async () => {
    saveRankingPrefs("a@x.com", { weights: { ...W, location: 0, learning: 0 }, ratings: {} });
    const api = makeApi({
      opportunities: [opp(1, "Alfa", null, "Teklif"), opp(2, "Beta", 30000, "Teklif")],
      matches: { 1: { required_skill_count: 0, match_percentage: 0 }, 2: { required_skill_count: 1, match_percentage: 50 } },
    });
    const { container } = render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText("Puan: 75/100");
    // Beta: (3×100 + 3×50) ÷ 6 = 75
    expect(rows(container)[0]).toMatch(/^1\. Beta/);
    const alfa = rows(container)[1];
    expect(alfa).toContain("Eldeki bilgilerle: hesaplanamadı");
    expect(alfa).toContain("Eksik: Maaş, Beceri uyumu.");
    expect(alfa).toContain("Maaş → Başvurular'da maaş gir");
    expect(alfa).toContain("Beceri uyumu → Profil ve eşleşme'de bu başvuruya beceri ekle");
  });

  it("does not flash an entry as incomplete while skill match is loading", async () => {
    const api = standard();
    api.request.mockImplementation(() => new Promise(() => {}));
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText(/Beceri uyumları yükleniyor/);
    expect(screen.queryByText("Bilgisi eksik olanlar")).toBeNull();
    expect(screen.queryByText(/Eksik:/)).toBeNull();
    expect(screen.queryByText(PROVISIONAL)).toBeNull();
  });

  it("shows a clear currency warning only when two selected entries have salaries", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    const note = await screen.findByRole("note");
    expect(note.textContent).toMatch(/aynı para biriminde ve aynı dönemde/);
    expect(note.textContent).toMatch(/Euro/);
    cleanup();
    const one = makeApi({
      opportunities: [opp(1, "Alfa", 5000, "Teklif"), opp(2, "Beta", null, "Teklif")],
      matches: { 1: { required_skill_count: 1, match_percentage: 50 }, 2: { required_skill_count: 1, match_percentage: 50 } },
    });
    render(<RankingPanel api={one} token="t" email="a@x.com" />);
    await screen.findAllByText(PROVISIONAL);
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("re-ranks immediately and ignores a criterion with importance 0", async () => {
    const { container } = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText("Eldeki bilgilerle: 75/100");
    fireEvent.change(screen.getByLabelText("Beceri uyumu önemi"), { target: { value: "0" } });
    // Alfa: (3×100) ÷ 3 = 100 ; beceri uyumu artık eksik sayılmaz
    expect(rows(container)[0]).toMatch(/^Alfa.*Eldeki bilgilerle: 100\/100/);
    expect(rows(container)[0]).toContain("Hesap: (3×100) ÷ 3 = 100");
    expect(rows(container)[0]).toContain("Eksik: Konum, Öğrenme fırsatı.");
  });

  it("fetches skill match only once per selected opportunity and for new selections", async () => {
    const api = standard();
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText("Eldeki bilgilerle: 75/100");
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    fireEvent.change(screen.getByLabelText("Maaş önemi"), { target: { value: "1" } });
    await waitFor(() => expect(api.request).toHaveBeenCalledTimes(3));
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    expect(api.request).toHaveBeenCalledTimes(3);
  });

  it("uses own ratings, shows 'puan ver' default and saves them", async () => {
    const { container } = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText("Eldeki bilgilerle: 75/100");
    expect(screen.getByLabelText("Alfa Konum puanı").value).toBe("");
    fireEvent.change(screen.getByLabelText("Alfa Konum puanı"), { target: { value: "5" } });
    // Alfa: (3×100 + 3×40 + 3×100) ÷ 9 = 80; öğrenme puanı yok, bu yüzden hâlâ eksik
    await waitFor(() => expect(rows(container)[0]).toMatch(/^Alfa.*Eldeki bilgilerle: 80\/100.*Konum: 100.*\(3×100 \+ 3×40 \+ 3×100\) ÷ 9 = 80/));
    expect(loadRankingPrefs("a@x.com").ratings[1]).toEqual({ location: 5 });
    fireEvent.change(screen.getByLabelText("Alfa Konum puanı"), { target: { value: "" } });
    expect(loadRankingPrefs("a@x.com").ratings[1]).toBeUndefined();
  });

  it("restores saved preferences on reopening", async () => {
    saveRankingPrefs("a@x.com", { weights: { salary: 1, skillMatch: 4, location: 3, learning: 3 }, ratings: { 2: { learning: 2 } } });
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(PROVISIONAL);
    expect(screen.getByLabelText("Beceri uyumu önemi").value).toBe("4");
    expect(screen.getByLabelText("Beta Öğrenme fırsatı puanı").value).toBe("2");
  });

  it("does not overwrite stored preferences with defaults before the email arrives", async () => {
    const stored = { weights: { salary: 1, skillMatch: 2, location: 3, learning: 4 }, ratings: {} };
    saveRankingPrefs("a@x.com", stored);
    const api = standard();
    const { rerender } = render(<RankingPanel api={api} token="t" email={undefined} />);
    await screen.findAllByText(PROVISIONAL);
    expect(loadRankingPrefs("a@x.com")).toEqual(stored);
    rerender(<RankingPanel api={api} token="t" email="a@x.com" />);
    await waitFor(() => expect(screen.getByLabelText("Maaş önemi").value).toBe("1"));
    expect(loadRankingPrefs("a@x.com")).toEqual(stored);
  });

  it("shows 'bilgi yok' with a retry when skill match fails, others keep working", async () => {
    const api = standard();
    const failing = new Set([1]);
    api.request.mockImplementation(async (path) => {
      const id = Number(path.split("/")[2]);
      if (failing.has(id)) throw Object.assign(new Error("x"), { status: 500 });
      return { opportunity_id: id, required_skill_count: 2, match_percentage: 100 };
    });
    const { container } = render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText(/Alfa için beceri uyumu alınamadı/);
    const alfa = rows(container).find((text) => text.includes("Alfa"));
    expect(alfa).toContain("Beceri uyumu: alınamadı");
    expect(alfa).not.toContain("Beceri uyumu →");
    expect(alfa).not.toMatch(/Eksik:[^.]*Beceri/);
    expect(alfa).toContain("Beceri uyumu alınamadı; yukarıdaki tekrar dene");
    expect(rows(container).find((text) => text.includes("Beta"))).toContain("Beceri uyumu: 100");
    failing.clear();
    fireEvent.click(screen.getByRole("button", { name: /Alfa beceri uyumunu tekrar dene/ }));
    await waitFor(() => expect(screen.queryByText(/Alfa için beceri uyumu alınamadı/)).toBeNull());
    await waitFor(() => expect(rows(container).find((text) => text.includes("Alfa"))).toContain("Beceri uyumu: 100"));
    expect(rows(container).find((text) => text.includes("Alfa"))).not.toContain("tekrar dene düğmesini");
  });

  it("treats zero required skills as unknown, not 0%", async () => {
    const api = makeApi({
      opportunities: [opp(1, "Alfa", 10, "Teklif"), opp(2, "Beta", 20, "Teklif")],
      matches: { 1: { required_skill_count: 0, match_percentage: 0 }, 2: { required_skill_count: 1, match_percentage: 50 } },
    });
    const { container } = render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await waitFor(() => expect(rows(container).find((text) => text.includes("Alfa"))).toContain("Beceri uyumu: bilgi yok"));
  });

  it("explains when fewer than two are selected", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(PROVISIONAL);
    fireEvent.click(screen.getByRole("checkbox", { name: /Alfa/ }));
    expect(screen.getByText(/en az iki fırsat seç/)).toBeTruthy();
    expect(screen.queryByText(PROVISIONAL)).toBeNull();
  });

  it("explains when all importances are 0", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(PROVISIONAL);
    for (const label of ["Maaş", "Beceri uyumu", "Konum", "Öğrenme fırsatı"]) {
      fireEvent.change(screen.getByLabelText(`${label} önemi`), { target: { value: "0" } });
    }
    expect(screen.getByText(/Bütün önemler 0/)).toBeTruthy();
    expect(screen.queryByText(PROVISIONAL)).toBeNull();
  });

  it("shows an explanation instead of a score when no data exists", async () => {
    const api = makeApi({
      opportunities: [opp(1, "Alfa", null, "Teklif"), opp(2, "Beta", 0, "Teklif")],
      matches: { 1: { required_skill_count: 0, match_percentage: 0 }, 2: { required_skill_count: 0, match_percentage: 0 } },
    });
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await waitFor(() => expect(screen.getAllByText("Eldeki bilgilerle: hesaplanamadı")).toHaveLength(2));
  });

  it("limits the selection to 10 and filters only when there are more than 10", async () => {
    const many = Array.from({ length: 12 }, (_, index) => opp(index + 1, `Şirket${index + 1}`, 100, "Teklif"));
    const api = makeApi({ opportunities: many, matches: {} });
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText(/Karşılaştırılacak fırsatlar \(10\/10\)/);
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes.filter((box) => box.checked)).toHaveLength(10);
    expect(boxes.filter((box) => box.disabled)).toHaveLength(2);
    expect(screen.getByText(/En fazla 10 fırsat/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Fırsat ara"), { target: { value: "şirket12" } });
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
  });

  it("has no filter for 10 or fewer opportunities", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(PROVISIONAL);
    expect(screen.queryByLabelText("Fırsat ara")).toBeNull();
  });

  it("shows empty state, load error with retry, and stays silent on 401", async () => {
    const empty = makeApi({ opportunities: [opp(1, "Delta", 1, "Reddedildi")] });
    const first = render(<RankingPanel api={empty} token="t" email="a@x.com" />);
    await screen.findByText(/önce reddedilmemiş fırsat ekle/);
    first.unmount();

    const failing = makeApi({ opportunities: [] });
    failing.requestAll.mockRejectedValueOnce(Object.assign(new Error("x"), { status: 500 }));
    failing.requestAll.mockResolvedValueOnce([opp(1, "Alfa", 1, "Teklif"), opp(2, "Beta", 2, "Teklif")]);
    const second = render(<RankingPanel api={failing} token="t" email="a@x.com" />);
    await screen.findByText(/Fırsatlar yüklenemedi/);
    fireEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    await screen.findByText(/Karşılaştırılacak fırsatlar/);
    second.unmount();

    const unauthorized = makeApi({ opportunities: [] });
    unauthorized.requestAll.mockRejectedValue(Object.assign(new Error("x"), { status: 401 }));
    render(<RankingPanel api={unauthorized} token="t" email="a@x.com" />);
    await waitFor(() => expect(screen.queryByText(/yükleniyor/)).toBeNull());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ignores skill-match responses that arrive after unmount", async () => {
    const api = standard();
    let resolve;
    api.request.mockImplementation(() => new Promise((done) => { resolve = done; }));
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await waitFor(() => expect(api.request).toHaveBeenCalled());
    unmount();
    resolve({ required_skill_count: 1, match_percentage: 10 });
    await Promise.resolve();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });

  it("fills the first screen up to three entries when fewer than two offers exist", async () => {
    const api = makeApi({
      opportunities: [opp(1, "Alfa", 1, "Başvuruldu"), opp(2, "Beta", 1, "Teklif"), opp(3, "Gama", 1, "Başvuruldu"), opp(4, "Delta", 1, "Başvuruldu")],
    });
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText(/Karşılaştırılacak fırsatlar \(3\/10\)/);
    const checked = screen.getAllByRole("checkbox").filter((box) => box.checked).map((box) => box.closest("label").textContent);
    expect(checked.map((text) => text.split(" ")[0])).toEqual(["Alfa", "Beta", "Gama"]);
  });

  it("remembers the selection per email, including an empty one made on purpose", async () => {
    const first = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText("Eldeki bilgilerle: 75/100");
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    expect(loadRankingPrefs("a@x.com").selected).toEqual([1, 2, 3]);
    first.unmount();
    const second = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText(/Karşılaştırılacak fırsatlar \(3\/10\)/);
    expect(screen.getByRole("checkbox", { name: /Gama/ }).checked).toBe(true);
    for (const name of [/Alfa/, /Beta/, /Gama/]) fireEvent.click(screen.getByRole("checkbox", { name }));
    expect(loadRankingPrefs("a@x.com").selected).toEqual([]);
    second.unmount();
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText(/Karşılaştırılacak fırsatlar \(0\/10\)/);
    expect(screen.getAllByRole("checkbox").some((box) => box.checked)).toBe(false);
  });

  it("ignores stored ids that are rejected or no longer in the list", async () => {
    saveRankingPrefs("a@x.com", { weights: W, ratings: {}, selected: [3, 4, 99] });
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText(/Karşılaştırılacak fırsatlar \(1\/10\)/);
    expect(screen.getByRole("checkbox", { name: /Gama/ }).checked).toBe(true);
    expect(screen.getByRole("checkbox", { name: /Alfa/ }).checked).toBe(false);
  });

  it("keeps the section labelled but hides the duplicate visible heading", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(PROVISIONAL);
    expect(screen.getByRole("region", { name: "Başvuru sıralama" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Başvuru sıralama" }).className).toContain("visually-hidden");
  });

  it("marks the result list as a polite live region", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    const heading = await screen.findByRole("heading", { name: "Sıralama" });
    await waitFor(() => expect(within(heading.parentElement).getAllByRole("listitem").length).toBeGreaterThan(0));
    expect(heading.parentElement.getAttribute("aria-live")).toBe("polite");
  });
});
