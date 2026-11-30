import { create } from "zustand";
import type { CurrentUser } from "../types/auth";
import { authService } from "../services/auth/authService";
import {
  clearAccessToken,
  getAccessToken,
  getStoredUser,
  setStoredUser,
} from "../services/auth/accessToken";

interface AuthState {
  accessToken: string | null;
  user: CurrentUser | null;
  isLoading: boolean;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  signIn: (user: CurrentUser) => void;
  setUser: (user: CurrentUser) => void;
  signOut: () => void;
}

const initialAccessToken = getAccessToken();
let hydration: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: initialAccessToken,
  user: getStoredUser(),
  // The first render waits for the stored session to be verified. Signing out
  // clears this immediately so unauthenticated visitors are not held on a
  // spinner while there is no session to check.
  isLoading: true,
  isHydrated: false,
  hydrate: () => {
    const persistedToken = getAccessToken();
    const state = get();
    if (
      state.isHydrated &&
      state.user &&
      (!persistedToken || persistedToken === state.accessToken)
    ) {
      return Promise.resolve();
    }
    if (hydration) return hydration;

    const token = persistedToken ?? state.accessToken;
    if (!token) {
      set({ accessToken: null, user: null, isLoading: false, isHydrated: true });
      return Promise.resolve();
    }

    set({ accessToken: token, isLoading: true });

    hydration = Promise.resolve()
      .then(() => authService.me())
      .then((user) => {
        setStoredUser(user);
        set({
          accessToken: token,
          user,
          isLoading: false,
          isHydrated: true,
        });
      })
      .catch(() => {
        clearAccessToken();
        set({ accessToken: null, user: null, isLoading: false, isHydrated: true });
      })
      .finally(() => {
        hydration = null;
      });

    return hydration;
  },
  signIn: (user) => {
    setStoredUser(user);
    set({
      accessToken: getAccessToken(),
      user,
      isLoading: false,
      isHydrated: true,
    });
  },
  setUser: (user) => {
    setStoredUser(user);
    set({ user, isLoading: false, isHydrated: true });
  },
  signOut: () => {
    clearAccessToken();
    set({
      accessToken: null,
      user: null,
      isLoading: false,
      isHydrated: false,
    });
  },
}));
