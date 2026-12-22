import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import RankingPanel from "./RankingPanel.jsx";
import { loadRankingPrefs, rankOpportunities, saveRankingPrefs } from "./ranking.js";

const W = { salary: 3, skillMatch: 3, location: 3, learning: 3 };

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
      { id: 2, skillMatch: 10 },
    ], W);
    expect(result.map((entry) => [entry.id, entry.score, entry.rank])).toEqual([[2, 10, 1], [1, null, null]]);
    expect(rankOpportunities([{ id: 1, skillMatch: 10 }], { salary: 0, skillMatch: 0, location: 0, learning: 0 })[0].score).toBeNull();
  });

  it("gives equal scores the same rank (1, 1, 3)", () => {
    const result = rankOpportunities([
      { id: 1, skillMatch: 50 },
      { id: 2, skillMatch: 50 },
      { id: 3, skillMatch: 20 },
    ], W);
    expect(result.map((entry) => entry.rank)).toEqual([1, 1, 3]);
  });

  it("judges ties on the rounded, displayed score", () => {
    const result = rankOpportunities([
      { id: 1, skillMatch: 50.2 },
      { id: 2, skillMatch: 49.8 },
    ], W);
    expect(result.map((entry) => [entry.score, entry.rank])).toEqual([[50, 1], [50, 1]]);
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

const rows = (container) => [...container.querySelectorAll("ol > li")].map((li) => li.textContent);

describe("RankingPanel", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => cleanup());

  it("preselects offers, hides rejected, ranks by hand-computable scores", async () => {
    const api = standard();
    const { container } = render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText(/Puan: 75\/100/);
    // Alfa: maaş 100, uyum 40 -> 70 ; Beta: maaş 50, uyum 100 -> 75
    const list = rows(container);
    expect(list[0]).toMatch(/^1\. Beta/);
    expect(list[0]).toContain("Puan: 75/100");
    expect(list[0]).toContain("Maaş: 50");
    expect(list[0]).toContain("Beceri uyumu: 100");
    expect(list[0]).toContain("Konum: bilgi yok");
    expect(list[0]).toContain("2/4 ölçütle hesaplandı");
    expect(list[1]).toMatch(/^2\. Alfa/);
    expect(list[1]).toContain("Puan: 70/100");
    expect(screen.queryByLabelText(/Delta/)).toBeNull();
    expect(screen.getByRole("checkbox", { name: /Alfa/ }).checked).toBe(true);
    expect(screen.getByRole("checkbox", { name: /Gama/ }).checked).toBe(false);
    expect(screen.getByText(/aynı para biriminde/)).toBeTruthy();
    expect(screen.getByText(/tavsiye değil/)).toBeTruthy();
    expect(api.request.mock.calls.map((call) => call[0]).sort()).toEqual(["/opportunities/1/skill-match", "/opportunities/2/skill-match"]);
  });

  it("re-ranks immediately and ignores a criterion with importance 0", async () => {
    const { container } = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText(/Puan: 75\/100/);
    fireEvent.change(screen.getByLabelText("Beceri uyumu önemi"), { target: { value: "0" } });
    expect(rows(container)[0]).toMatch(/^1\. Alfa.*Puan: 100\/100/);
    expect(rows(container)[0]).toContain("1/4 ölçütle hesaplandı");
  });

  it("fetches skill match only once per selected opportunity and for new selections", async () => {
    const api = standard();
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await screen.findByText(/Puan: 75\/100/);
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    fireEvent.change(screen.getByLabelText("Maaş önemi"), { target: { value: "1" } });
    await waitFor(() => expect(api.request).toHaveBeenCalledTimes(3));
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Gama/ }));
    expect(api.request).toHaveBeenCalledTimes(3);
  });

  it("uses own ratings, shows 'puan ver' default and saves them", async () => {
    const { container } = render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findByText(/Puan: 75\/100/);
    expect(screen.getByLabelText("Alfa Konum puanı").value).toBe("");
    fireEvent.change(screen.getByLabelText("Alfa Konum puanı"), { target: { value: "5" } });
    // Alfa: (100 + 40 + 100)/3 = 80
    await waitFor(() => expect(rows(container)[0]).toMatch(/^1\. Alfa.*Puan: 80\/100.*Konum: 100.*3\/4/));
    expect(loadRankingPrefs("a@x.com").ratings[1]).toEqual({ location: 5 });
    fireEvent.change(screen.getByLabelText("Alfa Konum puanı"), { target: { value: "" } });
    expect(loadRankingPrefs("a@x.com").ratings[1]).toBeUndefined();
  });

  it("restores saved preferences on reopening", async () => {
    saveRankingPrefs("a@x.com", { weights: { salary: 1, skillMatch: 4, location: 3, learning: 3 }, ratings: { 2: { learning: 2 } } });
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(/Puan:/);
    expect(screen.getByLabelText("Beceri uyumu önemi").value).toBe("4");
    expect(screen.getByLabelText("Beta Öğrenme fırsatı puanı").value).toBe("2");
  });

  it("does not overwrite stored preferences with defaults before the email arrives", async () => {
    const stored = { weights: { salary: 1, skillMatch: 2, location: 3, learning: 4 }, ratings: {} };
    saveRankingPrefs("a@x.com", stored);
    const api = standard();
    const { rerender } = render(<RankingPanel api={api} token="t" email={undefined} />);
    await screen.findAllByText(/Puan:/);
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
    expect(alfa).toContain("Beceri uyumu: bilgi yok");
    expect(alfa).toContain("1/4 ölçütle hesaplandı");
    expect(rows(container).find((text) => text.includes("Beta"))).toContain("Beceri uyumu: 100");
    expect(screen.getByText(/farklı ölçütlerle hesaplandı/)).toBeTruthy();
    failing.clear();
    fireEvent.click(screen.getByRole("button", { name: /Alfa beceri uyumunu tekrar dene/ }));
    await waitFor(() => expect(screen.queryByText(/Alfa için beceri uyumu alınamadı/)).toBeNull());
    await waitFor(() => expect(rows(container).find((text) => text.includes("Alfa"))).toContain("Beceri uyumu: 100"));
    expect(screen.queryByText(/farklı ölçütlerle hesaplandı/)).toBeNull();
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
    await screen.findAllByText(/Puan:/);
    fireEvent.click(screen.getByRole("checkbox", { name: /Alfa/ }));
    expect(screen.getByText(/en az iki fırsat seç/)).toBeTruthy();
    expect(screen.queryByText(/Puan:/)).toBeNull();
  });

  it("explains when all importances are 0", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    await screen.findAllByText(/Puan:/);
    for (const label of ["Maaş", "Beceri uyumu", "Konum", "Öğrenme fırsatı"]) {
      fireEvent.change(screen.getByLabelText(`${label} önemi`), { target: { value: "0" } });
    }
    expect(screen.getByText(/Bütün önemler 0/)).toBeTruthy();
    expect(screen.queryByText(/Puan:/)).toBeNull();
  });

  it("shows an explanation instead of a score when no data exists", async () => {
    const api = makeApi({
      opportunities: [opp(1, "Alfa", null, "Teklif"), opp(2, "Beta", 0, "Teklif")],
      matches: { 1: { required_skill_count: 0, match_percentage: 0 }, 2: { required_skill_count: 0, match_percentage: 0 } },
    });
    render(<RankingPanel api={api} token="t" email="a@x.com" />);
    await waitFor(() => expect(screen.getAllByText(/Puan hesaplanamadı/)).toHaveLength(2));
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
    await screen.findAllByText(/Puan:/);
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

  it("marks the result list as a polite live region", async () => {
    render(<RankingPanel api={standard()} token="t" email="a@x.com" />);
    const heading = await screen.findByRole("heading", { name: "Sıralama" });
    expect(within(heading.parentElement).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(heading.parentElement.getAttribute("aria-live")).toBe("polite");
  });
});
