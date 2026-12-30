// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { store } from "../src/store.js";

const mocks = vi.hoisted(() => ({
  auth: { currentUser: { uid: "user-123" } },
  localRecords: [],
  canSync: true,
  restoreMissing: vi.fn(),
  uploadRecording: vi.fn(),
  deleteRecordingCloud: vi.fn(),
}));

vi.mock("../src/firebase.js", () => ({
  firebaseAuth: mocks.auth,
  firebaseDb: { id: "mock-db" },
  firebaseStorage: { id: "mock-storage" },
  isFirebaseConfigured: true,
}));

vi.mock("../src/utils/recordingsDb.js", () => ({
  getAllRecordings: vi.fn(async () => [...mocks.localRecords]),
  deleteRecording: vi.fn(async (id) => {
    mocks.localRecords = mocks.localRecords.filter((r) => r.id !== id);
  }),
  downloadRecordingFile: vi.fn(),
  requestPersistentStorage: vi.fn(async () => ({ persisted: false, supported: true })),
  getStoragePersistenceInfo: vi.fn(async () => ({
    persisted: false,
    recordingsBytes: mocks.localRecords.reduce((sum, r) => sum + (r.sizeBytes || 0), 0),
    recordingsCount: mocks.localRecords.length,
    quota: 1024 * 1024,
  })),
}));

vi.mock("../src/utils/recordingsCloudSync.js", () => ({
  canSyncRecordingsToCloud: vi.fn(() => mocks.canSync && Boolean(mocks.auth.currentUser?.uid)),
  uploadRecordingToCloud: mocks.uploadRecording,
  deleteRecordingFromCloud: mocks.deleteRecordingCloud,
  restoreMissingCloudRecordings: mocks.restoreMissing,
}));

import { RecordingsPage } from "../src/components/pages/RecordingsPage.jsx";

describe("RecordingsPage cloud restoration", () => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;

  beforeEach(() => {
    mocks.auth.currentUser = { uid: "user-123" };
    mocks.canSync = true;
    mocks.localRecords = [];
    mocks.restoreMissing.mockReset();
    mocks.uploadRecording.mockReset();
    mocks.deleteRecordingCloud.mockReset();
    URL.createObjectURL = vi.fn(() => "blob:mock-audio");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    cleanup();
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  });

  it("automatically restores missing cloud recordings when opened and displays them", async () => {
    mocks.restoreMissing.mockImplementationOnce(async () => {
      mocks.localRecords = [
        {
          id: "cloud-rec-1",
          ayatKey: "1:1",
          surahNum: 1,
          ayatNum: 1,
          timestamp: Date.parse("2026-12-20T10:00:00.000Z"),
          durationMs: 4000,
          sizeBytes: 1200,
          bitrateKbps: 24,
          cloudUrl: "https://storage.example.test/cloud-rec-1.webm",
          blob: new Blob(["audio"], { type: "audio/webm" }),
        },
      ];
      return {
        ok: true,
        cancelled: false,
        remoteCount: 1,
        downloadedCount: 1,
        skippedCount: 0,
        failedCount: 0,
      };
    });

    render(
      <Provider store={store}>
        <RecordingsPage onNavigate={vi.fn()} />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/S\. 1 • V\. 1/i)).toBeTruthy();
    });
    expect(mocks.restoreMissing).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/1 enregistrement restauré depuis Firebase Storage/i)).toBeTruthy();
  });

  it("shows a cloud restore button on empty state and surfaces errors instead of reporting success", async () => {
    mocks.restoreMissing.mockResolvedValue({
      ok: false,
      cancelled: false,
      remoteCount: 0,
      downloadedCount: 0,
      skippedCount: 0,
      failedCount: 1,
      error: { code: "CLOUD_STORAGE_ERROR", message: "Lecture des sauvegardes cloud échouée" },
    });

    render(
      <Provider store={store}>
        <RecordingsPage onNavigate={vi.fn()} />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Lecture des sauvegardes cloud échouée");
    });

    const restoreBtn = screen.getByRole("button", { name: /Restaurer depuis le cloud/i });
    expect(restoreBtn).toBeTruthy();

    fireEvent.click(restoreBtn);

    await waitFor(() => {
      expect(mocks.restoreMissing).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Lecture des sauvegardes cloud échouée");
    });
    expect(screen.queryByText(/Synchronisation terminée/i)).toBeNull();
  });

  it("reads fresh local recordings and reports upload failures during manual sync", async () => {
    mocks.restoreMissing
      .mockResolvedValueOnce({
        ok: true,
        cancelled: false,
        remoteCount: 0,
        downloadedCount: 0,
        skippedCount: 0,
        failedCount: 0,
      })
      .mockResolvedValueOnce({
        ok: true,
        cancelled: false,
        remoteCount: 0,
        downloadedCount: 0,
        skippedCount: 0,
        failedCount: 0,
      });

    mocks.uploadRecording.mockResolvedValueOnce({
      ok: false,
      error: { code: "CLOUD_STORAGE_ERROR", message: "Envoi Storage refusé" },
    });

    render(
      <Provider store={store}>
        <RecordingsPage onNavigate={vi.fn()} />
      </Provider>
    );

    await waitFor(() => {
      expect(mocks.restoreMissing).toHaveBeenCalledTimes(1);
    });

    // Simulate a recording saved locally after the initial mount without reloading React state.
    mocks.localRecords = [
      {
        id: "new-local-rec",
        ayatKey: "2:255",
        surahNum: 2,
        ayatNum: 255,
        timestamp: Date.parse("2026-12-21T10:00:00.000Z"),
        durationMs: 3000,
        sizeBytes: 900,
        blob: new Blob(["new-audio"], { type: "audio/webm" }),
      },
    ];

    const syncBtn = screen.getByRole("button", { name: /Synchroniser Firebase/i });
    fireEvent.click(syncBtn);

    await waitFor(() => {
      expect(mocks.uploadRecording).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Envoi Storage refusé");
    });
    expect(screen.queryByText(/Synchronisation terminée/i)).toBeNull();
  });
});
