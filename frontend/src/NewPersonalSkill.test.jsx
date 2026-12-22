import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import NewPersonalSkill from "./NewPersonalSkill.jsx";
import { ApiError } from "./api.js";

afterEach(cleanup);

const suggestion = { id: 7, raw_name: "agent workflow'ları", normalized_name: "agent workflow'ları" };
const created = { id: 42, name: "agent workflow'ları", category: "concept" };

function setup(handler) {
  const api = { request: vi.fn(handler) };
  const onAdded = vi.fn();
  render(<NewPersonalSkill suggestion={suggestion} api={api} token="tok" onAdded={onAdded} />);
  return { api, onAdded };
}

const open = () => fireEvent.click(screen.getByRole("button", { name: "Yeni beceri olarak ekle" }));
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Ekle" }));
const calls = (api) => api.request.mock.calls.map(([path, options]) => [path, options?.method, options?.body]);

describe("NewPersonalSkill", () => {
  it("starts collapsed and shows the prefilled form with the privacy sentence", () => {
    setup(async () => created);
    expect(screen.queryByLabelText("Beceri adı")).toBeNull();
    open();
    expect(screen.getByLabelText("Beceri adı").value).toBe("agent workflow'ları");
    expect(screen.getByLabelText("Kategori").value).toBe("concept");
    expect(screen.getByText(/yalnızca bu hesapta görünür/)).toBeTruthy();
  });

  it("creates the skill, then resolves the suggestion, then calls onAdded", async () => {
    const { api, onAdded } = setup(async (path) => (path === "/skills" ? created : { id: 7, status: "accepted" }));
    open();
    submit();
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(created));
    expect(calls(api)).toEqual([
      ["/skills", "POST", JSON.stringify({ name: "agent workflow'ları", category: "concept" })],
      ["/skills/suggestions/7", "PATCH", JSON.stringify({ skill_id: 42 })],
    ]);
    expect(api.request.mock.calls[0][1].token).toBe("tok");
  });

  it("sends the edited name and category", async () => {
    const { api, onAdded } = setup(async (path) => (path === "/skills" ? { ...created, id: 5 } : {}));
    open();
    fireEvent.change(screen.getByLabelText("Beceri adı"), { target: { value: "  Agent workflow  " } });
    fireEvent.change(screen.getByLabelText("Kategori"), { target: { value: "tool" } });
    submit();
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(calls(api)[0][2]).toBe(JSON.stringify({ name: "Agent workflow", category: "tool" }));
    expect(calls(api)[1][2]).toBe(JSON.stringify({ skill_id: 5 }));
  });

  it("uses the existing skill when POST returns 409 and the lookup succeeds", async () => {
    const { api, onAdded } = setup(async (path, options) => {
      if (path === "/skills" && options.method === "POST") throw new ApiError(409);
      if (path.startsWith("/skills/resolve")) return created;
      return {};
    });
    open();
    fireEvent.change(screen.getByLabelText("Beceri adı"), { target: { value: "A&B c#" } });
    submit();
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(created));
    expect(calls(api).map(([path]) => path)).toEqual([
      "/skills",
      `/skills/resolve?name=${encodeURIComponent("A&B c#")}`,
      "/skills/suggestions/7",
    ]);
  });

  it("shows a clear message and skips the PATCH when 409 lookup fails", async () => {
    const { api, onAdded } = setup(async (path, options) => {
      if (path === "/skills" && options.method === "POST") throw new ApiError(409);
      throw new ApiError(404);
    });
    open();
    submit();
    expect((await screen.findByRole("alert")).textContent).toMatch(/zaten var ama bulunamadı/);
    expect(api.request).toHaveBeenCalledTimes(2);
    expect(onAdded).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Beceri adı").value).toBe("agent workflow'ları");
  });

  it("keeps the form after a PATCH failure and succeeds on retry", async () => {
    let patchCalls = 0;
    const { api, onAdded } = setup(async (path, options) => {
      if (path === "/skills" && options.method === "POST") {
        if (patchCalls === 0) return created;
        throw new ApiError(409);
      }
      if (path.startsWith("/skills/resolve")) return created;
      patchCalls += 1;
      if (patchCalls === 1) throw new ApiError(500);
      return {};
    });
    open();
    fireEvent.change(screen.getByLabelText("Kategori"), { target: { value: "tool" } });
    submit();
    expect((await screen.findByRole("alert")).textContent).toMatch(/eklenemedi/);
    expect(screen.getByLabelText("Kategori").value).toBe("tool");
    expect(onAdded).not.toHaveBeenCalled();

    submit();
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(created));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(calls(api).map(([path, method]) => `${method || "GET"} ${path.split("?")[0]}`)).toEqual([
      "POST /skills",
      "PATCH /skills/suggestions/7",
      "POST /skills",
      "GET /skills/resolve",
      "PATCH /skills/suggestions/7",
    ]);
  });

  it("ignores a second submit while the first is running", async () => {
    let release;
    const { api, onAdded } = setup((path) => (path === "/skills"
      ? new Promise((resolve) => { release = () => resolve(created); })
      : Promise.resolve({})));
    open();
    const form = screen.getByLabelText("Beceri adı").closest("form");
    fireEvent.submit(form);
    fireEvent.submit(form);
    release();
    await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1));
    expect(api.request.mock.calls.filter(([path]) => path === "/skills")).toHaveLength(1);
  });

  it("cancel collapses the form and drops edits without any request", () => {
    const { api } = setup(async () => created);
    open();
    fireEvent.change(screen.getByLabelText("Beceri adı"), { target: { value: "başka" } });
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByLabelText("Beceri adı")).toBeNull();
    open();
    expect(screen.getByLabelText("Beceri adı").value).toBe("agent workflow'ları");
    expect(api.request).not.toHaveBeenCalled();
  });

  it("shows nothing on 401", async () => {
    const { api, onAdded } = setup(async () => { throw new ApiError(401); });
    open();
    submit();
    await waitFor(() => expect(screen.getByRole("button", { name: "Ekle" }).disabled).toBe(false));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(api.request).toHaveBeenCalledTimes(1);
    expect(onAdded).not.toHaveBeenCalled();
  });
});
