import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "../../extension/transfer.js";
import App from "./App.jsx";
import { clearJobTextFromUrl, readJobTextFromUrl } from "./jobTextImport.js";

const transfer = globalThis.CareerTrackerTransfer;
const SAMPLE = "Yazılım Geliştirici: ç ğ ı İ ö ş ü\nSatır 2 %100 & #etiket + 😀";

function jsonResponse(status, body) {
  return { status, ok: status >= 200 && status < 300, json: async () => body };
}

function openWithText(text, path = "/") {
  const hash = new URL(transfer.buildUrl("http://localhost", text)).hash;
  window.history.replaceState(null, "", path + hash);
}

describe("ilan metni adresten okuma", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("eklentinin ürettiği adresten aynı metni okur", () => {
    openWithText(SAMPLE);
    expect(readJobTextFromUrl()).toBe(SAMPLE);
  });

  it("eksik, boş ve bozuk adreste null döner ve hata fırlatmaz", () => {
    for (const hash of ["", "#", "#ilan-metni=", "#ilan-metni=%20%0A", "#ilan-metni=%E0%A4%A", "#baska=1"]) {
      window.history.replaceState(null, "", "/" + hash);
      expect(readJobTextFromUrl()).toBeNull();
    }
  });

  it("temizleyince yol ve sorgu kalır, # kısmı gider", () => {
    openWithText(SAMPLE, "/sayfa?a=1");
    clearJobTextFromUrl();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe("/sayfa?a=1");
  });

  it("ilgisiz # kısmına dokunmaz", () => {
    const hash = "#sifre-sifirla=" + "a".repeat(30);
    window.history.replaceState(null, "", "/" + hash);
    clearJobTextFromUrl();
    expect(window.location.hash).toBe(hash);
  });
});

describe("uygulama aktarılan metinle açılır", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
    localStorage.clear();
  });

  function stubApi() {
    const fetchMock = vi.fn(async (url) => {
      if (url.endsWith("/auth/token")) return jsonResponse(200, { access_token: "t" });
      if (url.endsWith("/auth/refresh")) return jsonResponse(200, { access_token: "restored-token" });
      if (url.endsWith("/auth/me")) return jsonResponse(200, { email: "test@example.com" });
      if (url.includes("/skills")) return jsonResponse(200, []);
      return jsonResponse(200, {});
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("oturum açıkken analiz ekranında dolu kutu gösterir, adresi siler, analiz başlatmaz", async () => {
    sessionStorage.setItem("careertracker_token", "temporary-test-token");
    const fetchMock = stubApi();
    openWithText(SAMPLE);
    render(<App />);

    const box = await screen.findByLabelText("İlan metni");
    expect(box.value).toBe(SAMPLE);
    await waitFor(() => expect(window.location.hash).toBe(""));
    expect(fetchMock.mock.calls.some(([url]) => url.includes("/job-analysis"))).toBe(false);
  });

  it("oturum kapalıyken giriş sonrası metin kutuda durur", async () => {
    stubApi();
    openWithText(SAMPLE);
    render(<App />);

    fireEvent.change(screen.getByLabelText("E-posta"), { target: { value: "p@example.com" } });
    fireEvent.change(screen.getByLabelText("Şifre"), { target: { value: "StrongPass123" } });
    fireEvent.click(screen.getByRole("button", { name: "Giriş yap" }));

    expect((await screen.findByLabelText("İlan metni")).value).toBe(SAMPLE);
  });

  it("çerezden sessizce geri yüklenen oturumda da metin durur", async () => {
    localStorage.setItem("careertracker_session", "1");
    const fetchMock = stubApi();
    openWithText(SAMPLE);
    render(<App />);

    expect((await screen.findByLabelText("İlan metni")).value).toBe(SAMPLE);
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith("/auth/refresh"))).toBe(true);
    expect(fetchMock.mock.calls.some(([url]) => url.includes("/job-analysis"))).toBe(false);
  });
});

describe("eklenti boyut denetimi", () => {
  // İstek gövdesi {"text":"..."}: 11 bayt sarmalayıcı + metin.
  const overhead = new TextEncoder().encode(JSON.stringify({ text: "" })).length;

  it("tam 100000 baytlık isteği kabul eder, 100001'i reddeder", () => {
    expect(transfer.findProblem("a".repeat(100_000 - overhead))).toBeNull();
    expect(transfer.findProblem("a".repeat(100_001 - overhead))).toBe("too_large");
  });

  it("Türkçe harfler 2 bayt sayılır", () => {
    const fits = Math.floor((100_000 - overhead) / 2);
    expect(transfer.findProblem("ç".repeat(fits))).toBeNull();
    expect(transfer.findProblem("ç".repeat(fits + 1))).toBe("too_large");
  });

  it("yalnızca boşluk olan metin boş sayılır", () => {
    expect(transfer.findProblem(" \n\t ")).toBe("empty");
  });
});
