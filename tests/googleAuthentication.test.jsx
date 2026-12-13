/** @vitest-environment jsdom */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { getRedirectResult, signInWithPopup, signInWithRedirect, signInWithCredential, GoogleAuthProvider } from "firebase/auth";
import { LoginScreen } from "../src/components/sync/LoginScreen.jsx";

const mocks = vi.hoisted(() => ({
  native: false,
  firebaseAuth: {},
  googleProvider: {},
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  getRedirectResult: vi.fn(),
  signInWithCredential: vi.fn(),
  createGoogleCredential: vi.fn(),
  nativeSignInWithGoogle: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => mocks.native } }));
vi.mock("firebase/auth", () => ({
  getRedirectResult: mocks.getRedirectResult,
  signInWithPopup: mocks.signInWithPopup,
  signInWithRedirect: mocks.signInWithRedirect,
  signInWithCredential: mocks.signInWithCredential,
  GoogleAuthProvider: { credential: mocks.createGoogleCredential },
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  updateProfile: vi.fn(),
}));
vi.mock("@capacitor-firebase/authentication", () => ({
  FirebaseAuthentication: { signInWithGoogle: mocks.nativeSignInWithGoogle },
}));
vi.mock("../src/firebase.js", () => ({
  firebaseAuth: mocks.firebaseAuth,
  googleProvider: mocks.googleProvider,
  isFirebaseConfigured: true,
}));

describe("Google authentication flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.native = false;
    mocks.getRedirectResult.mockResolvedValue(null);
    mocks.signInWithPopup.mockResolvedValue({ user: { uid: "web-user" } });
    mocks.signInWithRedirect.mockResolvedValue(undefined);
    mocks.createGoogleCredential.mockReturnValue({ provider: "google.com" });
    mocks.signInWithCredential.mockResolvedValue({ user: { uid: "native-user" } });
    mocks.nativeSignInWithGoogle.mockResolvedValue({ credential: { idToken: "native-google-id-token" } });
  });

  it("falls back to a full-page redirect when the browser blocks the Google popup", async () => {
    mocks.signInWithPopup.mockRejectedValue({ code: "auth/popup-blocked", message: "Popup blocked" });
    const onLoggedIn = vi.fn();
    render(<LoginScreen onLoggedIn={onLoggedIn} />);
    fireEvent.click(screen.getByRole("button", { name: /CONTINUER AVEC GOOGLE/i }));
    await waitFor(() => expect(signInWithRedirect).toHaveBeenCalledWith(mocks.firebaseAuth, mocks.googleProvider));
    expect(onLoggedIn).not.toHaveBeenCalled();
  });

  it("keeps the normal popup flow when Google returns a user", async () => {
    const user = { uid: "google-web-user", displayName: "Google User" };
    mocks.signInWithPopup.mockResolvedValue({ user });
    const onLoggedIn = vi.fn();
    render(<LoginScreen onLoggedIn={onLoggedIn} />);
    fireEvent.click(screen.getByRole("button", { name: /CONTINUER AVEC GOOGLE/i }));
    await waitFor(() => expect(onLoggedIn).toHaveBeenCalledWith(user));
    expect(signInWithRedirect).not.toHaveBeenCalled();
  });

  it("exchanges the native Google ID token for a Firebase JavaScript session", async () => {
    mocks.native = true;
    const onLoggedIn = vi.fn();
    render(<LoginScreen onLoggedIn={onLoggedIn} />);
    fireEvent.click(screen.getByRole("button", { name: /CONTINUER AVEC GOOGLE/i }));
    await waitFor(() => expect(onLoggedIn).toHaveBeenCalledWith({ uid: "native-user" }));
    expect(mocks.nativeSignInWithGoogle).toHaveBeenCalledWith();
    expect(GoogleAuthProvider.credential).toHaveBeenCalledWith("native-google-id-token");
    expect(signInWithCredential).toHaveBeenCalledWith(mocks.firebaseAuth, { provider: "google.com" });
    expect(signInWithPopup).not.toHaveBeenCalled();
  });

  it("restores the Firebase session after returning from Google redirect", async () => {
    const user = { uid: "redirect-user", displayName: "Redirect User" };
    mocks.getRedirectResult.mockResolvedValue({ user });
    const onLoggedIn = vi.fn();
    render(<LoginScreen onLoggedIn={onLoggedIn} />);
    await waitFor(() => expect(onLoggedIn).toHaveBeenCalledWith(user));
  });
});
