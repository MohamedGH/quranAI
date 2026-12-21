// @vitest-environment node
import { performance } from "node:perf_hooks";
import { describe, expect, it } from "vitest";
import {
  buildFullscreenPartGroups,
  buildFullscreenPartIndex,
  buildFullscreenPartSegments,
} from "../src/utils/fullscreenLearning.js";

describe("sélecteurs du rendu plein écran", () => {
  it("construit l’index de mots, les blocs et les segments dans l’ordre", () => {
    const parts = [
      { id: "p1", groupId: "g1", wordIndices: [0, 1] },
      { id: "p2", groupId: "g2", wordIndices: [3] },
      { id: "p3", groupId: null, wordIndices: [4] },
    ];
    const index = buildFullscreenPartIndex(parts);
    const groups = buildFullscreenPartGroups([
      { id: "g1", name: "Bloc un" },
      { id: "g-empty", name: "Bloc vide" },
      { id: "g2", name: "Bloc deux" },
    ], parts);
    const segments = buildFullscreenPartSegments(["a", "b", "c", "d", "e"], index.wordPartMap);
    expect(index.wordPartMap[0]).toBe(0);
    expect(index.wordPartMap[3]).toBe(1);
    expect(index.wordsInParts).toEqual(new Set([0, 1, 3, 4]));
    expect(index.nextAvailableIndex).toBe(5);
    expect(groups.map(group => group.id)).toEqual(["g1", "g-empty", "g2"]);
    expect(groups[0].parts.map(entry => entry.part.id)).toEqual(["p1"]);
    expect(groups[1].parts).toEqual([]);
    expect(groups[2].parts.map(entry => entry.part.id)).toEqual(["p2"]);
    expect(segments.map(segment => segment.words.map(word => word.w).join(""))).toEqual(["ab", "c", "d", "e"]);
  });

  it("garde un temps de calcul borné sur un jeu de données volumineux", () => {
    const partCount = 12000;
    const groupCount = 600;
    const words = Array.from({ length: partCount }, (_, index) => "mot-" + index);
    const parts = Array.from({ length: partCount }, (_, index) => ({
      id: "part-" + index,
      groupId: "group-" + (index % groupCount),
      wordIndices: [index],
    }));
    const groups = Array.from({ length: groupCount }, (_, index) => ({
      id: "group-" + index,
      name: "Bloc " + index,
    }));
    const startedAt = performance.now();
    const index = buildFullscreenPartIndex(parts);
    const grouped = buildFullscreenPartGroups(groups, parts);
    const segments = buildFullscreenPartSegments(words, index.wordPartMap);
    const elapsedMs = performance.now() - startedAt;
    expect(index.wordsInParts.size).toBe(partCount);
    expect(grouped.reduce((total, group) => total + group.parts.length, 0)).toBe(partCount);
    expect(segments).toHaveLength(partCount);
    expect(elapsedMs).toBeLessThan(1500);
  });
});
