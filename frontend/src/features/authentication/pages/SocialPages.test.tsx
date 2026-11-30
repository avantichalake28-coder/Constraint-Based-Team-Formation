import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { exchangeSocial, startSocial } from "../../../services/auth/socialAuth";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";
import { SocialCallbackPage } from "./SocialCallbackPage";

vi.mock("../../../services/auth/socialAuth", () => ({
  startSocial: vi.fn(), exchangeSocial: vi.fn(), finishSocial: vi.fn(),
}));

describe.each(["google", "github"] as const)("%s buttons", provider => {
  it.each([false, true])("starts the selected flow (registration=%s)", async joining => {
    vi.mocked(startSocial).mockResolvedValue(undefined);
    render(<MemoryRouter>{joining ? <RegisterPage /> : <LoginPage />}</MemoryRouter>);
    const button = screen.getByRole("button", { name: new RegExp((joining ? "Sign up with " : "Continue with ") + provider, "i") });
    fireEvent.click(button);
    await waitFor(() => expect(startSocial).toHaveBeenCalledWith(provider, joining, !joining));
    expect(button).toBeDisabled();
  });
});

it("offers a way back after the provider cancels", async () => {
  vi.mocked(exchangeSocial).mockRejectedValue(new Error("Sign-in was cancelled."));
  render(<MemoryRouter initialEntries={["/auth/callback/google?error=access_denied"]}>
    <Routes><Route path="/auth/callback/:provider" element={<SocialCallbackPage />} /></Routes>
  </MemoryRouter>);
  expect(await screen.findByRole("alert")).toHaveTextContent("cancelled");
  expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
});
