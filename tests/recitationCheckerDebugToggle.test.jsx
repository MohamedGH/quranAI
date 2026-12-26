// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, render } from "@testing-library/react";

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

    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(toggle.textContent).toContain("DEBUG DÉSACTIVÉ");
    expect(screen.queryByTestId("recitation-debug-panel")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "✏️ TEXTE" }));
    fireEvent.change(screen.getByPlaceholderText("اكتب الآية هنا…"), {
      target: { value: "بِسْمِ اللَّهِ" },
    });
    fireEvent.click(screen.getByRole("button", { name: "VÉRIFIER" }));

    expect(screen.getByText("100%")).not.toBeNull();
    expect(screen.queryByTestId("recitation-debug-panel")).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.textContent).toContain("DEBUG ACTIVÉ");
    expect(screen.getByTestId("recitation-debug-panel")).not.toBeNull();
    expect(screen.getByText("DÉTAIL MOT PAR MOT · LETTRE PAR LETTRE")).not.toBeNull();
    expect(localStorage.getItem(DEBUG_STORAGE_KEY)).toBe("true");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByTestId("recitation-debug-panel")).toBeNull();
    expect(localStorage.getItem(DEBUG_STORAGE_KEY)).toBe("false");
  });

  it("emits cloud preference updates on toggle and restores live state from cloud events", () => {
    const onUpdated = vi.fn();
    window.addEventListener("quran:preferences-updated", onUpdated);
    try {
      render(
        <RecitationChecker
          ayat={{ text: "بِسْمِ اللَّهِ" }}
          attempts={[]}
          saveScore={() => {}}
        />
      );
      fireEvent.click(screen.getByText("🎙 CORRECTION DE RÉCITATION"));
      const toggle = screen.getByRole("button", { name: "Mode debug de récitation" });
      expect(toggle.getAttribute("aria-pressed")).toBe("false");

      fireEvent.click(toggle);
      expect(onUpdated).toHaveBeenCalledTimes(1);

      localStorage.setItem(DEBUG_STORAGE_KEY, "false");
      act(() => {
        window.dispatchEvent(new Event("quran:preferences-restored"));
      });
      expect(toggle.getAttribute("aria-pressed")).toBe("false");
    } finally {
      window.removeEventListener("quran:preferences-updated", onUpdated);
    }
  });
});
