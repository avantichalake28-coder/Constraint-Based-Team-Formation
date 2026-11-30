import { apiClient } from "../api/client";
import type { ApiResponse, LoginResponse } from "../../types/auth";

export type Provider = "google" | "github";
interface Attempt { state: string; verifier: string; provider: Provider; register: boolean; remember: boolean; started: number }
export interface SocialResult { action: "link" | "register" | "login" | "verify"; ticket?: string; email?: string; login?: LoginResponse }
const storageKey = "skillmatch.social.attempt";
const base = "/api/v1/auth/social";

function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export async function startSocial(provider: Provider, register: boolean, remember: boolean) {
  const state = encode(crypto.getRandomValues(new Uint8Array(32)));
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const { data } = await apiClient.post<ApiResponse<string>>(base + "/" + provider + "/start", { state, challenge: encode(new Uint8Array(digest)) });
  const url = new URL(data.data);
  const callback = new URL(url.searchParams.get("redirect_uri")!);
  if (callback.origin !== location.origin) throw new Error("Open SkillMatch at " + callback.origin + " to use this sign-in option.");
  const attempt: Attempt = { state, verifier, provider, register, remember, started: Date.now() };
  sessionStorage.setItem(storageKey, JSON.stringify(attempt));
  location.assign(url.href);
}

export async function exchangeSocial(provider: string, search: string) {
  const params = new URLSearchParams(search);
  const raw = sessionStorage.getItem(storageKey);
  const attempt: Attempt | null = raw && JSON.parse(raw);
  if (!attempt || attempt.provider !== provider || attempt.state !== params.get("state") || Date.now() - attempt.started > 600_000)
    throw new Error("This sign-in request expired or belongs to another tab. Please start again.");
  sessionStorage.removeItem(storageKey);
  if (params.has("error") || !params.get("code")) throw new Error("Sign-in was cancelled. You can try again.");
  const { data } = await apiClient.post<ApiResponse<SocialResult>>(base + "/" + provider + "/exchange", {
    code: params.get("code"), verifier: attempt.verifier, register: attempt.register,
  });
  return { result: data.data, remember: attempt.remember };
}

export async function finishSocial(ticket: string, fields: { name: string; srn: string; password: string; terms: boolean }) {
  const { data } = await apiClient.post<ApiResponse<SocialResult>>(base + "/finish", { ticket, ...fields });
  return data.data;
}
