import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "./App.jsx";
import CvComparison from "./CvComparison.jsx";
import { clearSavedCv, groupSkills, loadSavedCv, saveCv } from "./cvComparison.js";
import { ApiError } from "./api.js";

const skill = (id, name, section = "unspecified", profile = "missing") => ({
  skill_id: id,
  name,
  profile_status: profile,
  occurrences: [{ line_number: 1, matched_text: name, section }],
});

const job = {
  skills: [
    skill(1, "Python", "preferred", "in_profile"),
    skill(2, "Docker", "required"),
    skill(3, "Git", "unspecified", "in_profile"),
    skill(4, "AWS", "required"),
    skill(5, "Redis"),
  ],
};
const cvResponse = { skills: [{ skill_id: 1, name: "Python" }, { skill_id: 99, name: "Başka" }] };

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

function setup({ jobAnalysis = job, request, email = "a@b.com" } = {}) {
  const api = { request: request || vi.fn(async () => cvResponse) };
  const view = render(<CvComparison jobAnalysis={jobAnalysis} api={api} token="t" email={email} />);
  return { api, ...view };
}

const type = (value) => fireEvent.change(screen.getByLabelText("CV metnin"), { target: { value } });
const compare = () => fireEvent.click(screen.getByRole("button", { name: "CV'mle karşılaştır" }));
const group = (title) => screen.getByRole("region", { name: new RegExp(`^${title}`) });
const names = (region) => within(region).getAllByRole("listitem").map((li) => li.querySelector("strong").textContent);

describe("groupSkills", () => {
  it("puts every job skill in exactly one group, matched by skill id", () => {
    const groups = groupSkills(job.skills, cvResponse.skills);
    expect(groups.inCv.map((s) => s.name)).toEqual(["Python"]);
    expect(groups.profileOnly.map((s) => s.name)).toEqual(["Git"]);
    expect(groups.missing.map((s) => s.name)).toEqual(["AWS", "Docker", "Redis"]);
  });

  it("orders required, then preferred, then the rest, alphabetically in Turkish", () => {
    const skills = [skill(1, "Zeta"), skill(2, "İstio", "preferred"), skill(3, "Ibm", "preferred"), skill(4, "Çelik", "required"), skill(5, "Alfa")];
    expect(groupSkills(skills, []).missing.map((s) => s.name)).toEqual(["Çelik", "Ibm", "İstio", "Alfa", "Zeta"]);
  });
});

describe("saved CV storage", () => {
  it("returns the text only for the same email", () => {
    expect(saveCv("a@b.com", "cv")).toBe(true);
    expect(loadSavedCv("a@b.com")).toBe("cv");
    expect(loadSavedCv("x@y.com")).toBe("");
    expect(loadSavedCv("")).toBe("");
    clearSavedCv();
    expect(loadSavedCv("a@b.com")).toBe("");
  });

  it("never throws on broken data or blocked storage", () => {
    window.localStorage.setItem("careertracker.savedCv", "{bozuk");
    expect(loadSavedCv("a@b.com")).toBe("");
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(saveCv("a@b.com", "cv")).toBe(false);
    spy.mockRestore();
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(loadSavedCv("a@b.com")).toBe("");
    get.mockRestore();
  });
});

