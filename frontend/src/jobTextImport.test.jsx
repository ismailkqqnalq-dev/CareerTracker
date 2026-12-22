import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "../../extension/transfer.js";
import App from "./App.jsx";
import { clearJobTextFromUrl, readJobLinkFromUrl, readJobTextFromUrl } from "./jobTextImport.js";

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

describe("ilan adresi adresten okuma", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));
  const enc = encodeURIComponent;
  const setHash = (hash) => window.history.replaceState(null, "", "/" + hash);

  it("adresi okur; metin adresten etkilenmez", () => {
    openWithText(SAMPLE);
    window.history.replaceState(null, "", "/" + window.location.hash + "&ilan-adresi=" + enc("https://ornek.com/ilan?id=5&x=1"));
    expect(readJobLinkFromUrl()).toBe("https://ornek.com/ilan?id=5&x=1");
    expect(readJobTextFromUrl()).toBe(SAMPLE);
  });

  it("eski biçimde adres boştur, metin aynen okunur", () => {
    openWithText(SAMPLE);
    expect(readJobLinkFromUrl()).toBe("");
    expect(readJobTextFromUrl()).toBe(SAMPLE);
  });

  it("metnin içindeki &ilan-adresi= kodlu olduğu için karışmaz", () => {
    const text = "a &ilan-adresi=https://kotu.example/ b";
    const url = transfer.buildUrl("http://localhost", text, "https://ornek.com/x");
    setHash(new URL(url).hash);
    expect(readJobTextFromUrl()).toBe(text);
    expect(readJobLinkFromUrl()).toBe("https://ornek.com/x");
    openWithText(text);
    expect(readJobLinkFromUrl()).toBe("");
  });

  it("güvenli olmayan veya bozuk adresi reddeder", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "ftp://a.com/", "//a.com", "not a url", ""]) {
      setHash("#ilan-metni=abc&ilan-adresi=" + enc(bad));
      expect(readJobLinkFromUrl()).toBe("");
    }
    setHash("#ilan-metni=abc&ilan-adresi=%E0%A4%A");
    expect(readJobLinkFromUrl()).toBe("");
    expect(readJobTextFromUrl()).toBe("abc");
  });

  it("2000 karakterden uzun adresi reddeder, sınırdakini kabul eder", () => {
    const ok = "https://a.com/" + "x".repeat(2000 - "https://a.com/".length);
    setHash("#ilan-metni=abc&ilan-adresi=" + enc(ok));
    expect(readJobLinkFromUrl()).toBe(ok);
    setHash("#ilan-metni=abc&ilan-adresi=" + enc(ok + "x"));
    expect(readJobLinkFromUrl()).toBe("");
  });

  it("hash silinmeden önce okunur, silinince boş döner", () => {
    setHash("#ilan-metni=abc&ilan-adresi=" + enc("https://a.com/p"));
    expect(readJobLinkFromUrl()).toBe("https://a.com/p");
    clearJobTextFromUrl();
    expect(window.location.hash).toBe("");
    expect(readJobLinkFromUrl()).toBe("");
  });

  it("eklenti adresi temizler: # ve kullanıcı bilgisi atılır, http/https dışı eklenmez", () => {
    const withLink = transfer.buildUrl("http://localhost", "x", "https://u:p@a.com/ilan?id=1#bolum");
    expect(withLink).toBe("http://localhost/#ilan-metni=x&ilan-adresi=" + enc("https://a.com/ilan?id=1"));
    expect(transfer.buildUrl("http://localhost", "x", "chrome://extensions")).toBe("http://localhost/#ilan-metni=x");
    expect(transfer.buildUrl("http://localhost", "x", undefined)).toBe("http://localhost/#ilan-metni=x");
    expect(transfer.buildUrl("http://localhost", "x", "https://a.com/" + "y".repeat(2000))).toBe("http://localhost/#ilan-metni=x");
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
