import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { DATA_KEYS } from "../src/utils/syncUtils.js";
import { syncLearningDataToCloud } from "../src/utils/learningDataCloudSync.js";

const PROJECT_ID = "demo-quranai-test";
let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("CloudSyncManager — persistance Firebase des noms de groupes et parties", () => {
  it("écrit les noms renommés par transaction et les restaure depuis un second contexte authentifié", async () => {
    const uid = "learning-names-owner";
    const db = testEnv.authenticatedContext(uid).firestore();
    const userRef = doc(db, "users", uid);
    const commonCreatedAt = "2026-12-19T10:00:00.000Z";

    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), "users", uid), {
        [DATA_KEYS.LEARN]: {
          "2:255": {
            updatedAt: "2026-12-20T08:00:00.000Z",
            partGroups: [{ id: "group-1", name: "Ancien bloc", color: "#5bc8f5" }],
            parts: [
              { id: "part-1", name: "Ancienne partie", createdAt: commonCreatedAt, wordIndices: [0, 1] },
              { id: "remote-only-part", name: "Partie présente uniquement dans le cloud", createdAt: commonCreatedAt, wordIndices: [2] },
            ],
          },
        },
      });
    });

    const localLearnData = {
      "2:255": {
        updatedAt: "2026-12-21T08:00:00.000Z",
        partGroups: [{ id: "group-1", name: "Bloc de révision", color: "#5bc8f5" }],
        parts: [{
          id: "part-1",
          name: "Partie de révision",
          createdAt: commonCreatedAt,
          wordIndices: [0, 1],
          startMs: 120,
          endMs: 450,
          groupId: "group-1",
          learned: true,
        }],
      },
    };

    await syncLearningDataToCloud({
      db,
      uid,
      payload: {
        updatedAt: "2026-12-21T08:00:00.000Z",
        deviceId: "firebase-emulator-test-device",
        [DATA_KEYS.LEARN]: localLearnData,
      },
    });

    const secondDeviceDb = testEnv.authenticatedContext(uid).firestore();
    const restoredSnapshot = await getDoc(doc(secondDeviceDb, "users", uid));
    expect(restoredSnapshot.exists()).toBe(true);
    const restored = restoredSnapshot.data()[DATA_KEYS.LEARN]["2:255"];

    expect(restored.partGroups).toEqual([
      { id: "group-1", name: "Bloc de révision", color: "#5bc8f5" },
    ]);
    expect(restored.parts.find(part => part.id === "part-1")).toMatchObject({
      id: "part-1",
      name: "Partie de révision",
      wordIndices: [0, 1],
      startMs: 120,
      endMs: 450,
      groupId: "group-1",
      learned: true,
    });
    expect(restored.parts.find(part => part.id === "remote-only-part").name)
      .toBe("Partie présente uniquement dans le cloud");

    // Verify v2 per-surah domain shard and root manifest were written atomically.
    const shardSnap = await getDoc(doc(secondDeviceDb, "users", uid, "domains", "learning_s_002"));
    expect(shardSnap.exists()).toBe(true);
    expect(shardSnap.data().schemaVersion).toBe(2);
    expect(shardSnap.data().domain).toBe("learning");
    expect(shardSnap.data().data["2:255"].partGroups).toEqual([
      { id: "group-1", name: "Bloc de révision", color: "#5bc8f5" },
    ]);
    expect(restoredSnapshot.data().syncSchemaVersion).toBe(2);
    expect(restoredSnapshot.data().learningShards).toContain("learning_s_002");
  });
});