describe("CvComparison", () => {
  it("shows three groups with counts, required marks and no percentage", async () => {
    const { api } = setup();
    type("Python bilirim");
    compare();

    expect(await screen.findByRole("heading", { name: "CV'nde var (1)" })).toBeTruthy();
    expect(api.request).toHaveBeenCalledWith("/job-analysis", { method: "POST", token: "t", body: JSON.stringify({ text: "Python bilirim" }) });
    expect(names(group("Profilinde var, CV'nde yok"))).toEqual(["Git"]);
    const missing = group("CV'nde de profilinde de yok");
    expect(names(missing)).toEqual(["AWS", "Docker", "Redis"]);
    expect(within(missing).getAllByText("zorunlu")).toHaveLength(2);
    expect(within(missing).getByText(/CV'ne yazma/)).toBeTruthy();
    expect(within(group("Profilinde var, CV'nde yok")).getByText(/Doğruysa ve ilanla ilgiliyse CV'ne ekle/)).toBeTruthy();
    expect(screen.getByText(/uygunluk veya başarı ölçüsü değildir/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/%/);
    expect(screen.getByText(/sunucuda saklanmaz/)).toBeTruthy();
  });

  it("explains when the job has no recognised skill, without a form", () => {
    const { api } = setup({ jobAnalysis: { skills: [] } });
    expect(screen.getByText(/karşılaştıramıyoruz/)).toBeTruthy();
    expect(screen.queryByLabelText("CV metnin")).toBeNull();
    expect(api.request).not.toHaveBeenCalled();
  });

  it("explains when the CV has no recognised skill but still shows groups", async () => {
    setup({ request: vi.fn(async () => ({ skills: [] })) });
    type("merhaba");
    compare();

    expect(await screen.findByText(/CV metninde katalogda tanınan beceri bulunamadı/)).toBeTruthy();
    expect(names(group("CV'nde de profilinde de yok"))).toHaveLength(3);
    expect(within(group("CV'nde var")).getByText(/hiçbir beceri CV'nde geçmiyor/)).toBeTruthy();
  });

  it("clears the comparison but keeps the CV text when the job changes", async () => {
    const { rerender, api } = setup();
    type("Python");
    compare();
    await screen.findByRole("heading", { name: "CV'nde var (1)" });

    rerender(<CvComparison jobAnalysis={{ skills: [skill(7, "Go")] }} api={api} token="t" email="a@b.com" />);

    expect(screen.queryByRole("heading", { name: /CV'nde var/ })).toBeNull();
    expect(screen.getByLabelText("CV metnin").value).toBe("Python");
  });

  it("ignores a response that arrives after the job changed", async () => {
    let resolve;
    const request = vi.fn(() => new Promise((r) => { resolve = r; }));
    const { rerender, api } = setup({ request });
    type("Python");
    compare();
    rerender(<CvComparison jobAnalysis={{ skills: [skill(7, "Go")] }} api={api} token="t" email="a@b.com" />);
    await act(async () => resolve(cvResponse));

    expect(screen.queryByRole("heading", { name: /CV'nde var/ })).toBeNull();
    expect(screen.getByRole("button", { name: "CV'mle karşılaştır" }).disabled).toBe(false);
  });

  it("stores nothing unless remember is checked", async () => {
    setup();
    type("Python");
    compare();
    await screen.findByRole("heading", { name: "CV'nde var (1)" });
    expect(window.localStorage.length).toBe(0);
  });

  it("saves when checked, and unchecking removes it at once", async () => {
    setup();
    type("Python");
    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    compare();
    await screen.findByRole("heading", { name: "CV'nde var (1)" });
    expect(loadSavedCv("a@b.com")).toBe("Python");

    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    expect(loadSavedCv("a@b.com")).toBe("");
    expect(window.localStorage.length).toBe(0);
  });

  it("loads the saved CV, checked, even when the email arrives late", () => {
    saveCv("a@b.com", "kayıtlı cv");
    const { rerender, api } = setup({ email: null });
    expect(screen.getByLabelText("CV metnin").value).toBe("");

    rerender(<CvComparison jobAnalysis={job} api={api} token="t" email="a@b.com" />);
    expect(screen.getByLabelText("CV metnin").value).toBe("kayıtlı cv");
    expect(screen.getByLabelText("Bu tarayıcıda hatırla").checked).toBe(true);
  });

  it("does not overwrite text the user already typed, nor show another user's CV", () => {
    saveCv("a@b.com", "kayıtlı cv");
    const first = setup({ email: null });
    type("yeni yazdım");
    first.rerender(<CvComparison jobAnalysis={job} api={first.api} token="t" email="a@b.com" />);
    expect(screen.getByLabelText("CV metnin").value).toBe("yeni yazdım");
    cleanup();

    setup({ email: "baska@b.com" });
    expect(screen.getByLabelText("CV metnin").value).toBe("");
    expect(screen.getByLabelText("Bu tarayıcıda hatırla").checked).toBe(false);
  });

  it("says so when saving fails but still shows the comparison", async () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    setup();
    type("Python");
    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    compare();

    expect((await screen.findByRole("alert")).textContent).toMatch(/saklanamadı/);
    expect(await screen.findByRole("heading", { name: "CV'nde var (1)" })).toBeTruthy();
    spy.mockRestore();
  });

  it.each([
    [new ApiError(413, "job_text_too_large"), /100 KB/],
    [new ApiError(429, null, "20"), /20 saniye sonra/],
    [new ApiError(500), /karşılaştırılamadı/],
  ])("shows an alert for %#", async (error, pattern) => {
    setup({ request: vi.fn(async () => { throw error; }) });
    type("Python");
    compare();

    expect((await screen.findByRole("alert")).textContent).toMatch(pattern);
    expect(screen.getByLabelText("CV metnin").value).toBe("Python");
  });

  it("offers retry after a failure and stays silent on 401", async () => {
    const request = vi.fn()
      .mockRejectedValueOnce(new ApiError(500))
      .mockResolvedValueOnce(cvResponse)
      .mockRejectedValueOnce(new ApiError(401));
    setup({ request });
    type("Python");
    compare();
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    await screen.findByRole("heading", { name: "CV'nde var (1)" });

    compare();
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.getByRole("button", { name: "CV'mle karşılaştır" }).disabled).toBe(false));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("App içinde CV karşılaştırma", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("yeni ilan analiz edilince CV metni kalır, çıkışta saklanan CV silinir", async () => {
    sessionStorage.setItem("careertracker_token", "temporary-test-token");
    const analysis = { role: null, metadata: {}, skills: job.skills, unrecognized_terms: [], profile_match: null };
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      const body = url.endsWith("/auth/me") ? { email: "a@b.com" } : url.endsWith("/job-analysis") ? analysis : [];
      return { status: 200, ok: true, json: async () => body };
    }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /İlan analizi/ }));

    const analyze = async (text) => {
      fireEvent.change(await screen.findByLabelText("İlan metni"), { target: { value: text } });
      fireEvent.click(screen.getByRole("button", { name: "Metni analiz et" }));
      await screen.findByLabelText("CV metnin");
    };
    await analyze("birinci ilan");
    type("CV'm: Python");
    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    compare();
    await screen.findByRole("region", { name: /^CV'nde var/ });
    expect(loadSavedCv("a@b.com")).toBe("CV'm: Python");
    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    expect(loadSavedCv("a@b.com")).toBe("");

    await analyze("ikinci ilan");
    expect(screen.getByLabelText("CV metnin").value).toBe("CV'm: Python");
    expect(screen.queryByRole("region", { name: /^CV'nde var/ })).toBeNull();

    saveCv("a@b.com", "CV'm: Python");
    fireEvent.click(screen.getByRole("button", { name: "Çıkış yap" }));
    await waitFor(() => expect(loadSavedCv("a@b.com")).toBe(""));
    sessionStorage.clear();
  });

  it("menü değişince CV metni kalır; başka sekmede çıkış yapılınca bu sekme de kapanır ve CV geri yazılmaz", async () => {
    sessionStorage.setItem("careertracker_token", "temporary-test-token");
    localStorage.setItem("careertracker_session", "1");
    const analysis = { role: null, metadata: {}, skills: job.skills, unrecognized_terms: [], profile_match: null };
    let analyses = 0;
    let finishCv;
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      const reply = (body) => ({ status: 200, ok: true, json: async () => body });
      if (url.endsWith("/auth/me")) return reply({ email: "a@b.com" });
      if (!url.endsWith("/job-analysis")) return reply([]);
      analyses += 1;
      if (analyses === 2) await new Promise((resolve) => { finishCv = resolve; });
      return reply(analysis);
    }));
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /İlan analizi/ }));
    fireEvent.change(await screen.findByLabelText("İlan metni"), { target: { value: "ilan" } });
    fireEvent.click(screen.getByRole("button", { name: "Metni analiz et" }));
    await screen.findByLabelText("CV metnin");
    type("CV'm");
    fireEvent.click(screen.getByRole("button", { name: /Hesap ayarları/ }));
    fireEvent.click(screen.getByRole("button", { name: /İlan analizi/ }));
    expect(screen.getByLabelText("CV metnin").value).toBe("CV'm");

    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    compare();
    await waitFor(() => expect(finishCv).toBeTruthy());
    localStorage.removeItem("careertracker_session");
    act(() => { window.dispatchEvent(new StorageEvent("storage", { key: "careertracker_session", newValue: null })); });
    expect(screen.getByRole("button", { name: "Giriş yap" })).toBeTruthy();
    await act(async () => { finishCv(); });
    expect(loadSavedCv("a@b.com")).toBe("");
    sessionStorage.clear();
  });
});

describe("kullanıcı denemesinde bulunan CV hataları", () => {
  it("reddedilen CV saklanmaz; metin değişince hata kalkar", async () => {
    const request = vi.fn(async () => { throw new ApiError(413, "job_text_too_large"); });
    setup({ request });
    type("çok uzun");
    fireEvent.click(screen.getByLabelText("Bu tarayıcıda hatırla"));
    compare();
    expect((await screen.findByRole("alert")).textContent).toContain("100 KB");
    expect(loadSavedCv("a@b.com")).toBe("");
    type("kısa");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "CV'mle karşılaştır" })).toBeTruthy();
  });
});
