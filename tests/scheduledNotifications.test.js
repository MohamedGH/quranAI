// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_REMINDERS,
  fireReminder,
  getBrowserNotificationPermission,
  getNextTriggerDate,
  getSnoozes,
  initNotificationScheduler,
  isDayMatching,
  loadReminders,
  loadReminderSettings,
  saveReminderSettings,
  saveReminders,
  snoozeReminder,
  clearSnooze,
} from "../src/utils/scheduledNotifications.js";

describe("scheduled notifications", () => {
  let stopScheduler;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 18, 9, 15, 0));
    stopScheduler = null;
  });

  afterEach(() => {
    stopScheduler?.();
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("initializes defaults and persists reminder settings without losing defaults", () => {
    expect(loadReminders()).toEqual(DEFAULT_REMINDERS);
    saveReminderSettings({ masterEnabled: false, volume: 0.25 });

    expect(loadReminderSettings()).toMatchObject({
      masterEnabled: false,
      volume: 0.25,
      enableInAppToasts: true,
      snoozeDurationMin: 15,
    });
  });

  it("matches all, weekdays, weekends and custom-day schedules", () => {
    expect(isDayMatching({ daysMode: "all" }, 0)).toBe(true);
    expect(isDayMatching({ daysMode: "weekdays" }, 5)).toBe(true);
    expect(isDayMatching({ daysMode: "weekdays" }, 6)).toBe(false);
    expect(isDayMatching({ daysMode: "weekends" }, 0)).toBe(true);
    expect(isDayMatching({ daysMode: "weekends" }, 2)).toBe(false);
    expect(isDayMatching({ daysMode: "custom", customDays: [1, 4] }, 4)).toBe(true);
    expect(isDayMatching({ daysMode: "custom", customDays: [1, 4] }, 5)).toBe(false);
  });

  it("stores, reads and clears a snooze for a reminder", () => {
    snoozeReminder("revision-1", 10);
    expect(getSnoozes()["revision-1"]).toBe(Date.now() + 10 * 60 * 1000);

    clearSnooze("revision-1");
    expect(getSnoozes()["revision-1"]).toBeUndefined();
  });

  it("fires a due reminder immediately once and does not repeat it on the next interval", () => {
    const now = new Date();
    const time = [now.getHours(), now.getMinutes()]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
    const onTrigger = vi.fn();
    const reminder = {
      id: "scheduler-once-test",
      title: "Test de révision",
      type: "revision",
      time,
      enabled: true,
      daysMode: "all",
      sound: false,
    };

    saveReminders([reminder]);
    saveReminderSettings({
      masterEnabled: true,
      soundEnabled: false,
      enableBrowserNotifications: false,
    });

    stopScheduler = initNotificationScheduler({ onTrigger });

    expect(onTrigger).toHaveBeenCalledTimes(1);
    expect(onTrigger).toHaveBeenCalledWith(expect.objectContaining({
      reminder,
      targetPath: "/revision",
      isSnoozedFire: false,
    }));

    vi.advanceTimersByTime(30_000);
    expect(onTrigger).toHaveBeenCalledTimes(1);
  });

  it("does not dispatch reminders while the master switch is disabled", () => {
    const now = new Date();
    const time = [now.getHours(), now.getMinutes()]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
    const onTrigger = vi.fn();

    saveReminders([{
      id: "scheduler-disabled-test",
      title: "Désactivé",
      type: "revision",
      time,
      enabled: true,
      daysMode: "all",
      sound: false,
    }]);
    saveReminderSettings({ masterEnabled: false, soundEnabled: false });

    stopScheduler = initNotificationScheduler({ onTrigger });
    vi.advanceTimersByTime(60_000);

    expect(onTrigger).not.toHaveBeenCalled();
  });

  it("returns a future matching date for a weekday reminder", () => {
    const result = getNextTriggerDate({ time: "09:00", daysMode: "weekdays" });
    expect(result).toBeInstanceOf(Date);
    expect(result.getTime()).toBeGreaterThan(Date.now());
    expect([1, 2, 3, 4, 5]).toContain(result.getDay());
  });

  it("fires a reminder callback with its configured custom navigation path", () => {
    const onTrigger = vi.fn();
    fireReminder(
      { id: "custom-path", title: "Objectifs", type: "goal_check", customPath: "/dashboard?tab=goals", sound: false },
      { settings: { soundEnabled: false, enableBrowserNotifications: false }, onTrigger }
    );

    expect(onTrigger).toHaveBeenCalledWith(expect.objectContaining({
      targetPath: "/dashboard?tab=goals",
      reminder: expect.objectContaining({ id: "custom-path" }),
    }));
  });

  it("reports notification support consistently with the current browser runtime", () => {
    const permission = getBrowserNotificationPermission();
    expect(["unsupported", "default", "granted", "denied"]).toContain(permission);
  });

  it("emits quran:preferences-updated whenever reminders, settings or snoozes change", () => {
    const onUpdated = vi.fn();
    window.addEventListener("quran:preferences-updated", onUpdated);
    try {
      saveReminders([{ id: "sync-r1", title: "Test", time: "08:00", enabled: true }]);
      saveReminderSettings({ masterEnabled: true });
      snoozeReminder("sync-r1", 5);
      clearSnooze("sync-r1");
      expect(onUpdated).toHaveBeenCalledTimes(4);
    } finally {
      window.removeEventListener("quran:preferences-updated", onUpdated);
    }
  });
});
