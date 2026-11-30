import type { CurrentUser } from "../../types/auth";

const STORAGE_KEY = "skillmatch.session";

interface StoredSession {
  accessToken: string;
  expiresAt: number;
  user?: CurrentUser;
}

/**
 * In-memory copy of the token. This is what an active tab uses between
 * requests. It is seeded from persistent storage at module load so a hard
 * refresh starts with the remembered session available to Axios immediately.
 */
let accessToken: string | null = null;

function isCurrentUser(value: unknown): value is CurrentUser {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "number" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    (user.role === "STUDENT" || user.role === "MENTOR" || user.role === "ADMIN") &&
    (user.srn === null || typeof user.srn === "string")
  );
}

function readStoredSession(storage: Storage): StoredSession | null {
  const rawSession = storage.getItem(STORAGE_KEY);
  if (!rawSession) return null;

  let sessionValue: unknown;
  try {
    sessionValue = JSON.parse(rawSession);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    storage.removeItem(STORAGE_KEY);
    return null;
  }

  if (
    typeof sessionValue !== "object" ||
    sessionValue === null ||
    Array.isArray(sessionValue)
  ) {
    storage.removeItem(STORAGE_KEY);
    return null;
  }
  const session = sessionValue as Record<string, unknown>;
  if (
    typeof session.accessToken !== "string" ||
    session.accessToken.length === 0 ||
    typeof session.expiresAt !== "number" ||
    session.expiresAt <= Date.now()
  ) {
    storage.removeItem(STORAGE_KEY);
    return null;
  }

  return {
    accessToken: session.accessToken,
    expiresAt: session.expiresAt,
    user: isCurrentUser(session.user) ? session.user : undefined,
  };
}

function readSession(): StoredSession | null {
  return readStoredSession(window.localStorage) ?? readStoredSession(window.sessionStorage);
}

function findSessionStorage(): Storage | null {
  if (window.localStorage.getItem(STORAGE_KEY)) return window.localStorage;
  if (window.sessionStorage.getItem(STORAGE_KEY)) return window.sessionStorage;
  return null;
}

/**
 * Returns the active token. Persistent storage is checked first so that a
 * request fired immediately after a hard reload, before any React code has
 * run, still carries the remembered bearer token.
 */
export function getAccessToken(): string | null {
  const storedSession = readSession();
  if (storedSession) {
    accessToken = storedSession.accessToken;
    return accessToken;
  }
  return accessToken;
}

export function getStoredUser(): CurrentUser | null {
  return readSession()?.user ?? null;
}

export function setAccessToken(
  token: string,
  expiresInSeconds: number,
  rememberMe: boolean,
  user?: CurrentUser,
): void {
  accessToken = token;
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);

  if (!rememberMe) return;

  const session: StoredSession = {
    accessToken: token,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  };
  if (user) session.user = user;

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

/**
 * Persists the minimal current-user state alongside the remembered token.
 * Sessions that are memory-only (remember-me unchecked) intentionally remain
 * memory-only.
 */
export function setStoredUser(user: CurrentUser): void {
  const storage = findSessionStorage();
  if (!storage) return;

  const session = readStoredSession(storage);
  if (!session) return;

  storage.setItem(STORAGE_KEY, JSON.stringify({ ...session, user }));
}

export function clearAccessToken(): void {
  accessToken = null;
  window.localStorage.removeItem(STORAGE_KEY);
  window.sessionStorage.removeItem(STORAGE_KEY);
}
