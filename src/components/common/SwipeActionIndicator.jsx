import React from "react";

const DIRECTION_ICON = {
  left: "←",
  right: "→",
  down: "↓",
};

/**
 * Reusable live swipe action indicator showing the action about to be executed,
 * progress toward its trigger threshold, and an immediate cancel button.
 */
export const SwipeActionIndicator = React.memo(function SwipeActionIndicator({
  preview,
  onCancel,
}) {
  if (!preview || !preview.visible) return null;

  const isCancelled = Boolean(preview.cancelled);
  const isArmed = Boolean(preview.armed) && !isCancelled;
  const isBoundary = preview.action === "boundary";
  const direction = preview.direction || "left";
  const progressPct = Math.round(Math.max(0, Math.min(1, Number(preview.progress) || 0)) * 100);
  const icon = isCancelled ? "✕" : isBoundary ? "⛔" : (DIRECTION_ICON[direction] || "↔");

  const handleCancel = (e) => {
    e.stopPropagation();
    if (e.cancelable && typeof e.preventDefault === "function") {
      e.preventDefault();
    }
    onCancel?.();
  };

  return (
    <div
      className={[
        "swipe-action-indicator",
        `is-${isCancelled ? "cancelled" : isBoundary ? "boundary" : isArmed ? "armed" : "pending"}`,
        `dir-${direction}`,
      ].join(" ")}
      data-testid="swipe-action-indicator"
      data-swipe-action={preview.action || "none"}
      data-swipe-armed={isArmed ? "true" : "false"}
      data-swipe-cancelled={isCancelled ? "true" : "false"}
      data-swipe-direction={direction}
      role="status"
      aria-live="polite"
    >
      <div className="swipe-action-icon" aria-hidden="true">
        {icon}
      </div>

      <div className="swipe-action-body">
        <div className="swipe-action-meta">
          {preview.badge && (
            <span className="swipe-action-badge">{preview.badge}</span>
          )}
          <span className="swipe-action-title">{preview.title}</span>
        </div>
        {preview.subtitle && (
          <div className="swipe-action-subtitle">{preview.subtitle}</div>
        )}
        {preview.nextTierHint && !isCancelled && (
          <div className="swipe-action-next-tier">
            ⟶ + loin : {preview.nextTierHint}
          </div>
        )}
        {!isCancelled && (
          <div className="swipe-action-progress-track" aria-hidden="true">
            <div
              className="swipe-action-progress-fill"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        )}
      </div>

      {!isCancelled && typeof onCancel === "function" && (
        <button
          type="button"
          className="swipe-action-cancel-btn"
          data-testid="swipe-preview-cancel"
          aria-label="Annuler le swipe"
          onTouchStart={handleCancel}
          onPointerDown={handleCancel}
          onClick={handleCancel}
        >
          ✕ Annuler
        </button>
      )}
    </div>
  );
});

export default SwipeActionIndicator;
