import React from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";

export function AnimatedPage({ children, pageKey }) {
  const enableAnim = useSelector(sel.enableAnimations);
  const contentHeightPage = pageKey === "revision" || pageKey === "revision-metadata" || pageKey === "maitrise-ayat";
  return (
    <div
      key={pageKey}
      className={`page-container${enableAnim ? " page-anim" : ""}${contentHeightPage ? " page-container-content-height" : ""}`}
      style={{
        flex: contentHeightPage ? "0 0 auto" : 1,
        display: "flex",
        flexDirection: "column",
        overflow: contentHeightPage ? "visible" : "hidden",
        minWidth: 0,
        minHeight: contentHeightPage ? "auto" : 0,
        width: "100%",
        height: contentHeightPage ? "auto" : "100%",
      }}
    >
      {children}
    </div>
  );
}

export function AnimatedSubmenu({ isOpen, children }) {
  if (!isOpen) return null;
  return <div className="submenu-anim-wrap">{children}</div>;
}
