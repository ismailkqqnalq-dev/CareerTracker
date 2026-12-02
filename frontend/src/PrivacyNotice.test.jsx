import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App.jsx";
import PrivacyNotice, { isPrivacyNoticeUrl } from "./PrivacyNotice.jsx";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("privacy notice", () => {
  it("is linked from registration, not from login", () => {
    render(<App />);
    expect(screen.queryByRole("link", { name: "KVKK Aydınlatma Metni" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Kayıt ol" }));

    const link = screen.getByRole("link", { name: "KVKK Aydınlatma Metni" });
    expect(link.getAttribute("href")).toBe("/#aydinlatma-metni");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("opens only on its own address", () => {
    expect(isPrivacyNoticeUrl()).toBe(false);
    window.history.replaceState(null, "", "/#aydinlatma-metni");
    expect(isPrivacyNoticeUrl()).toBe(true);
  });

  it("covers the required topics and admits missing operator details", () => {
    render(<PrivacyNotice />);

    for (const name of ["Veri sorumlusu", "İşlenen veriler ve amaçları", "Hukuki sebep ve toplama yöntemi", "Aktarım", "Saklama süresi", "Hakların"]) {
      expect(screen.getByRole("heading", { name })).toBeTruthy();
    }
    expect(screen.getAllByText("Henüz belirtilmedi")).toHaveLength(3);
  });
});
