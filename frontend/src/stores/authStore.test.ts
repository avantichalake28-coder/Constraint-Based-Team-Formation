import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "./authStore";
import { getAccessToken, setAccessToken } from "../services/auth/accessToken";
import { authService } from "../services/auth/authService";
import type { CurrentUser } from "../types/auth";

vi.mock("../services/auth/authService", () => ({
  authService: {
    me: vi.fn(),
  },
}));

const user: CurrentUser = {
  id: 8,
  name: "Student Example",
  email: "student@college.edu",
  role: "STUDENT",
  srn: "02FE24BCS141",
};

describe("auth store hydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().signOut();
  });

  it("verifies a remembered token before finishing hydration", async () => {
    vi.mocked(authService.me).mockResolvedValue(user);
    setAccessToken("remembered-token", 3600, true);
    useAuthStore.setState({ accessToken: null, user: null, isLoading: true, isHydrated: false });

    const hydration = useAuthStore.getState().hydrate();

    expect(useAuthStore.getState().isLoading).toBe(true);
    expect(useAuthStore.getState().user).toBeNull();

    await hydration;

    expect(authService.me).toHaveBeenCalledOnce();
    expect(useAuthStore.getState()).toMatchObject({
      accessToken: "remembered-token",
      user,
      isLoading: false,
      isHydrated: true,
    });
    expect(JSON.parse(localStorage.getItem("skillmatch.session") ?? "{}").user).toEqual(user);
  });

  it("finishes hydration without calling the API when no token is stored", async () => {
    useAuthStore.setState({ accessToken: null, user: null, isLoading: true, isHydrated: false });

    await useAuthStore.getState().hydrate();

    expect(authService.me).not.toHaveBeenCalled();
    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().isHydrated).toBe(true);
  });

  it("clears a remembered token that the API rejects", async () => {
    vi.mocked(authService.me).mockRejectedValue(new Error("Unauthorized"));
    setAccessToken("stale-token", 3600, true);
    useAuthStore.setState({ accessToken: "stale-token", user, isLoading: true, isHydrated: false });

    await useAuthStore.getState().hydrate();

    expect(getAccessToken()).toBeNull();
    expect(localStorage.getItem("skillmatch.session")).toBeNull();
    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      user: null,
      isLoading: false,
      isHydrated: true,
    });
  });
});
