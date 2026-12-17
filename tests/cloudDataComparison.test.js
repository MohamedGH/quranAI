import { describe, expect, it } from "vitest";
import { buildCloudComparisonRows, compareDataSection, summarizeCloudComparison } from "../src/utils/cloudDataComparison.js";
import { DATA_KEYS } from "../src/utils/syncUtils.js";
import { TRAINING_CLOUD_FIELD } from "../src/utils/trainingEngine.js";

describe("QuranAI local/cloud data comparison", () => {
  it("recognizes identical objects regardless of property order", () => {
    expect(compareDataSection({ a: 1, b: { x: 2, y: 3 } }, { b: { y: 3, x: 2 }, a: 1 })).toMatchObject({
      localCount: 2, cloudCount: 2, differences: 0,
    });
  });
  it("counts local-only, cloud-only and modified records separately", () => {
    expect(compareDataSection(
      { "1:1": { learned: true }, "1:2": { learned: false }, "2:1": { learned: true } },
      { "1:1": { learned: false }, "3:1": { learned: true } }
    )).toMatchObject({ localCount: 3, cloudCount: 2, localOnly: 2, cloudOnly: 1, modified: 1, differences: 4 });
    expect(compareDataSection(
      { "1:1": { learned: true }, "1:2": { learned: false }, "2:1": { learned: true } },
      { "1:1": { learned: false }, "3:1": { learned: true } }
    ).localOnlyKeys).toEqual(["1:2", "2:1"]);
  });
  it("matches array records by stable identifiers rather than array order", () => {
    const result = compareDataSection([{ id: "a", value: 1 }, { id: "b", value: 2 }], [{ id: "b", value: 2 }, { id: "a", value: 1 }]);
    expect(result.differences).toBe(0);
    expect(result.localCount).toBe(2);
  });
  it("compares preferences and training independently", () => {
    const rows = buildCloudComparisonRows(
      { [DATA_KEYS.OPTIONS]: { ui: { pageMode: true }, player: {}, quran: {} }, [TRAINING_CLOUD_FIELD]: { attempts: { reconstruct: [{ id: "a", correct: true }] }, plans: {} } },
      { [DATA_KEYS.OPTIONS]: { ui: { pageMode: false }, player: {}, quran: {} }, [TRAINING_CLOUD_FIELD]: { attempts: { reconstruct: [{ id: "b", correct: true }] }, plans: {} } }
    );
    expect(rows.find((row) => row.id === DATA_KEYS.OPTIONS + ".ui").modified).toBe(1);
    expect(rows.find((row) => row.id === TRAINING_CLOUD_FIELD + ".attempts").modified).toBe(1);
    expect(summarizeCloudComparison(rows).differences).toBeGreaterThan(0);
  });
  it("treats missing values as empty sections", () => {
    expect(compareDataSection(undefined, null)).toMatchObject({ localCount: 0, cloudCount: 0, differences: 0 });
  });
});
