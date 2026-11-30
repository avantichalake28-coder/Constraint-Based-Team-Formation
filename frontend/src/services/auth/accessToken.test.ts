import { describe, expect, it, vi } from "vitest";
import {
  clearAccessToken,
  getAccessToken,
  getStoredUser,
  setAccessToken,
  setStoredUser,
} from "./accessToken";
import type { CurrentUser } from "../../types/auth";

const user: CurrentUser = {
  id: 8,
  name: "Student Example",
  email: "student@college.edu",
  role: "STUDENT",
  srn: "02FE24BCS141",
};

describe("access token persistence", () => {
  it("stores the token and minimal user state for remembered sessions", () => {
    setAccessToken("remembered-token", 3600, true);
    setStoredUser(user);

    const stored = JSON.parse(localStorage.getItem("skillmatch.session") ?? "{}");

    expect(stored).toMatchObject({ accessToken: "remembered-token", user });
    expect(getStoredUser()).toEqual(user);

    clearAccessToken();
    expect(localStorage.getItem("skillmatch.session")).toBeNull();
  });

  it("keeps non-remembered sessions out of persistent storage", () => {
    setAccessToken("memory-token", 3600, false);

    expect(getAccessToken()).toBe("memory-token");
    expect(localStorage.getItem("skillmatch.session")).toBeNull();
    expect(sessionStorage.getItem("skillmatch.session")).toBeNull();
  });

  it("rehydrates the token from storage after a fresh module load", async () => {
    localStorage.setItem(
      "skillmatch.session",
      JSON.stringify({
        accessToken: "reloaded-token",
        expiresAt: Date.now() + 3_600_000,
        user,
      }),
    );

    vi.resetModules();
    const freshModule = await import("./accessToken");

    expect(freshModule.getAccessToken()).toBe("reloaded-token");
    expect(freshModule.getStoredUser()).toEqual(user);
  });
});
