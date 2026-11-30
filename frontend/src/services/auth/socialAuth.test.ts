import { beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "../api/client";
import { exchangeSocial } from "./socialAuth";

vi.mock("../api/client", () => ({ apiClient: { post: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.setItem("skillmatch.social.attempt", JSON.stringify({
    provider: "google", state: "expected", verifier: "original", remember: true, register: true, started: Date.now(),
  }));
});

it("exchanges a matching callback once and retains the registration intent", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { data: { action: "register" } } });
  expect(await exchangeSocial("google", "?state=expected&code=test")).toEqual({ result: { action: "register" }, remember: true });
  expect(apiClient.post).toHaveBeenCalledWith("/api/v1/auth/social/google/exchange", { code: "test", verifier: "original", register: true });
  await expect(exchangeSocial("google", "?state=expected&code=test")).rejects.toThrow(/expired/);
  expect(apiClient.post).toHaveBeenCalledTimes(1);
});

it.each([["github","?state=expected&code=test"],["google","?state=wrong&code=test"],["google","?state=expected&error=access_denied"]])(
  "handles cancellation and mismatched callbacks before exchange", async (provider, search) => {
    await expect(exchangeSocial(provider, search)).rejects.toThrow();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
