// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("react-redux", () => ({ useSelector: () => "standard" }));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("../src/store.js", () => ({ sel: { uxMode: "uxMode" } }));
vi.mock("../src/components/pages/MemorizationPlanPanel.jsx", () => ({
  MemorizationPlanPanel: () => <section data-testid="memorization-plan-panel" />,
}));

import { TrainingPage } from "../src/components/pages/TrainingPage.jsx";

afterEach(() => cleanup());

describe("training page scrolling", () => {
  it("owns a vertical scroll area inside the clipped route container", () => {
    render(<TrainingPage />);

    const page = screen.getByRole("main");
    expect(page.className).toContain("training-page");
    expect(page.style.overflowY).toBe("auto");
    expect(page.style.overflowX).toBe("hidden");
    expect(Number.parseFloat(page.style.minHeight)).toBe(0);
    expect(page.style.flex).toContain("1");
    expect(screen.getByTestId("memorization-plan-panel")).toBeTruthy();
  });
});
