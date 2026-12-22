// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, render } from "@testing-library/react";

vi.mock("../src/utils/audioRecorder.js", () => ({
  IS_ANDROID: false,
  createAudioRecorder: vi.fn(),
}));

vi.mock("../src/components/common/ArabicKeyboard.jsx", () => ({
  useArabicKeyboard: () => ({ activeInput: { current: null } }),
}));

vi.mock("../src/components/common/EditableUiSlot.jsx", () => ({
  EditableUiSlot: ({ children }) => children,
}));

import { RecitationChecker } from "../src/components/modes/RecitationChecker.jsx";

const DEBUG_STORAGE_KEY = "quran_recitation_debug_enabled";

describe("RecitationChecker debug toggle", () => {
  beforeEach(() => {
    localStorage.removeItem(DEBUG_STORAGE_KEY);
  });

  afterEach(() => {
    cleanup();
    localStorage.removeItem(DEBUG_STORAGE_KEY);
  });

  it("is disabled by default and can be enabled then disabled without affecting recitation scoring", () => {
    render(
      <RecitationChecker
        ayat={{ text: "بِسْمِ اللَّهِ" }}
        attempts={[]}
        saveScore={() => {}}
      />
    );

    fireEvent.click(screen.getByText("🎙 CORRECTION DE RÉCITATION"));
    const toggle = screen.getByRole("button", { name: "Mode debug de récitation" });

    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle).toHaveTextContent("DEBUG DÉSACTIVÉ");
    expect(screen.queryByTestId("recitation-debug-panel")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "✏️ TEXTE" }));
    fireEvent.change(screen.getByPlaceholderText("اكتب الآية هنا…"), {
      target: { value: "بِسْمِ اللَّهِ" },
    });
    fireEvent.click(screen.getByRole("button", { name: "VÉRIFIER" }));

    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.queryByTestId("recitation-debug-panel")).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(toggle).toHaveTextContent("DEBUG ACTIVÉ");
    expect(screen.getByTestId("recitation-debug-panel")).toBeInTheDocument();
    expect(screen.getByText("DÉTAIL MOT PAR MOT · LETTRE PAR LETTRE")).toBeInTheDocument();
    expect(localStorage.getItem(DEBUG_STORAGE_KEY)).toBe("true");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("recitation-debug-panel")).not.toBeInTheDocument();
    expect(localStorage.getItem(DEBUG_STORAGE_KEY)).toBe("false");
  });
});
