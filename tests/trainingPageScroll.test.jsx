import { describe, expect, it } from "vitest";
import { TRAINING_PAGE_SCROLL_STYLE } from "../src/components/pages/TrainingPage.jsx";

describe("training page scrolling", () => {
  it("defines its own vertical scroll area inside the clipped route container", () => {
    expect(TRAINING_PAGE_SCROLL_STYLE.overflowY).toBe("auto");
    expect(TRAINING_PAGE_SCROLL_STYLE.overflowX).toBe("hidden");
    expect(TRAINING_PAGE_SCROLL_STYLE.minHeight).toBe(0);
    expect(TRAINING_PAGE_SCROLL_STYLE.minWidth).toBe(0);
    expect(TRAINING_PAGE_SCROLL_STYLE.flex).toBe("1 1 auto");
    expect(TRAINING_PAGE_SCROLL_STYLE.WebkitOverflowScrolling).toBe("touch");
    expect(TRAINING_PAGE_SCROLL_STYLE.touchAction).toBe("pan-y");
  });
});
