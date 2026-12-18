import React from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";

// ─── STYLES ───────────────────────────────────────────────────────────────────
export const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Amiri:wght@400;700&family=Cinzel:wght@400;600;700&display=swap');

  /* ── TOKENS ─────────────────────────────────────────────────────── */
  :root {
    --bg:#0c0e14; --surface:#13161f; --surface2:#1a1e2a; --surface3:#222736;
    --border:#2a2f40; --border2:#363c52;
    --gold:#c9a84c; --gold2:#e8c96e; --gold3:#f5e0a0;
    --teal:#3eb8a0; --teal2:#56d4bc; --red:#e05a5a; --green:#4caf81; --green2:#6fcf9a;
    --text:#e8e4d8; --text2:#a89f8c; --text3:#6e6659;
    --learned-bg:#1a2e20; --learned-border:#2d5a38; --highlight:rgba(201,168,76,.18);
    --sidebar-w:280px; --player-h:64px; --player-loop-h:50px;
    --header-h:calc(48px + env(safe-area-inset-top, 0px));
    --radius:8px; --radius-sm:5px;
    --transition:.18s ease;
    --ayat-font-size:26px;
  }
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  html{font-size:16px;}
  body{background:var(--bg);color:var(--text);font-family:'Cinzel',serif;min-height:100dvh;overflow-x:hidden;-webkit-tap-highlight-color:transparent;}
  ::-webkit-scrollbar{width:4px;}
  ::-webkit-scrollbar-track{background:var(--surface);}
  ::-webkit-scrollbar-thumb{background:var(--border2);border-radius:2px;}
  .app{display:flex;flex-direction:column;height:100dvh;overflow:hidden;}

  /* ── GLOBAL BUTTON FEEDBACK ───────────────────────────────────────── */
  button:not(:disabled) {
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }
  button:active:not(:disabled) {
    filter: brightness(1.18) saturate(1.08);
    box-shadow: inset 0 2px 6px rgba(0,0,0,.22);
  }
  button:focus-visible {
    outline: 2px solid var(--teal2);
    outline-offset: 3px;
    box-shadow: 0 0 0 4px rgba(86,212,188,.16);
    position: relative;
    z-index: 1;
  }
  button:disabled,
  button[aria-disabled="true"] {
    cursor: not-allowed !important;
    opacity: .48;
    filter: saturate(.55);
  }
  @media (prefers-reduced-motion: reduce) {
    button, button::before, button::after {
      scroll-behavior: auto !important;
      animation-duration: .01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: .01ms !important;
    }
  }

  /* ── HEADER ──────────────────────────────────────────────────────── */
  .header{
    background:linear-gradient(180deg,rgba(16,19,30,0.92) 0%,rgba(10,12,20,0.97) 100%);
    backdrop-filter:blur(24px) saturate(180%);
    -webkit-backdrop-filter:blur(24px) saturate(180%);
    border-bottom:1px solid rgba(201,168,76,.18);
    padding:max(env(safe-area-inset-top, 0px), 0px) 12px 0 12px;
    height:var(--header-h);
    display:flex; align-items:center; justify-content:space-between; gap:8px;
    flex-shrink:0; position:relative; z-index:200;
    box-shadow:0 4px 20px rgba(0,0,0,.45);
    user-select:none;
  }
  .header::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent 0%,rgba(201,168,76,.5) 50%,transparent 100%);}
  .header::after{content:'';position:absolute;bottom:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent 0%,rgba(201,168,76,.25) 50%,transparent 100%);}
  
  .header-left{display:flex;align-items:center;gap:8px;flex-shrink:0;}
  .header-menu-btn{display:flex;width:34px;height:34px;border-radius:9px;border:1px solid rgba(201,168,76,.22);background:rgba(201,168,76,.06);color:var(--text2);cursor:pointer;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;transition:all .2s cubic-bezier(0.4, 0, 0.2, 1);-webkit-tap-highlight-color:transparent;}
  .header-menu-btn:hover{border-color:rgba(201,168,76,.6);color:var(--gold2);background:rgba(201,168,76,.14);box-shadow:0 0 12px rgba(201,168,76,.2);}
  .header-menu-btn:active{transform:scale(0.94);}
  
  .header-logo{display:flex;flex-direction:column;align-items:flex-start;line-height:1.05;font-size:14px;font-weight:700;letter-spacing:2px;color:var(--gold2);flex-shrink:0;text-shadow:0 0 16px rgba(201,168,76,.35);cursor:pointer;}
  .header-logo span.logo-highlight{color:var(--teal);text-shadow:0 0 14px rgba(62,184,160,.45);}
  .header-logo .header-subtitle{font-size:6px;letter-spacing:2.5px;color:var(--text3);font-family:'Cinzel',serif;opacity:.8;}
  .header-bismillah{font-family:'Amiri Quran',serif;font-size:18px;color:var(--gold);opacity:.7;margin-left:auto;direction:rtl;}

  /* ── HEADER PAGE NAV ──────────────────────────────────────────────── */
  .header-nav{display:flex;align-items:center;gap:3px;flex:1;max-width:500px;min-width:0;background:rgba(255,255,255,.03);border-radius:10px;padding:2.5px;border:1px solid rgba(255,255,255,.06);box-shadow:inset 0 1px 3px rgba(0,0,0,.3);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
  .header-nav::-webkit-scrollbar{display:none;}
  
  .header-nav-btn{font-family:'Cinzel',serif;font-size:8.5px;font-weight:600;letter-spacing:.8px;padding:5px 9px;border:1px solid transparent;background:transparent;color:var(--text3);cursor:pointer;border-radius:7px;transition:all .2s cubic-bezier(0.4, 0, 0.2, 1);white-space:nowrap;flex:1 0 max-content;min-width:max-content;display:flex;align-items:center;justify-content:center;gap:5px;-webkit-tap-highlight-color:transparent;}
  .header-nav-btn:hover{color:var(--text2);background:rgba(255,255,255,.06);}
  .header-nav-btn:active{transform:scale(0.96);}
  .header-nav-btn .nav-icon{font-size:13px;line-height:1;display:inline-flex;align-items:center;justify-content:center;}
  .header-nav-btn.active-quran{background:linear-gradient(135deg,rgba(201,168,76,.22),rgba(201,168,76,.1));color:var(--gold2);border-color:rgba(201,168,76,.3);box-shadow:0 2px 10px rgba(201,168,76,.18),inset 0 1px 0 rgba(201,168,76,.2);}
  .header-nav-btn.active-prononciation{background:linear-gradient(135deg,rgba(62,184,160,.22),rgba(62,184,160,.1));color:var(--teal2);border-color:rgba(62,184,160,.3);box-shadow:0 2px 10px rgba(62,184,160,.18),inset 0 1px 0 rgba(62,184,160,.2);}
  .header-nav-btn.active-dashboard{background:linear-gradient(135deg,rgba(111,207,154,.22),rgba(111,207,154,.1));color:var(--green2);border-color:rgba(111,207,154,.3);box-shadow:0 2px 10px rgba(111,207,154,.18),inset 0 1px 0 rgba(111,207,154,.2);}
  .header-nav-btn.active-concordance{background:linear-gradient(135deg,rgba(201,168,76,.22),rgba(201,168,76,.1));color:var(--gold2);border-color:rgba(201,168,76,.3);box-shadow:0 2px 10px rgba(201,168,76,.18),inset 0 1px 0 rgba(201,168,76,.2);}
  .header-nav-btn.active-collections{background:linear-gradient(135deg,rgba(200,120,255,.22),rgba(200,120,255,.1));color:#c878ff;border-color:rgba(200,120,255,.3);box-shadow:0 2px 10px rgba(200,120,255,.18),inset 0 1px 0 rgba(200,120,255,.2);}
  .header-nav-btn.active-revision{background:linear-gradient(135deg,rgba(86,212,188,.22),rgba(86,212,188,.1));color:var(--teal2);border-color:rgba(86,212,188,.3);box-shadow:0 2px 10px rgba(86,212,188,.18),inset 0 1px 0 rgba(86,212,188,.2);}

  /* ── RIGHT ACTION BUTTONS & USER MENU ────────────────────────────── */
  .header-actions{display:flex;align-items:center;gap:6px;flex:0 1 auto;min-width:0;max-width:100%;position:relative;}
  .voice-btn{width:34px;height:34px;border-radius:9px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.035);color:var(--text2);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;transition:all .2s cubic-bezier(0.4, 0, 0.2, 1);flex-shrink:0;-webkit-tap-highlight-color:transparent;}
  .voice-btn:hover{border-color:rgba(201,168,76,.4);color:var(--gold2);background:rgba(201,168,76,.1);}
  .voice-btn:active{transform:scale(0.94);}
  .voice-btn.listening{border-color:var(--red);color:var(--red);animation:pulse 1.2s ease-in-out infinite;background:rgba(224,90,90,.14);}
  @keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(224,90,90,.45);}50%{box-shadow:0 0 0 8px rgba(224,90,90,0);}}

  .header-tool-btn{
    display:inline-flex; align-items:center; gap:5px;
    height:34px; padding:0 10px; border-radius:9px;
    border:1px solid rgba(201,168,76,.25);
    background:rgba(201,168,76,.06);
    color:var(--gold2);
    cursor:pointer;
    font-family:'Cinzel',serif; font-size:9px; font-weight:600; letter-spacing:.8px;
    transition:all .2s cubic-bezier(0.4, 0, 0.2, 1);
    flex-shrink:0; position:relative;
    -webkit-tap-highlight-color:transparent;
  }
  .header-tool-btn:hover{
    border-color:rgba(201,168,76,.55);
    background:rgba(201,168,76,.14);
    box-shadow:0 0 12px rgba(201,168,76,.2);
  }
  .header-tool-btn:active{transform:scale(0.95);}
  .header-tool-btn.active{
    border-color:var(--teal);
    background:rgba(62,184,160,.12);
    color:var(--teal2);
  }
  .tool-active-dot{
    position:absolute; top:3px; right:3px;
    width:6px; height:6px; border-radius:50%;
    background:var(--teal);
    box-shadow:0 0 6px var(--teal);
  }
  .header-tool-btn .tool-icon{ font-size:13px; line-height:1; }

  /* ── Header UX Mode Badge ── */
  .header-ux-badge {
    display: inline-flex !important;
    align-items: center !important;
    gap: 5px !important;
    height: 32px !important;
    padding: 0 10px !important;
    border-radius: 9px !important;
    font-family: 'Cinzel', serif !important;
    font-size: 9.5px !important;
    font-weight: 700 !important;
    letter-spacing: .8px !important;
    cursor: pointer !important;
    white-space: nowrap !important;
    flex-shrink: 0 !important;
    border: 1.5px solid rgba(201, 168, 76, 0.45) !important;
    background: rgba(201, 168, 76, 0.12) !important;
    color: var(--gold2) !important;
    transition: all .2s cubic-bezier(0.4, 0, 0.2, 1) !important;
    -webkit-tap-highlight-color: transparent !important;
  }
  .header-ux-badge:hover {
    border-color: var(--gold) !important;
    background: rgba(201, 168, 76, 0.22) !important;
    box-shadow: 0 0 12px rgba(201, 168, 76, 0.3) !important;
    transform: translateY(-1px);
  }
  .header-ux-badge:active {
    transform: scale(0.96);
  }
  .header-ux-badge.ux-beginner {
    border-color: rgba(245, 158, 11, 0.6) !important;
    background: rgba(245, 158, 11, 0.18) !important;
    color: #f59e0b !important;
  }
  .header-ux-badge.ux-child {
    border-color: rgba(255, 183, 3, 0.6) !important;
    background: rgba(255, 183, 3, 0.18) !important;
    color: #ffb703 !important;
  }
  .header-ux-badge.ux-expert {
    border-color: rgba(200, 120, 255, 0.6) !important;
    background: rgba(200, 120, 255, 0.18) !important;
    color: #c878ff !important;
  }
  .header-ux-badge .ux-badge-icon {
    font-size: 13px !important;
    line-height: 1 !important;
  }
  .header-ux-badge .ux-badge-label {
    display: inline-block !important;
    font-weight: 700 !important;
  }
  .header-ux-badge .ux-badge-chevron {
    font-size: 9px !important;
    opacity: 0.75 !important;
  }

  /* ── Header Compact Mode Toggle Button ── */
  .header-compact-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 32px;
    min-width: 32px;
    padding: 0 9px;
    border-radius: 9px;
    font-family: 'Cinzel', serif;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: .7px;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.04);
    color: var(--text2);
    transition: all .18s ease;
    -webkit-tap-highlight-color: transparent;
  }
  .header-compact-btn:hover {
    border-color: rgba(62, 184, 160, 0.55);
    color: var(--teal2);
    background: rgba(62, 184, 160, 0.12);
  }
  .header-compact-btn.active {
    border-color: var(--teal);
    background: rgba(62, 184, 160, 0.22);
    color: var(--teal2);
    box-shadow: 0 0 10px rgba(62, 184, 160, 0.28);
  }
  .header-compact-btn .compact-icon {
    font-size: 13px;
    line-height: 1;
  }

  .header-user-btn{display:flex;align-items:center;justify-content:center;padding:2px;border-radius:50%;border:1.5px solid rgba(201,168,76,.35);background:transparent;cursor:pointer;transition:all .2s cubic-bezier(0.4, 0, 0.2, 1);flex-shrink:0;-webkit-tap-highlight-color:transparent;}
  .header-user-btn:hover,.header-user-btn.active{border-color:var(--gold2);box-shadow:0 0 12px rgba(201,168,76,.35);transform:scale(1.05);}
  .header-avatar{width:30px;height:30px;border-radius:50%;object-fit:cover;}
  .header-avatar-placeholder{width:30px;height:30px;border-radius:50%;background:linear-gradient(135deg,#c9a84c,#e8c96e);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#0c0e14;font-family:'Cinzel',serif;}

  /* Dropdown User Menu */
  .header-user-menu{position:absolute;top:calc(100% + 8px);right:0;width:250px;background:rgba(19,22,31,.97);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid rgba(201,168,76,.25);border-radius:14px;box-shadow:0 12px 36px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.05);padding:8px;z-index:300;display:flex;flex-direction:column;gap:4px;animation:menuFadeIn .2s cubic-bezier(0.16, 1, 0.3, 1);}
  @keyframes menuFadeIn{from{opacity:0;transform:translateY(-8px) scale(0.96);}to{opacity:1;transform:translateY(0) scale(1);}}
  .user-menu-header{padding:8px 10px 10px 10px;border-bottom:1px solid rgba(255,255,255,.06);margin-bottom:4px;}
  .user-menu-name{font-family:'Cinzel',serif;font-size:11px;font-weight:600;color:var(--gold2);letter-spacing:.8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .user-menu-email{font-size:9.5px;color:var(--text3);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .user-menu-item{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:8px;border:none;background:transparent;color:var(--text);cursor:pointer;font-family:'Cinzel',serif;font-size:10px;letter-spacing:.5px;transition:all .15s ease;text-align:left;width:100%;}
  .user-menu-item:hover{background:rgba(201,168,76,.1);color:var(--gold2);}
  .user-menu-item .menu-left{display:flex;align-items:center;gap:8px;}
  .user-menu-badge{font-size:8px;padding:2px 6px;border-radius:6px;letter-spacing:.5px;}
  .user-menu-badge.on{background:rgba(62,184,160,.2);color:var(--teal2);border:1px solid rgba(62,184,160,.4);}
  .user-menu-badge.off{background:rgba(255,255,255,.05);color:var(--text3);}
  .user-menu-item.logout{color:var(--red);border-top:1px solid rgba(255,255,255,.06);margin-top:4px;padding-top:10px;}
  .user-menu-item.logout:hover{background:rgba(224,90,90,.1);color:#ff7b7b;}

  /* ── TOAST ────────────────────────────────────────────────────────── */
  .voice-toast{position:fixed;top:calc(var(--header-h) + 10px);left:50%;transform:translateX(-50%);background:var(--surface3);border:1px solid var(--border2);border-radius:var(--radius);padding:9px 18px;font-size:11px;letter-spacing:1px;color:var(--text2);z-index:500;display:flex;align-items:center;gap:10px;max-width:min(420px,90vw);box-shadow:0 8px 32px rgba(0,0,0,.4);}
  .voice-toast.success{border-color:var(--teal);color:var(--teal);}
  .voice-toast.error{border-color:var(--red);color:var(--red);}
  .voice-toast .transcript{color:var(--gold2);font-style:italic;}
  .voice-dot{width:8px;height:8px;border-radius:50%;background:var(--red);animation:pulse-dot 1s infinite;flex-shrink:0;}
  @keyframes pulse-dot{0%,100%{opacity:1;}50%{opacity:.3;}}

  /* ── VOICE HELP ───────────────────────────────────────────────────── */
  .voice-help{position:fixed;top:calc(var(--header-h) + 10px);right:12px;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius);padding:14px 18px;z-index:400;max-width:260px;box-shadow:0 8px 32px rgba(0,0,0,.4);}
  .voice-help-title{font-size:10px;letter-spacing:2px;color:var(--gold);margin-bottom:10px;}
  .voice-help-cmd{font-size:10px;letter-spacing:.5px;color:var(--text3);padding:3px 0;display:flex;gap:8px;align-items:baseline;}
  .voice-help-ex{color:var(--text2);font-size:10px;}

  /* ── BODY / SIDEBAR ───────────────────────────────────────────────── */
  .body{display:flex;flex:1;overflow:hidden;position:relative;}

  .sidebar{
    width:var(--sidebar-w); background:var(--surface);
    border-right:1px solid var(--border);
    display:flex; flex-direction:column;
    flex-shrink:0; overflow:hidden;
    transition:transform var(--transition), width var(--transition);
  }
  /* On non-quran pages sidebar floats as a full-height drawer */
  .sidebar.sidebar-floating{
    position:absolute;left:0;top:0;bottom:0;z-index:300;
    transform:translateX(-100%);box-shadow:4px 0 24px rgba(0,0,0,.4);
    visibility:hidden;pointer-events:none;
    transition:transform var(--transition), visibility 0s linear .18s;
  }
  .sidebar.sidebar-floating.open{transform:translateX(0);visibility:visible;pointer-events:auto;transition:transform var(--transition), visibility 0s linear 0s;}
  /* On quran page desktop (non-floating): toggle width on open/close */
  @media (min-width:641px){
    .sidebar:not(.sidebar-floating):not(.open){
      width:0 !important;
      min-width:0 !important;
      border-right:none !important;
      overflow:hidden !important;
      visibility:hidden;
      pointer-events:none;
    }
    .sidebar:not(.sidebar-floating).open{
      width:var(--sidebar-w) !important;
      visibility:visible;
      pointer-events:auto;
    }
  }
  .sidebar-overlay{display:none;position:absolute;inset:0;z-index:299;background:rgba(0,0,0,.4);}
  .sidebar-overlay.open{display:block;}
  @media (min-width:641px){.sidebar-overlay.open{pointer-events:none;background:transparent;}}
  .sidebar-search{padding:12px;border-bottom:1px solid var(--border);}
  .sidebar-search input{width:100%;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px 12px;color:var(--text);font-family:'Cinzel',serif;font-size:11px;letter-spacing:1px;outline:none;transition:border-color var(--transition);}
  .sidebar-search input:focus{border-color:var(--gold);}
  .sidebar-search input::placeholder{color:var(--text3);}
  .sidebar-list{overflow-y:auto;flex:1;}
  .surah-item{display:flex;align-items:center;gap:12px;padding:11px 16px;cursor:pointer;border-bottom:1px solid rgba(42,47,64,.5);transition:background var(--transition);position:relative;}
  .surah-item:hover{background:var(--surface2);}
  .surah-item.active{background:var(--surface3);}
  .surah-item.fully-learned{background:rgba(26,46,32,.45);border-right:2px solid var(--green);}
  .surah-item.fully-learned .surah-name-en{color:var(--green2);}
  .surah-item.fully-learned .surah-num{color:var(--green);border-color:var(--green);}
  .surah-item.fully-learned .surah-meta::before{content:'✓ ';color:var(--green);}
  .surah-item.active::before{content:'';position:absolute;left:0;top:0;bottom:0;width:3px;background:linear-gradient(to bottom,var(--gold),var(--teal));border-radius:0 2px 2px 0;}
  .surah-num{width:30px;height:30px;background:var(--surface2);border:1px solid var(--border);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--gold);font-weight:600;flex-shrink:0;}
  .surah-active .surah-num{background:var(--gold);color:var(--bg);border-color:var(--gold);}
  .surah-info{flex:1;min-width:0;}
  .surah-name-en{font-size:11px;letter-spacing:1px;color:var(--text);font-weight:600;}
  .surah-meta{font-size:9px;color:var(--text3);letter-spacing:.5px;margin-top:2px;}
  .surah-name-ar{font-family:'Amiri',serif;font-size:16px;color:var(--gold);direction:rtl;}

  /* ── MAIN AREA ────────────────────────────────────────────────────── */
  .main{flex:1 1 0;display:flex;flex-direction:column;overflow:hidden;min-width:0;min-height:0;height:auto;width:100%;position:relative;}
  .surah-header{background:linear-gradient(180deg,var(--surface),var(--bg));border-bottom:1px solid var(--border);padding:4px 12px;flex-shrink:0;text-align:center;}
  .surah-header-ornament{font-family:'Amiri Quran',serif;font-size:18px;color:var(--gold2);direction:rtl;line-height:1.15;}
  .surah-header-title{font-size:8px;letter-spacing:1.5px;color:var(--gold);margin-top:1px;opacity:.85;}
  .surah-header-sub{font-size:7.5px;color:var(--text3);letter-spacing:1.5px;margin-top:1px;}
  .bismillah-line{font-family:'Amiri Quran',serif;font-size:17px;color:var(--gold);direction:rtl;text-align:center;padding:5px 14px;border-bottom:1px solid var(--border);background:var(--surface);flex-shrink:0;opacity:.85;}

  /* ══════════════════════════════════════════════════════════════════
     MODERN MOBILE-FIRST SURAH HEADER & CONTROLS (ULTRA-COMPACT)
  ══════════════════════════════════════════════════════════════════ */
  .m-surah-header-container {
    flex-shrink: 0;
    position: relative;
    z-index: 30;
    background: linear-gradient(180deg, rgba(19, 22, 31, 0.98) 0%, rgba(12, 14, 20, 0.96) 100%);
    border-bottom: 1px solid rgba(201, 168, 76, 0.22);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
  }

  /* Ultra-Compact Surah Card (Height / 2) */
  .m-surah-card-compact {
    padding: 4px 8px 3px 8px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    background: radial-gradient(ellipse at 50% 0%, rgba(201, 168, 76, 0.08) 0%, transparent 75%);
  }

  .m-surah-compact-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    min-height: 32px;
  }

  .m-compact-nav-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(201, 168, 76, 0.25);
    color: var(--gold2);
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.15s ease;
    -webkit-tap-highlight-color: transparent;
    line-height: 1;
  }
  .m-compact-nav-btn:hover:not(:disabled) {
    background: rgba(201, 168, 76, 0.2);
    border-color: var(--gold);
    box-shadow: 0 0 8px rgba(201, 168, 76, 0.3);
  }
  .m-compact-nav-btn:active:not(:disabled) {
    transform: scale(0.92);
  }
  .m-compact-nav-btn.disabled, .m-compact-nav-btn:disabled {
    opacity: 0.25;
    cursor: not-allowed;
    border-color: rgba(255, 255, 255, 0.06);
    color: var(--text3);
  }

  /* Center clickable surah title */
  .m-surah-title-edit-slot {
    flex: 1 1 0;
    min-width: 0;
  }
  .m-surah-title-edit-slot > .m-surah-compact-title {
    width: 100%;
    min-width: 0;
  }
  .m-surah-compact-title {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    flex: 1;
    min-width: 0;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 6px;
    transition: background 0.15s ease;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .m-surah-compact-title:hover {
    background: rgba(201, 168, 76, 0.08);
  }

  .m-compact-num {
    font-family: 'Cinzel', serif;
    font-size: 8px;
    font-weight: 700;
    color: var(--gold);
    padding: 1px 4px;
    border-radius: 4px;
    background: rgba(201, 168, 76, 0.12);
    border: 1px solid rgba(201, 168, 76, 0.3);
    flex-shrink: 0;
  }
  .m-compact-ar {
    font-family: 'Amiri Quran', serif;
    font-size: clamp(16px, 4vw, 20px);
    color: var(--gold2);
    direction: rtl;
    line-height: 1.1;
    text-shadow: 0 0 10px rgba(201, 168, 76, 0.25);
    flex-shrink: 0;
  }
  .m-compact-en {
    font-family: 'Cinzel', serif;
    font-size: 9.5px;
    font-weight: 700;
    color: var(--text);
    letter-spacing: 0.5px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .m-compact-meta {
    font-family: 'Cinzel', serif;
    font-size: 7.5px;
    color: var(--text3);
    letter-spacing: 0.4px;
    flex-shrink: 0;
  }
  .m-compact-chevron {
    font-size: 7px;
    color: var(--gold);
    opacity: 0.7;
    flex-shrink: 0;
  }

  /* Quick status & right buttons */
  .m-surah-compact-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .m-compact-mastery {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1px 5px;
    border-radius: 8px;
    border: 1px solid;
    font-family: 'Cinzel', serif;
    font-size: 8px;
    font-weight: 700;
    background: rgba(255, 255, 255, 0.04);
    line-height: 1.3;
    white-space: nowrap;
  }

  .m-compact-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: var(--text3);
    font-size: 11px;
    cursor: pointer;
    transition: all 0.15s ease;
    -webkit-tap-highlight-color: transparent;
    line-height: 1;
  }
  .m-compact-icon-btn:hover {
    color: var(--text);
    border-color: rgba(255, 255, 255, 0.25);
  }
  .m-compact-icon-btn.learned.active {
    background: rgba(76, 175, 129, 0.18);
    border-color: var(--green);
    color: var(--green);
    font-weight: 700;
  }
  .m-compact-icon-btn.info.active {
    background: rgba(201, 168, 76, 0.18);
    border-color: var(--gold);
    color: var(--gold2);
  }

  /* Row 2: Slim Bismillah Banner */
  .m-compact-bismillah-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 1px 0 2px 0;
    border-top: 1px dashed rgba(201, 168, 76, 0.15);
    line-height: 1;
  }
  .m-compact-bism-text {
    font-family: 'Amiri Quran', serif;
    font-size: clamp(13px, 3.2vw, 16px);
    color: var(--gold);
    direction: rtl;
    line-height: 1.1;
    text-shadow: 0 0 8px rgba(201, 168, 76, 0.25);
    white-space: nowrap;
  }
  .m-bism-ornament {
    color: rgba(201, 168, 76, 0.4);
    font-size: 6.5px;
  }

  /* Expandable Info Grid */
  .m-surah-info-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(68px, 1fr));
    gap: 4px;
    margin-top: 3px;
    padding: 5px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.06);
    animation: panelDropdownIn 0.18s ease-out forwards;
  }
  .m-info-stat-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 3px 4px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
    text-align: center;
  }
  .m-stat-num {
    font-size: 10px;
    font-weight: 700;
    font-family: 'Cinzel', serif;
    line-height: 1;
  }
  .m-stat-tag {
    font-size: 5.5px;
    letter-spacing: 0.5px;
    color: var(--text3);
    margin-top: 2px;
    white-space: nowrap;
  }

  /* ── Action Toolbar (Ultra-Compact) ── */
  .m-surah-actions-bar {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    min-height: 28px;
    background: rgba(20, 23, 33, 0.92);
    border-top: 1px solid rgba(255, 255, 255, 0.05);
    border-bottom: 1px solid rgba(0, 0, 0, 0.4);
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    flex-shrink: 0;
  }
  .m-surah-actions-bar::-webkit-scrollbar {
    display: none;
  }
  .m-action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 24px;
    padding: 0 7px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.09);
    color: var(--text2);
    font-family: 'Cinzel', serif;
    font-size: 8px;
    letter-spacing: 0.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
    -webkit-tap-highlight-color: transparent;
  }
  .m-action-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text);
  }
  .m-action-btn:active {
    transform: scale(0.96);
  }
  .m-action-btn.active {
    background: rgba(201, 168, 76, 0.15);
    border-color: rgba(201, 168, 76, 0.45);
    color: var(--gold2);
    box-shadow: 0 0 10px rgba(201, 168, 76, 0.15);
  }
  .m-action-btn.tajweed.active {
    background: rgba(91, 200, 245, 0.16);
    border-color: #5bc8f5;
    color: #5bc8f5;
  }
  .m-action-btn.lang.active {
    background: rgba(91, 200, 245, 0.16);
    border-color: #5bc8f5;
    color: #5bc8f5;
  }
  .m-action-btn.mastery-filter.active {
    background: rgba(62, 184, 160, 0.18);
    border-color: var(--teal);
    color: var(--teal2);
    box-shadow: 0 0 10px rgba(62, 184, 160, 0.2);
  }
  .m-act-icon {
    font-size: 11px;
    line-height: 1;
  }
  .m-act-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1px 4px;
    border-radius: 6px;
    background: rgba(91, 200, 245, 0.25);
    color: #5bc8f5;
    font-size: 7.5px;
    font-weight: 700;
  }
  .m-act-counter {
    font-size: 7.5px;
    color: var(--gold2);
    opacity: 0.9;
  }
  .m-act-chevron {
    font-size: 6.5px;
    opacity: 0.6;
    margin-left: 1px;
  }

  /* Inline Header Font Size Controls */
  .m-fontsize-bar-ctrl {
    display: inline-flex;
    align-items: center;
    height: 24px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(201, 168, 76, 0.28);
    overflow: hidden;
    flex-shrink: 0;
  }
  .m-fontsize-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    padding: 0 7px;
    background: transparent;
    border: none;
    color: var(--gold2);
    font-family: 'Cinzel', serif;
    font-size: 8.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
    -webkit-tap-highlight-color: transparent;
  }
  .m-fontsize-btn:hover:not(:disabled) {
    background: rgba(201, 168, 76, 0.18);
  }
  .m-fontsize-btn:active:not(:disabled) {
    background: rgba(201, 168, 76, 0.28);
  }
  .m-fontsize-btn:disabled {
    opacity: 0.3;
    cursor: not-allowed;
  }
  .m-fontsize-badge {
    font-family: 'Cinzel', serif;
    font-size: 8px;
    font-weight: 700;
    color: var(--text2);
    padding: 0 5px;
    border-left: 1px solid rgba(255, 255, 255, 0.08);
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    cursor: pointer;
    user-select: none;
    line-height: 24px;
  }
  .m-fontsize-badge:hover {
    color: var(--gold2);
  }

  /* Inline Jump Stepper */
  .m-jump-panel {
    padding: 8px 12px;
    background: linear-gradient(180deg, #151824 0%, #0d0f17 100%);
    border-bottom: 1px solid rgba(201, 168, 76, 0.3);
    animation: panelDropdownIn 0.18s ease-out forwards;
  }
  .m-jump-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 7.5px;
    letter-spacing: 1px;
    color: var(--gold);
    font-family: 'Cinzel', serif;
    font-weight: 700;
    margin-bottom: 6px;
  }
  .m-close-inline-btn {
    background: none;
    border: none;
    color: var(--text3);
    cursor: pointer;
    font-size: 11px;
    padding: 2px 5px;
  }
  .m-jump-controls-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .m-jump-step-btn {
    width: 34px;
    height: 32px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: var(--text);
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .m-jump-step-btn:active {
    transform: scale(0.93);
    background: rgba(255, 255, 255, 0.1);
  }
  .m-jump-input {
    flex: 1;
    height: 32px;
    text-align: center;
    font-family: 'Cinzel', serif;
    font-size: 14px;
    font-weight: 700;
    color: var(--gold2);
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(201, 168, 76, 0.4);
    border-radius: 6px;
    outline: none;
  }
  .m-jump-confirm-btn {
    height: 32px;
    padding: 0 12px;
    border-radius: 6px;
    background: linear-gradient(135deg, rgba(201, 168, 76, 0.25), rgba(201, 168, 76, 0.1));
    border: 1px solid var(--gold);
    color: var(--gold2);
    font-family: 'Cinzel', serif;
    font-size: 8.5px;
    font-weight: 700;
    letter-spacing: 0.8px;
    cursor: pointer;
    white-space: nowrap;
  }
  .m-jump-shortcuts {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: 6px;
  }
  .m-jump-shortcuts button {
    flex: 1;
    padding: 4px 6px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.07);
    color: var(--text3);
    font-size: 7.5px;
    font-family: 'Cinzel', serif;
    cursor: pointer;
    transition: all 0.15s;
  }
  .m-jump-shortcuts button:hover {
    color: var(--gold2);
    border-color: rgba(201, 168, 76, 0.3);
  }

  /* Timestamps Sub-Bar */
  .m-ts-sub-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 12px;
    background: #0f121a;
    border-bottom: 1px solid var(--border);
    flex-wrap: wrap;
    animation: panelDropdownIn 0.18s ease-out forwards;
  }
  .m-ts-reciter-info {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 8px;
    color: var(--text2);
    font-family: 'Cinzel', serif;
  }
  .m-ts-reciter-name {
    font-weight: 600;
  }
  .m-ts-progress-container {
    flex: 1;
    min-width: 60px;
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .m-ts-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--gold), var(--teal));
    transition: width 0.25s;
  }
  .m-ts-actions {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-left: auto;
  }
  .m-ts-upload-btn {
    display: inline-flex;
    align-items: center;
    padding: 3px 8px;
    border-radius: 5px;
    border: 1px dashed rgba(201, 168, 76, 0.4);
    background: rgba(201, 168, 76, 0.06);
    color: var(--gold2);
    font-size: 8px;
    font-family: 'Cinzel', serif;
    cursor: pointer;
  }
  .m-ts-upload-btn input {
    display: none;
  }
  .m-ts-clear-btn {
    padding: 3px 7px;
    border-radius: 5px;
    border: 1px solid rgba(224, 90, 90, 0.4);
    background: rgba(224, 90, 90, 0.08);
    color: var(--red);
    font-size: 7.5px;
    font-family: 'Cinzel', serif;
    cursor: pointer;
  }

  /* ── Mobile Drawers (Tajweed, Options, Language) ── */
  .m-surah-drawer-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.72);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    z-index: 490;
    animation: fadeIn 0.2s ease-out;
  }

  .m-bottom-drawer {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 500;
    background: linear-gradient(180deg, #181c28 0%, #10131d 100%);
    border-top: 1px solid rgba(201, 168, 76, 0.35);
    border-top-left-radius: 20px;
    border-top-right-radius: 20px;
    box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.7), 0 0 20px rgba(201, 168, 76, 0.1);
    padding: 10px 14px calc(max(env(safe-area-inset-bottom, 0px), 16px));
    max-height: 82vh;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    animation: slideUpDrawer 0.22s cubic-bezier(0.2, 0, 0, 1) forwards;
  }
  @keyframes slideUpDrawer {
    from { transform: translateY(100%); }
    to { transform: translateY(0); }
  }
  @keyframes slideUpFade {
    from { transform: translate(-50%, 20px); opacity: 0; }
    to { transform: translate(-50%, 0); opacity: 1; }
  }
  @keyframes pulseDot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.35; transform: scale(0.8); }
  }

  .m-drawer-handle {
    width: 36px;
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.2);
    margin: 0 auto 4px auto;
  }
  .m-drawer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .m-drawer-title-group {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .m-drawer-icon {
    font-size: 14px;
  }
  .m-drawer-title {
    font-family: 'Cinzel', serif;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 1px;
    color: var(--gold2);
  }
  .m-drawer-count {
    font-size: 7.5px;
    padding: 1px 5px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
    color: var(--text3);
    font-family: 'Cinzel', serif;
  }
  .m-drawer-close {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: var(--text2);
    font-size: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  /* Tajweed Drawer List */
  .m-tajweed-rules-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .m-tajweed-rule-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid;
    cursor: pointer;
    transition: all 0.15s;
    -webkit-tap-highlight-color: transparent;
  }
  .m-tajweed-rule-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .m-tajweed-rule-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .m-tajweed-rule-arabic {
    font-family: 'Amiri Quran', serif;
    font-size: 16px;
    direction: rtl;
    color: var(--text);
  }
  .m-tajweed-rule-sub {
    font-size: 9.5px;
    color: var(--text2);
    font-family: 'Cinzel', serif;
  }
  .m-toggle-switch {
    width: 36px;
    height: 20px;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(0, 0, 0, 0.3);
    position: relative;
    transition: all 0.2s;
  }
  .m-toggle-knob {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--text3);
    position: absolute;
    top: 2px;
    left: 2px;
    transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
  }
  .m-toggle-switch.on .m-toggle-knob {
    left: 18px;
  }

  /* Options Drawer Grid */
  .m-options-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .m-option-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    cursor: pointer;
    text-align: left;
    transition: all 0.15s;
    -webkit-tap-highlight-color: transparent;
  }
  .m-option-card:hover {
    background: rgba(255, 255, 255, 0.06);
  }
  .m-option-card.active {
    background: rgba(201, 168, 76, 0.12);
    border-color: rgba(201, 168, 76, 0.45);
  }
  .m-opt-card-icon {
    font-size: 16px;
    width: 28px;
    text-align: center;
  }
  .m-opt-card-text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .m-opt-card-title {
    font-family: 'Cinzel', serif;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.8px;
    color: var(--text);
  }
  .m-option-card.active .m-opt-card-title {
    color: var(--gold2);
  }
  .m-opt-card-desc {
    font-size: 8px;
    color: var(--text3);
  }
  .m-opt-indicator {
    font-size: 8px;
    font-weight: 700;
    font-family: 'Cinzel', serif;
    padding: 2px 7px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.05);
    color: var(--text3);
  }
  .m-option-card.active .m-opt-indicator {
    background: rgba(201, 168, 76, 0.25);
    color: var(--gold2);
  }

  .m-drawer-extra-views {
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.06);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .m-extra-label {
    font-size: 7.5px;
    letter-spacing: 1px;
    color: var(--text3);
    font-family: 'Cinzel', serif;
  }
  .m-extra-btns-row {
    display: flex;
    gap: 6px;
  }
  .m-extra-view-btn {
    flex: 1;
    padding: 8px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: var(--text2);
    font-family: 'Cinzel', serif;
    font-size: 8.5px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
  }
  .m-extra-view-btn.gold {
    background: rgba(201, 168, 76, 0.12);
    border-color: rgba(201, 168, 76, 0.4);
    color: var(--gold2);
  }

  /* Languages Drawer */
  .m-languages-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
  }
  .m-lang-btn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    color: var(--text2);
    font-family: 'Cinzel', serif;
    font-size: 9.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
  }
  .m-lang-btn.active {
    background: rgba(91, 200, 245, 0.16);
    border-color: #5bc8f5;
    color: #5bc8f5;
    box-shadow: 0 0 10px rgba(91, 200, 245, 0.2);
  }
  .m-lang-check {
    font-weight: 900;
  }

  .m-drawer-footer-actions {
    display: flex;
    justify-content: flex-end;
    padding-top: 6px;
    border-top: 1px solid rgba(255, 255, 255, 0.06);
  }
  .m-btn-toggle-all, .m-btn-disable-trans {
    padding: 7px 14px;
    border-radius: 8px;
    border: 1px dashed rgba(201, 168, 76, 0.4);
    background: transparent;
    color: var(--gold2);
    font-family: 'Cinzel', serif;
    font-size: 8.5px;
    cursor: pointer;
  }
  .m-btn-disable-trans {
    border-color: rgba(224, 90, 90, 0.4);
    color: var(--red);
  }

  /* Desktop adaptive styling */
  @media (min-width: 641px) {
    .m-bottom-drawer {
      left: 50%;
      transform: translateX(-50%);
      bottom: auto;
      top: 50%;
      transform: translate(-50%, -50%);
      width: min(440px, 92vw);
      border-radius: 16px;
      animation: modalFadeIn 0.2s cubic-bezier(0.2, 0, 0, 1) forwards;
    }
    @keyframes modalFadeIn {
      from { opacity: 0; transform: translate(-50%, -46%) scale(0.96); }
      to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }
  }

  /* ── TS & OPTIONS BAR ───────────────────────────────────────────────── */
  .ts-global-bar{background:var(--surface2);border-bottom:1px solid var(--border);padding:2px 10px;display:flex;align-items:center;gap:5px;flex-shrink:0;position:relative;z-index:20;min-height:26px;}
  .panel-row{position:relative;}
  .panel-expand{
    position:absolute;top:calc(100% + 4px);left:0;z-index:150;
    min-width:280px;max-width:min(440px, calc(100vw - 24px));width:max-content;
    animation:panelDropdownIn .16s cubic-bezier(.2,0,0,1) forwards;
  }
  .panel-expand-right{
    left:auto;right:0;max-width:min(440px, calc(100vw - 24px));
  }
  @keyframes panelDropdownIn{
    from{opacity:0;transform:translateY(-5px) scale(0.98);}
    to{opacity:1;transform:translateY(0) scale(1);}
  }
  .tajweed-panel{
    display:flex;flex-direction:column;gap:6px;padding:8px 10px;
    background:linear-gradient(180deg, #181c28 0%, #10131d 100%);
    border-radius:10px;border:1px solid rgba(201,168,76,.28);
    box-shadow:0 12px 36px rgba(0,0,0,.65), 0 0 16px rgba(201,168,76,.08);
  }
  .panel-header-title{display:flex;align-items:center;justify-content:space-between;width:100%;padding-bottom:4px;border-bottom:1px solid rgba(255,255,255,.08);}
  .panel-items-row{display:flex;align-items:center;gap:4px;flex-wrap:wrap;width:100%;}
  .ts-global-label{font-size:8.5px;letter-spacing:.5px;color:var(--text3);}
  .ts-global-count{font-size:8.5px;letter-spacing:.5px;color:var(--gold2);}
  .ts-drop-zone{border:1px dashed var(--border2);border-radius:var(--radius-sm);padding:2px 7px;height:20px;cursor:pointer;transition:border-color var(--transition);display:flex;align-items:center;gap:4px;}
  .ts-drop-zone:hover{border-color:var(--gold);}
  .ts-drop-zone input{display:none;}
  .ts-drop-label{font-size:8px;letter-spacing:.5px;color:var(--text3);}
  .ts-progress-bar{flex:1;min-width:60px;height:2px;background:var(--border);border-radius:2px;overflow:hidden;}
  .ts-progress-fill{height:100%;background:linear-gradient(90deg,var(--gold),var(--teal));border-radius:2px;transition:width .3s;}
  .ts-status{display:inline-flex;align-items:center;gap:4px;font-size:8px;letter-spacing:.5px;padding:1px 6px;border-radius:8px;border:1px solid var(--border2);color:var(--text3);flex-shrink:0;align-self:flex-start;margin-top:2px;}
  .ts-status.loaded{border-color:var(--teal);color:var(--teal);}

  /* ── AYAT LIST ────────────────────────────────────────────────────── */
  .ayat-scroll{flex:1 1 0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;touch-action:pan-y;min-height:0;height:auto;padding:18px 0 calc(var(--player-h) + var(--player-loop-h) + env(safe-area-inset-bottom, 0px) + 24px);}
  /* ── INTER-SURAH BUTTON NAVIGATION ── */
  .surah-floating-nav{position:fixed;bottom:calc(var(--player-h) + var(--player-loop-h) + 16px);right:12px;display:flex;align-items:center;gap:6px;z-index:88;pointer-events:auto;}
  .surah-floating-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:34px;padding:0 11px;border-radius:18px;background:rgba(15,20,32,0.88);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid var(--border2);color:var(--text);font-size:11px;font-family:'Cinzel',serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,0.45);transition:all .2s ease;}
  .surah-floating-btn:hover:not(:disabled){border-color:var(--gold);color:var(--gold);transform:translateY(-1px);}
  .surah-floating-btn:active:not(:disabled){transform:scale(0.96);}
  .surah-floating-btn:disabled{opacity:0.35;cursor:default;}
  .surah-footer-nav-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 18px;margin:24px 14px 32px;background:rgba(255,255,255,0.02);border:1px solid var(--border2);border-radius:12px;}
  .surah-footer-nav-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:1px solid var(--border2);background:rgba(255,255,255,0.04);color:var(--text);cursor:pointer;font-size:11px;font-family:'Cinzel',serif;transition:all .2s;}
  .surah-footer-nav-btn:hover:not(:disabled){border-color:var(--gold);color:var(--gold);background:rgba(201,168,76,0.08);}
  .surah-footer-nav-btn:disabled{opacity:0.35;cursor:default;}
  @media(max-width:640px){
    .surah-floating-btn .btn-text{display:none;}
    .surah-floating-btn{padding:0 10px;height:32px;}
    .surah-footer-nav-bar{flex-direction:column;gap:8px;text-align:center;}
    .surah-footer-nav-btn{width:100%;justify-content:center;}
  }
  .ayat-row{border-bottom:1px solid rgba(42,47,64,.4);transition:background var(--transition);content-visibility:auto;contain-intrinsic-size:0 80px;}
  .ayat-row.page-start,.ayat-row.hizb-start,.ayat-row.quarter-start,.ayat-row.juz-start,.ayat-row.page-end,.ayat-row.hizb-end,.ayat-row.quarter-end,.ayat-row.juz-end{content-visibility:visible;scroll-margin-top:36px;}
  .ayat-row.page-odd:not(.playing):not(.learned){background-color:rgba(201,168,76,.025);}
  .ayat-row.page-even:not(.playing):not(.learned){background-color:rgba(86,212,188,.025);}
  .ayat-row.verse-odd:not(.playing):not(.learned){background-image:linear-gradient(rgba(255,255,255,.012),rgba(255,255,255,.012));}
  .ayat-row.verse-even:not(.playing):not(.learned){background-image:linear-gradient(rgba(86,212,188,.045),rgba(86,212,188,.045));}
  .ayat-row.verse-multiple-five:not(.playing):not(.learned){box-shadow:inset 3px 0 0 rgba(201,168,76,.5);}
  .ayat-row.verse-multiple-ten:not(.playing):not(.learned){background-image:linear-gradient(rgba(201,168,76,.07),rgba(201,168,76,.07));box-shadow:inset 3px 0 0 rgba(201,168,76,.72);}
  .ayat-row.page-first-verse:not(.playing):not(.learned){border-top:2px solid rgba(200,120,255,.55);}
  .ayat-row.page-last-verse:not(.playing):not(.learned){border-bottom:2px solid rgba(200,120,255,.55);}
  .ayat-row.playing{background:var(--highlight);}
  .ayat-row.playing .ayat-main{background:var(--highlight);}
  .ayat-row.current .ayat-number-badge{border-color:var(--gold);color:var(--gold);}
  .ayat-row.learned{background:var(--learned-bg);}
  .ayat-row.selecting{background:rgba(201,168,76,.03);}
  .ayat-row.learned .ayat-number-badge{border-color:var(--green);color:var(--green);}
  .ayat-row.page-start,.ayat-row.hizb-start,.ayat-row.quarter-start,.ayat-row.juz-start{position:relative;margin-top:26px;}
  .ayat-row.page-start::before{content:'';position:absolute;top:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(200,120,255,.15),#c878ff,rgba(200,120,255,.15),transparent);}
  .ayat-row.hizb-start:not(.page-start)::before{content:'';position:absolute;top:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(255,209,102,.18),#ffd166,rgba(255,209,102,.18),transparent);}
  .ayat-row.quarter-start:not(.page-start):not(.hizb-start)::before{content:'';position:absolute;top:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(56,189,248,.18),#38bdf8,rgba(56,189,248,.18),transparent);}
  .ayat-row.juz-start:not(.page-start):not(.hizb-start):not(.quarter-start)::before{content:'';position:absolute;top:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(86,212,188,.18),#56d4bc,rgba(86,212,188,.18),transparent);}
  .ayat-row.page-start.hizb-start::before{background:linear-gradient(90deg,transparent,rgba(200,120,255,.2),#c878ff,#ffd166,rgba(255,209,102,.2),transparent);}
  .ayat-row.page-start.hizb-start.juz-start::before{background:linear-gradient(90deg,transparent,rgba(200,120,255,.2),#c878ff,#ffd166,#56d4bc,rgba(86,212,188,.2),transparent);}
  .ayat-row.page-end,.ayat-row.hizb-end,.ayat-row.quarter-end,.ayat-row.juz-end{position:relative;margin-bottom:22px;}
  .ayat-row.page-end::after{content:'';position:absolute;bottom:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(200,120,255,.15),#c878ff,rgba(200,120,255,.15),transparent);}
  .ayat-row.hizb-end:not(.page-end)::after{content:'';position:absolute;bottom:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(255,209,102,.18),#ffd166,rgba(255,209,102,.18),transparent);}
  .ayat-row.quarter-end:not(.page-end):not(.hizb-end)::after{content:'';position:absolute;bottom:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(56,189,248,.18),#38bdf8,rgba(56,189,248,.18),transparent);}
  .ayat-row.juz-end:not(.page-end):not(.hizb-end):not(.quarter-end)::after{content:'';position:absolute;bottom:-11px;left:22px;right:22px;height:1px;background:linear-gradient(90deg,transparent,rgba(86,212,188,.18),#56d4bc,rgba(86,212,188,.18),transparent);}
  .ayat-row.page-end.hizb-end::after{background:linear-gradient(90deg,transparent,rgba(200,120,255,.2),#c878ff,#ffd166,rgba(255,209,102,.2),transparent);}
  .ayat-row.page-end.hizb-end.juz-end::after{background:linear-gradient(90deg,transparent,rgba(200,120,255,.2),#c878ff,#ffd166,#56d4bc,rgba(86,212,188,.2),transparent);}
  .edge-pills-bar{position:absolute;left:50%;display:flex;align-items:center;justify-content:center;gap:4px 6px;z-index:2;max-width:calc(100% - 12px);flex-wrap:wrap;}
  .edge-pills-bar.start{top:-11px;transform:translate(-50%,-50%);}
  .edge-pills-bar.end{bottom:-11px;transform:translate(-50%,50%);}
  .page-edge-pill{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:linear-gradient(135deg,#d896ff,#9a4fd1);color:#fff;font-size:7px;letter-spacing:2px;padding:4px 12px;border-radius:20px;font-family:'Cinzel',serif;box-shadow:0 3px 14px rgba(178,90,255,.45),0 0 0 3px var(--surface1,#12141c);white-space:nowrap;z-index:2;}
  .page-edge-pill.start{top:-11px;transform:translate(-50%,-50%);}
  .page-edge-pill.end{bottom:-11px;transform:translate(-50%,50%);}
  .page-edge-pill svg{width:8px;height:8px;}
  .hizb-edge-pill{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:linear-gradient(135deg,#ffd166,#c9972c);color:#141008;font-weight:700;font-size:7px;letter-spacing:2px;padding:4px 12px;border-radius:20px;font-family:'Cinzel',serif;box-shadow:0 3px 14px rgba(255,209,102,.45),0 0 0 3px var(--surface1,#12141c);white-space:nowrap;z-index:2;}
  .hizb-edge-pill.start{top:-11px;transform:translate(-50%,-50%);}
  .hizb-edge-pill.end{bottom:-11px;transform:translate(-50%,50%);}
  .hizb-edge-pill svg{width:8px;height:8px;}
  .quarter-edge-pill{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:linear-gradient(135deg,#38bdf8,#0284c7);color:#06131c;font-weight:700;font-size:7px;letter-spacing:1.8px;padding:4px 12px;border-radius:20px;font-family:'Cinzel',serif;box-shadow:0 3px 14px rgba(56,189,248,.42),0 0 0 3px var(--surface1,#12141c);white-space:nowrap;z-index:2;}
  .quarter-edge-pill.start{top:-11px;transform:translate(-50%,-50%);}
  .quarter-edge-pill.end{bottom:-11px;transform:translate(-50%,50%);}
  .juz-edge-pill{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:linear-gradient(135deg,#56d4bc,#2a8f7c);color:#091714;font-weight:700;font-size:7px;letter-spacing:2px;padding:4px 12px;border-radius:20px;font-family:'Cinzel',serif;box-shadow:0 3px 14px rgba(86,212,188,.45),0 0 0 3px var(--surface1,#12141c);white-space:nowrap;z-index:2;}
  .juz-edge-pill.start{top:-11px;transform:translate(-50%,-50%);}
  .juz-edge-pill.end{bottom:-11px;transform:translate(-50%,50%);}
  .juz-edge-pill svg{width:8px;height:8px;}
  .edge-pills-bar .page-edge-pill,.edge-pills-bar .hizb-edge-pill,.edge-pills-bar .quarter-edge-pill,.edge-pills-bar .juz-edge-pill{position:static;transform:none;top:auto;bottom:auto;left:auto;}
  .ayat-row.cross-surah-ayat{background:linear-gradient(90deg,rgba(255,209,102,.035),transparent 45%);border-left:2px solid rgba(255,209,102,.38);}
  .cross-surah-verse-tag{font-family:'Cinzel',serif;font-size:7px;font-weight:700;letter-spacing:.8px;padding:1px 5px;border-radius:6px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.45);color:#ffd166;white-space:nowrap;line-height:1.3;}
  .hizb-cross-surah-banner{margin:14px 10px 8px;padding:10px 12px;border-radius:10px;background:linear-gradient(135deg,rgba(255,209,102,.09),rgba(201,168,76,.03));border:1px solid rgba(255,209,102,.32);display:flex;flex-direction:column;gap:6px;box-shadow:0 4px 16px rgba(0,0,0,.25);}
  .hizb-cross-surah-banner.is-other{background:linear-gradient(135deg,rgba(255,209,102,.13),rgba(62,184,160,.05));border-color:rgba(255,209,102,.5);}
  .hizb-cross-surah-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}
  .hizb-cross-surah-identity{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;}
  .hizb-cross-surah-num{font-family:'Cinzel',serif;font-size:8.5px;font-weight:700;letter-spacing:1.2px;padding:2px 7px;border-radius:6px;background:rgba(255,209,102,.18);border:1px solid rgba(255,209,102,.45);color:#ffd166;}
  .hizb-cross-surah-en{font-family:'Cinzel',serif;font-size:10px;font-weight:700;letter-spacing:1px;color:var(--gold2);}
  .hizb-cross-surah-ar{font-family:'Amiri Quran',serif;font-size:17px;color:var(--gold);direction:rtl;line-height:1.2;}
  .hizb-cross-surah-range{font-family:'Cinzel',serif;font-size:8px;letter-spacing:1px;color:var(--text2);padding:2px 7px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid var(--border2);}
  .hizb-cross-other-badge{font-family:'Cinzel',serif;font-size:7px;font-weight:700;letter-spacing:1.2px;padding:2px 7px;border-radius:10px;background:rgba(62,184,160,.16);border:1px solid rgba(62,184,160,.45);color:var(--teal2);}
  .hizb-cross-open-btn{font-family:'Cinzel',serif;font-size:7.5px;font-weight:700;letter-spacing:1px;padding:4px 9px;border-radius:6px;background:rgba(255,209,102,.14);border:1px solid rgba(255,209,102,.45);color:#ffd166;cursor:pointer;transition:all .15s;white-space:nowrap;}
  .hizb-cross-open-btn:hover{background:rgba(255,209,102,.25);}
  .hizb-cross-bismillah{text-align:center;font-family:'Amiri Quran',serif;font-size:15px;color:var(--gold2);direction:rtl;padding-top:4px;border-top:1px solid rgba(255,209,102,.14);}
  .hizb-cross-nav-strip{display:flex;align-items:center;gap:6px;padding:5px 12px;background:rgba(255,209,102,.05);border-bottom:1px solid rgba(255,209,102,.2);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
  .hizb-cross-nav-strip::-webkit-scrollbar{display:none;}
  .hizb-cross-nav-chip{font-family:'Cinzel',serif;font-size:7.5px;letter-spacing:.9px;padding:3px 9px;border-radius:12px;border:1px solid rgba(255,209,102,.32);background:rgba(255,255,255,.03);color:var(--text2);cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;flex-shrink:0;transition:all .15s;}
  .hizb-cross-nav-chip.active{background:rgba(255,209,102,.2);border-color:#ffd166;color:#ffd166;font-weight:700;}
  .hizb-cross-notice-bar{margin:8px 10px;padding:8px 12px;border-radius:8px;background:rgba(255,209,102,.07);border:1px dashed rgba(255,209,102,.38);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}
  .study-recency-legend-bar{display:flex;align-items:center;gap:6px;padding:6px 12px;background:rgba(13,17,26,.85);border-bottom:1px solid var(--border);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;font-variant-numeric:tabular-nums;}
  .study-recency-legend-bar::-webkit-scrollbar{display:none;}
  .study-recency-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:8px;border:1px solid var(--border2);background:rgba(255,255,255,.03);color:var(--text2);font-family:'Cinzel',serif;font-size:7.5px;font-weight:600;letter-spacing:.5px;white-space:nowrap;flex-shrink:0;cursor:pointer;transition:all .15s ease;}
  .study-recency-chip:hover{background:rgba(255,255,255,.07);border-color:rgba(255,255,255,.24);}
  .study-recency-chip.active{font-weight:700;}
  .study-recency-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;display:inline-block;}
  .study-recency-badge{display:inline-flex;align-items:center;gap:4px;font-size:7.5px;letter-spacing:.4px;padding:2px 6px;border-radius:7px;font-family:'Cinzel',serif;font-weight:700;white-space:nowrap;line-height:1.2;font-variant-numeric:tabular-nums;transition:all .18s ease;}
  @media(min-width:769px){
    .hizb-cross-surah-banner{margin:16px 22px 10px;padding:12px 18px;}
    .hizb-cross-notice-bar{margin:10px 22px;}
    .study-recency-legend-bar{padding:6px 22px;}
  }
  .ayat-main{display:flex;align-items:flex-start;gap:14px;padding:14px 22px;cursor:pointer;}
  .ayat-main:hover{background:rgba(255,255,255,.02);}
  .ayat-number-badge{width:32px;height:32px;border:1px solid var(--border2);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--text3);flex-shrink:0;margin-top:4px;transition:all var(--transition);font-weight:600;}
  .ayat-playing .ayat-number-badge{border-color:var(--gold);color:var(--gold);box-shadow:0 0 12px rgba(201,168,76,.3);}
  .ayat-page-badge{font-family:'Cinzel',serif;font-size:7px;font-weight:700;letter-spacing:.6px;padding:1px 5px;border-radius:6px;background:rgba(200,120,255,.12);border:1px solid rgba(200,120,255,.35);color:#c878ff;white-space:nowrap;line-height:1.2;cursor:default;transition:all var(--transition);}
  .ayat-page-badge:hover{background:rgba(200,120,255,.24);border-color:#c878ff;color:#fff;}
  .ayat-arabic{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 26px);line-height:2;direction:rtl;text-align:right;flex:1;min-width:0;overflow-wrap:break-word;word-break:break-word;color:var(--text);}
  .char-span{display:inline;transition:color .04s;color:var(--text);}
  .char-span.char-done{color:var(--teal);}
  .char-span.char-tajweed-focus{
    background-color: var(--tj-active-color, #fbbf24) !important;
    color: #0f172a !important;
    font-weight: 800 !important;
    border-radius: 4px !important;
    box-shadow: 0 0 14px var(--tj-active-color, #fbbf24) !important;
    padding: 1px 4px !important;
    display: inline-block !important;
    transform: scale(1.15) !important;
    animation: pulseDot 1.2s infinite ease-in-out !important;
  }
  .ayat-learned-badge{font-size:9px;letter-spacing:1px;color:var(--green);padding:2px 8px;border:1px solid var(--green);border-radius:10px;margin-top:6px;flex-shrink:0;align-self:flex-start;}

  /* ── AYAT MASTERY WIDGET (TOUJOURS VISIBLE) ── */
  .ayat-mastery-col {
    display: flex;
    flex-direction: column;
    gap: 3px;
    align-items: flex-end;
    justify-content: flex-start;
    flex-shrink: 0;
    padding-top: 3px;
    min-width: 52px;
  }
  .ayat-mastery-badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 8px;
    letter-spacing: 0.6px;
    padding: 2px 5px;
    border-radius: 8px;
    font-family: 'Cinzel', serif;
    font-weight: 700;
    white-space: nowrap;
    line-height: 1.2;
    transition: all 0.2s ease;
  }

  /* ── PAGE & PART NAVIGATOR BARS (NON-OVERLAPPING RESPONSIVE LAYOUT) ── */
  .page-navigator-bar, .part-navigator-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: nowrap;
    gap: 6px 10px;
    padding: 6px 12px;
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
  }
  .page-nav-group-left, .page-nav-group-right {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    flex-shrink: 0;
    gap: 3px;
  }
  .page-nav-group-left {
    order: 1;
  }
  .page-nav-group-center {
    order: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: nowrap;
    white-space: nowrap;
    flex-shrink: 0;
    gap: 5px;
  }
  .page-nav-meta-group {
    order: 3;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 3px;
    flex: 1 1 0%;
    min-width: 0;
    overflow-x: hidden;
    scrollbar-width: none;
  }
  .page-nav-meta-group::-webkit-scrollbar {
    display: none;
  }
  .page-nav-group-right {
    order: 4;
  }
  .page-nav-btn {
    white-space: nowrap;
    flex-shrink: 0;
    transition: all 0.15s ease;
  }
  .page-nav-badge {
    white-space: nowrap;
    flex-shrink: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 6.5px !important;
    letter-spacing: .35px !important;
    padding: 2px 4px !important;
  }
  .page-nav-badge-sub { font-size: 6px !important; }
  @media (max-width: 1023px) {
    .page-navigator-bar, .part-navigator-bar {
      flex-wrap: wrap;
      row-gap: 5px;
      padding: 5px 8px;
    }
    .page-nav-group-center {
      flex: 1 1 auto;
      min-width: 0;
      justify-content: center;
    }
    .page-nav-group-right {
      order: 3;
    }
    .page-nav-meta-group {
      order: 4;
      flex: 1 0 100%;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px;
      padding-top: 5px;
      margin-top: 1px;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      overflow-x: visible;
    }
  }

  @keyframes pageIn{from{opacity:0}to{opacity:1}}
  .page-container{flex:1;display:flex;flex-direction:column;overflow:hidden;min-width:0;min-height:0;width:100%;height:100%;}
  .page-anim{animation:pageIn .12s ease forwards;}
  @keyframes submenuIn{0%{opacity:0;transform:translateY(-4px)}100%{opacity:1;transform:translateY(0)}}
  @keyframes submenuOut{0%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-4px)}}
  .submenu{background:var(--surface2);border-top:1px solid var(--border);padding:14px 22px 18px;}
  .submenu-anim-wrap{animation:submenuIn .32s cubic-bezier(.4,0,.2,1) forwards;}
  .submenu-anim-wrap.closing{animation:submenuOut .24s cubic-bezier(.4,0,.2,1) forwards;}
  .submenu-header-wrapper{
    position:relative;
    display:flex;
    align-items:center;
    gap:6px;
    margin-bottom:14px;
    width:100%;
    border-bottom:1px solid var(--border);
  }
  .submenu-header{
    display:flex;
    gap:0;
    flex:1;
    min-width:0;
    overflow-x:auto;
    overflow-y:hidden;
    scrollbar-width:none;
    -webkit-overflow-scrolling:touch;
    flex-wrap:nowrap;
    user-select:none;
    scroll-behavior:smooth;
  }
  .submenu-header::-webkit-scrollbar{display:none;}
  .submenu-header.fade-left{
    mask-image:linear-gradient(to right, transparent 0px, black 24px, black 100%);
    -webkit-mask-image:linear-gradient(to right, transparent 0px, black 24px, black 100%);
  }
  .submenu-header.fade-right{
    mask-image:linear-gradient(to left, transparent 0px, black 28px, black 100%);
    -webkit-mask-image:linear-gradient(to left, transparent 0px, black 28px, black 100%);
  }
  .submenu-header.fade-left.fade-right{
    mask-image:linear-gradient(to right, transparent 0px, black 24px, black calc(100% - 28px), transparent 100%);
    -webkit-mask-image:linear-gradient(to right, transparent 0px, black 24px, black calc(100% - 28px), transparent 100%);
  }
  .submenu-scroll-arrow{
    position:static;
    flex-shrink:0;
    width:22px;
    height:22px;
    border-radius:50%;
    background:rgba(18,22,32,0.94);
    border:1px solid var(--gold);
    color:var(--gold2);
    font-size:13px;
    font-weight:700;
    display:flex;
    align-items:center;
    justify-content:center;
    cursor:pointer;
    box-shadow:0 2px 8px rgba(0,0,0,0.45);
    transition:all 0.15s ease;
    line-height:1;
    padding:0;
    margin-bottom:2px;
  }
  .submenu-scroll-arrow:hover{
    background:var(--gold);
    color:var(--bg);
    transform:scale(1.08);
  }
  .submenu-meta-actions{
    display:flex;
    align-items:center;
    gap:5px;
    flex-shrink:0;
  }
  @media(max-width:540px){
    .submenu-header-wrapper{
      flex-wrap:wrap;
      row-gap:6px;
      padding-bottom:6px;
    }
    .submenu-meta-actions{
      flex:1 0 100%;
      justify-content:flex-end;
      padding-top:5px;
      border-top:1px solid rgba(255,255,255,0.06);
    }
  }
  .submenu-more-wrap{
    position:relative;
    flex-shrink:0;
    display:flex;
    align-items:center;
    padding-bottom:2px;
  }
  .submenu-more-btn{
    display:inline-flex;
    align-items:center;
    gap:5px;
    font-family:'Cinzel',serif;
    font-size:8.5px;
    font-weight:700;
    letter-spacing:1.2px;
    padding:5px 10px;
    border-radius:6px;
    background:rgba(255,255,255,0.04);
    border:1px solid var(--border2);
    color:var(--text2);
    cursor:pointer;
    transition:all 0.15s ease;
    white-space:nowrap;
  }
  .submenu-more-btn:hover{
    border-color:var(--gold);
    color:var(--gold2);
    background:rgba(201,168,76,0.08);
  }
  .submenu-more-btn.active{
    border-color:var(--gold);
    color:var(--gold2);
    background:rgba(201,168,76,0.14);
  }
  .submenu-more-dot{
    width:6px;
    height:6px;
    border-radius:50%;
    background:var(--gold2);
    box-shadow:0 0 6px rgba(232,201,110,0.7);
  }
  .submenu-more-popover{
    position:absolute;
    top:calc(100% + 6px);
    right:0;
    z-index:120;
    width:240px;
    background:linear-gradient(180deg,#181c28 0%,#11141e 100%);
    border:1px solid rgba(201,168,76,0.35);
    border-radius:12px;
    padding:8px;
    box-shadow:0 14px 36px rgba(0,0,0,0.72), 0 0 16px rgba(201,168,76,0.1);
    display:flex;
    flex-direction:column;
    gap:4px;
    animation:panelDropdownIn 0.15s ease-out forwards;
  }
  .submenu-more-section-label{
    font-family:'Cinzel',serif;
    font-size:7px;
    letter-spacing:1.4px;
    color:var(--text3);
    padding:4px 8px 2px;
  }
  .submenu-more-item{
    display:flex;
    flex-direction:column;
    align-items:flex-start;
    gap:2px;
    width:100%;
    padding:7px 10px;
    border-radius:8px;
    background:transparent;
    border:1px solid transparent;
    cursor:pointer;
    text-align:left;
    transition:all 0.15s ease;
  }
  .submenu-more-item:hover{
    background:rgba(255,255,255,0.05);
  }
  .submenu-more-item.active{
    background:rgba(201,168,76,0.12);
    border-color:rgba(201,168,76,0.4);
  }
  .submenu-more-item-title{
    font-family:'Cinzel',serif;
    font-size:9px;
    font-weight:600;
    letter-spacing:0.8px;
    color:var(--text);
  }
  .submenu-more-item.active .submenu-more-item-title{
    color:var(--gold2);
  }
  .submenu-more-item-desc{
    font-size:8px;
    color:var(--text3);
  }
  .submenu-more-divider{
    height:1px;
    background:rgba(255,255,255,0.07);
    margin:4px 2px;
  }
  .submenu-more-actions-row{
    display:grid;
    grid-template-columns:repeat(3, 1fr);
    gap:4px;
    padding:2px;
  }
  .submenu-quick-action{
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    gap:3px;
    padding:6px 4px;
    border-radius:7px;
    background:rgba(255,255,255,0.03);
    border:1px solid rgba(255,255,255,0.08);
    color:var(--text2);
    font-family:'Cinzel',serif;
    font-size:7.5px;
    letter-spacing:0.5px;
    cursor:pointer;
    transition:all 0.15s ease;
  }
  .submenu-quick-action:hover{
    border-color:var(--gold);
    color:var(--gold2);
    background:rgba(201,168,76,0.08);
  }
  .submenu-quick-action.active{
    border-color:var(--teal);
    color:var(--teal2);
    background:rgba(62,184,160,0.14);
  }
  .mode-btn{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1.5px;padding:8px 14px;background:transparent;border:none;border-bottom:2px solid transparent;color:var(--text3);cursor:pointer;transition:all var(--transition);white-space:nowrap;flex-shrink:0;}
  .mode-btn:hover{color:var(--text2);}
  .mode-btn.active{color:var(--gold);border-bottom-color:var(--gold);}
  .submenu-tabs{display:flex;gap:0;border-bottom:1px solid var(--border);margin-bottom:14px;overflow-x:auto;}
  .submenu-tab{font-size:9px;letter-spacing:1.5px;color:var(--text3);padding:8px 14px;background:transparent;border:none;cursor:pointer;border-bottom:2px solid transparent;transition:all var(--transition);white-space:nowrap;flex-shrink:0;}
  .submenu-tab:hover{color:var(--text2);}
  .submenu-tab.active{color:var(--gold);border-bottom-color:var(--gold);}

  /* ── BUTTONS ──────────────────────────────────────────────────────── */
  .btn-primary{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1.5px;padding:8px 16px;border:1px solid var(--gold);background:transparent;color:var(--gold);cursor:pointer;border-radius:var(--radius-sm);transition:all var(--transition);}
  .btn-primary:hover{background:rgba(201,168,76,.12);}
  .btn-primary.active{background:var(--gold);color:var(--bg);}
  .btn-primary:disabled{opacity:.35;cursor:not-allowed;}
  .btn-small{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1px;padding:5px 10px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;border-radius:var(--radius-sm);transition:all var(--transition);}
  .btn-small:hover{border-color:var(--text2);color:var(--text2);}
  .btn-small.done{border-color:var(--green);color:var(--green);}

  /* ── LEARN SECTION ────────────────────────────────────────────────── */
  .learn-section{display:flex;flex-direction:column;gap:14px;}
  .learn-status-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
  .learn-stat{font-size:10px;letter-spacing:1px;color:var(--text3);display:flex;align-items:center;gap:6px;padding:6px 10px;background:var(--surface3);border-radius:var(--radius-sm);border:1px solid var(--border);}
  .learn-stat .val{color:var(--gold2);}
  .learn-stat.learned-stat{border-color:var(--green);color:var(--green);}
  .learn-stat.learned-stat .val{color:var(--green2);}
  .parts-title{font-size:9px;letter-spacing:2px;color:var(--text3);margin-bottom:8px;}
  .create-mode-hint{font-size:9px;letter-spacing:1px;color:var(--teal);margin-bottom:6px;padding:6px 10px;background:rgba(62,184,160,.06);border-radius:var(--radius-sm);}
  .words-area{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;direction:rtl;justify-content:flex-end;}
  .word-btn{font-family:'Amiri Quran',serif;font-size:18px;padding:4px 8px;border:1px solid var(--border);background:transparent;color:var(--text2);cursor:pointer;border-radius:var(--radius-sm);transition:all var(--transition);}
  .word-btn:hover{border-color:var(--gold);color:var(--gold);}
  .word-btn.word-learned{border-color:var(--green);color:var(--green2);background:rgba(76,175,129,.06);}
  .parts-divider{height:1px;background:var(--border);margin:8px 0;}
  .part-item{border:1px solid var(--border);border-radius:var(--radius-sm);margin-bottom:8px;overflow:hidden;}
  .part-item.part-learned{border-color:var(--learned-border);background:rgba(26,46,32,.3);}
  .part-header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:var(--surface3);flex-wrap:wrap;}
  .part-label{font-size:10px;letter-spacing:1px;color:var(--text3);min-width:110px;}
  .part-header-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
  .part-arabic{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 18px);direction:rtl;text-align:right;padding:8px 12px 10px;color:var(--text2);line-height:1.8;}
  .part-learned .part-arabic{color:var(--green2);}

  /* ── RECITATION ───────────────────────────────────────────────────── */
  .recit-section{display:flex;flex-direction:column;gap:0;margin-top:0;padding-top:16px;border-top:1px solid var(--border);}
  .recit-header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;}
  .recit-title{font-size:9px;letter-spacing:3px;color:var(--text3);display:flex;align-items:center;gap:8px;font-family:'Cinzel',serif;}
  .recit-title-icon{width:26px;height:26px;border-radius:50%;background:rgba(62,184,160,.12);border:1px solid var(--teal);display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0;}
  .recit-tabs{display:flex;gap:0;border:1px solid var(--border);border-radius:var(--radius-sm);overflow:hidden;margin-bottom:14px;}
  .recit-tab{flex:1;padding:8px 4px;font-family:'Cinzel',serif;font-size:9px;letter-spacing:1.5px;background:transparent;color:var(--text3);border:none;cursor:pointer;transition:all var(--transition);text-align:center;}
  .recit-tab:hover{background:rgba(255,255,255,.04);color:var(--text2);}
  .recit-tab.active{background:rgba(62,184,160,.1);color:var(--teal);border-bottom:2px solid var(--teal);}
  .recit-mic-zone{display:flex;flex-direction:column;align-items:center;gap:10px;padding:18px 16px;background:var(--surface3);border:1px solid var(--border);border-radius:10px;margin-bottom:12px;transition:border-color .3s;}
  .recit-mic-zone.active{border-color:var(--red);background:rgba(224,90,90,.04);}
  .recit-mic-circle{width:64px;height:64px;border-radius:50%;border:2px solid var(--teal);background:rgba(62,184,160,.08);display:flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer;transition:all .25s;position:relative;touch-action:manipulation;}
  .recit-mic-circle:hover,.recit-mic-circle:active{transform:scale(1.06);background:rgba(62,184,160,.16);}
  .recit-mic-circle.recording{border-color:var(--red);background:rgba(224,90,90,.12);animation:micPulse 1s ease-in-out infinite;}
  @keyframes micPulse{0%,100%{box-shadow:0 0 0 0 rgba(224,90,90,.4)}50%{box-shadow:0 0 0 12px rgba(224,90,90,0)}}
  .recit-mic-label{font-family:'Cinzel',serif;font-size:9px;letter-spacing:2px;color:var(--text3);}
  .recit-mic-label.recording{color:var(--red);}
  .recit-live-box{width:100%;min-height:40px;background:var(--surface2);border:1px solid var(--border2);border-radius:var(--radius-sm);padding:10px 14px;font-family:'Amiri Quran',serif;font-size:18px;direction:rtl;text-align:right;color:var(--text2);line-height:1.8;transition:border-color .2s;}
  .recit-live-box.has-text{border-color:var(--teal);}
  .recit-live-placeholder{color:var(--text3);font-family:'Cinzel',serif;font-size:9px;direction:ltr;text-align:center;letter-spacing:1px;padding:4px 0;}
  .recit-textarea{width:100%;background:var(--surface3);border:1px solid var(--border2);border-radius:var(--radius);padding:12px 16px;color:var(--text);font-family:'Amiri Quran',serif;font-size:22px;direction:rtl;text-align:right;resize:none;outline:none;line-height:1.8;transition:border-color var(--transition);margin-bottom:8px;}
  .recit-textarea:focus{border-color:var(--gold);}
  .recit-textarea::placeholder{color:var(--text3);font-family:'Cinzel',serif;font-size:11px;direction:ltr;text-align:left;}
  .recit-actions{display:flex;gap:8px;flex-wrap:wrap;}
  .recit-score-ring{display:flex;flex-direction:column;align-items:center;gap:4px;padding:16px;background:var(--surface3);border-radius:12px;border:1px solid var(--border);margin-bottom:14px;}
  .recit-score-arc{position:relative;width:80px;height:80px;}
  .recit-score-arc svg{transform:rotate(-90deg);}
  .recit-score-arc-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:'Cinzel',serif;font-size:20px;font-weight:700;letter-spacing:-1px;}
  .recit-score-arc-num.perfect{color:var(--green2);}
  .recit-score-arc-num.good{color:var(--gold2);}
  .recit-score-arc-num.bad{color:var(--red);}
  .recit-score-label{font-family:'Cinzel',serif;font-size:9px;letter-spacing:2px;}
  .recit-score-label.perfect{color:var(--green2);}
  .recit-score-label.good{color:var(--gold2);}
  .recit-score-label.bad{color:var(--red);}
  .recit-compare{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 26px);direction:rtl;text-align:right;line-height:2.4;padding:12px 16px;background:var(--surface3);border-radius:var(--radius);border:1px solid var(--border);}
  .recit-char-ok{color:var(--green2);}
  .recit-char-near{color:#e8a020;text-decoration:underline wavy #e8a020;}
  .recit-char-err{color:var(--red);text-decoration:underline wavy var(--red);}
  .recit-char-miss{color:var(--border2);text-decoration:underline dotted var(--text3);}
  .recit-char-silent{color:var(--gold);opacity:0.65;font-style:italic;}
  .recit-wasl-fatha{color:var(--gold2);}
  .recit-wasl-damma{color:var(--teal);}
  .recit-wasl-kasra{color:var(--text2);}
  .recit-word-wrap{display:inline;margin:0 3px;}
  .recit-word-wrap.word-ok{border-bottom:2px solid rgba(76,175,129,.35);}
  .recit-word-wrap.word-err{border-bottom:2px solid rgba(224,90,90,.4);}
  .recit-word-wrap.word-del{color:var(--red);opacity:.5;text-decoration:line-through;}
  .recit-word-wrap.word-silent{}
  .recit-legend{display:flex;gap:5px;flex-wrap:wrap;margin-top:10px;}
  .recit-legend-pill{display:inline-flex;align-items:center;gap:4px;font-family:'Cinzel',serif;font-size:8px;letter-spacing:1px;padding:3px 8px;border-radius:20px;opacity:.85;}
  .recit-replay{font-family:'Amiri Quran',serif;font-size:17px;direction:rtl;text-align:right;color:var(--text3);padding:8px 12px;background:var(--surface3);border-radius:var(--radius-sm);border:1px solid var(--border);margin-top:8px;line-height:1.8;}
  .recit-debug-toggle{margin-top:12px;width:100%;text-align:center;}
  .recit-debug-table{width:100%;border-collapse:collapse;font-size:11px;font-family:monospace;direction:ltr;}
  .recit-debug-table th{padding:4px 8px;border-bottom:1px solid var(--border);color:var(--text3);font-size:9px;letter-spacing:1px;white-space:nowrap;background:var(--surface3);}
  .recit-debug-table td{padding:4px 8px;border-bottom:1px solid var(--border);vertical-align:top;}

  /* ── REVISION PAGE ───────────────────────────────────────────────── */
  .rev-page{flex:1;min-height:0;max-height:100%;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;touch-action:pan-y;padding:24px 28px 80px;display:flex;flex-direction:column;gap:20px;}
  .rev-header-block{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;}
  .rev-title{font-size:18px;letter-spacing:3px;color:var(--gold2);font-weight:700;}
  .rev-subtitle{font-size:9px;letter-spacing:2px;color:var(--text3);margin-top:4px;}
  .rev-stats-row{display:flex;gap:10px;flex-wrap:wrap;}
  .rev-stat-pill{display:flex;flex-direction:column;align-items:center;padding:8px 14px;background:var(--surface2);border:1px solid var(--border);border-radius:var(--radius-sm);}
  .rev-stat-num{font-size:20px;color:var(--gold2);font-weight:700;}
  .rev-stat-label{font-size:8px;letter-spacing:1.5px;color:var(--text3);margin-top:2px;}
  .rev-filter-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
  .rev-filter-btn{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1px;padding:5px 12px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;border-radius:var(--radius-sm);transition:all .2s;}
  .rev-filter-btn:hover{border-color:var(--text2);color:var(--text2);}
  .rev-filter-btn.active{border-color:var(--teal);color:var(--teal);background:rgba(62,184,160,.08);}
  .rev-surah-block{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);}
  .rev-surah-header{display:flex;align-items:center;gap:12px;padding:12px 16px;cursor:pointer;user-select:none;}
  .rev-surah-header:hover{background:rgba(255,255,255,.02);}
  .rev-surah-num{width:32px;height:32px;border-radius:50%;border:1px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--text3);flex-shrink:0;}
  .rev-surah-name{flex:1;}
  .rev-surah-name-ar{font-family:'Amiri Quran',serif;font-size:18px;color:var(--text2);direction:rtl;}
  .rev-surah-name-en{font-size:10px;letter-spacing:1.5px;color:var(--text3);margin-top:2px;}
  .rev-surah-badge{font-size:9px;letter-spacing:1px;padding:3px 10px;border-radius:10px;border:1px solid var(--green);color:var(--green);white-space:nowrap;}
  .rev-ayat-grid{padding:0 16px 14px;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--border);}
  .rev-ayat-card{border:1px solid var(--border);border-radius:var(--radius-sm);overflow:hidden;}
  .rev-ayat-card.rev-ayat-active{border-color:var(--teal);}
  .rev-ayat-card-header{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--surface2);cursor:pointer;}
  .rev-ayat-card-header:hover{background:var(--surface3);}
  .rev-ayat-num{width:28px;height:28px;border-radius:50%;border:1px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--text3);flex-shrink:0;}
  .rev-ayat-text-preview{font-family:'Amiri Quran',serif;font-size:15px;direction:rtl;color:var(--text2);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;}
  .rev-ayat-score-badge{font-size:9px;letter-spacing:1px;padding:2px 8px;border-radius:10px;white-space:nowrap;flex-shrink:0;}
  .rev-ayat-score-badge.perfect{border:1px solid var(--green);color:var(--green);}
  .rev-ayat-score-badge.good{border:1px solid var(--gold);color:var(--gold);}
  .rev-ayat-score-badge.bad{border:1px solid var(--red);color:var(--red);}
  .rev-ayat-score-badge.none{border:1px solid var(--border2);color:var(--text3);}
  .rev-ayat-body{padding:14px 14px 10px;display:flex;flex-direction:column;gap:12px;}
  .rev-ayat-arabic{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 24px);direction:rtl;text-align:right;color:var(--text);line-height:1.9;padding:10px 14px;background:var(--surface2);border-radius:var(--radius-sm);}
  .rev-empty{text-align:center;padding:60px 20px;color:var(--text3);font-size:11px;letter-spacing:2px;}
  .rev-progress-bar{height:4px;background:var(--border);border-radius:2px;overflow:hidden;margin-top:4px;}
  .rev-progress-fill{height:100%;border-radius:2px;transition:width .4s ease;}
  .main-player{position:fixed;bottom:0;left:0;right:0;background:linear-gradient(0deg,var(--surface),rgba(19,22,31,.98));border-top:1px solid var(--border);z-index:200;backdrop-filter:blur(10px);min-height:var(--player-h);user-select:none;-webkit-user-select:none;touch-action:pan-x pan-y;}
  .main-player::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);}
  .player-row{display:flex;align-items:center;gap:14px;padding:8px 20px;min-height:var(--player-h);box-sizing:border-box;}
  .player-info{min-width:110px;max-width:200px;flex-shrink:0;display:flex;flex-direction:column;justify-content:center;overflow:hidden;}
  .player-surah{font-size:9.5px;letter-spacing:1px;color:var(--gold);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25;}
  .player-ayah{font-size:8px;letter-spacing:0.8px;color:var(--text3);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2;}
  .player-controls{display:flex;align-items:center;gap:6px;flex-shrink:0;}
  .ctrl-btn{width:32px;height:32px;min-height:32px;max-height:32px;box-sizing:border-box;border-radius:50%;border:1px solid var(--border2);background:transparent;color:var(--text2);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:12px;transition:all var(--transition);flex-shrink:0;touch-action:manipulation;white-space:nowrap;}
  .ctrl-btn:hover{border-color:var(--gold);color:var(--gold);}
  .ctrl-btn.play-btn{width:38px;height:38px;min-height:38px;max-height:38px;background:var(--gold);border-color:var(--gold);color:var(--bg);font-size:14px;}
  .ctrl-btn.play-btn:hover{background:var(--gold2);}
  .ctrl-btn.loop-on{border-color:var(--teal);color:var(--teal);background:rgba(62,184,160,.1);}
  .ctrl-btn.active-silence{border-color:#ff7eb3 !important;color:#ff7eb3 !important;background:rgba(255,126,179,.18) !important;box-shadow:0 0 8px rgba(255,126,179,.3) !important;}
  .silence-trigger-btn{border-radius:50% !important;flex-shrink:0 !important;touch-action:manipulation;}
  .reciter-trigger{gap:5px;padding:0 10px;width:auto;min-width:44px;font-family:'Cinzel',serif;font-size:10px;}
  .player-speed-select{height:32px;min-height:32px;max-height:32px;padding:0 6px !important;border-radius:16px !important;font-size:10.5px !important;letter-spacing:.4px;outline:none;transition:all var(--transition);}
  .player-speed-select:hover,.player-speed-select:focus{border-color:var(--gold) !important;}
  .reciter-trigger-label{max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .reciter-sheet-backdrop{position:fixed;inset:0;z-index:350;background:rgba(0,0,0,.5);backdrop-filter:blur(2px);}
  .reciter-sheet{position:fixed;z-index:351;right:16px;bottom:76px;width:min(420px,calc(100vw - 32px));max-height:min(640px,calc(100dvh - 100px));display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--border2);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.55);overflow:hidden;}
  .reciter-sheet-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px;border-bottom:1px solid var(--border);}
  .reciter-sheet-title{font-family:'Cinzel',serif;font-size:12px;letter-spacing:2px;color:var(--gold2);}
  .reciter-sheet-current{font-size:10px;color:var(--text3);margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .reciter-sheet-close{width:40px;height:40px;border-radius:50%;border:1px solid var(--border2);background:transparent;color:var(--text2);font-size:20px;cursor:pointer;flex-shrink:0;}
  .reciter-search{margin:12px 16px 8px;width:calc(100% - 32px);box-sizing:border-box;background:var(--surface2);border:1px solid var(--border2);border-radius:8px;padding:11px 12px;color:var(--text);font-size:16px;outline:none;}
  .reciter-search:focus{border-color:var(--gold);}
  .reciter-list{overflow-y:auto;padding:4px 12px 12px;overscroll-behavior:contain;}
  .reciter-option{width:100%;min-height:52px;display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:9px;background:transparent;border:1px solid transparent;color:var(--text2);font-size:14px;text-align:left;cursor:pointer;}
  .reciter-option.selected{background:rgba(201,168,76,.12);border-color:var(--gold);color:var(--gold2);}
  .reciter-option-flag{font-size:20px;line-height:1;}
  .reciter-option-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .reciter-option-check{font-size:16px;color:var(--gold2);}
  .reciter-empty{padding:24px 12px;text-align:center;color:var(--text3);font-size:13px;}
  .reciter-sheet-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-top:1px solid var(--border);color:var(--text3);font-size:11px;}
  .reciter-reset{min-height:36px;padding:0 10px;border:1px solid var(--border2);border-radius:6px;background:transparent;color:var(--text2);font-size:11px;cursor:pointer;}
  .player-progress-container{width:100%;padding:2px 20px 6px;box-sizing:border-box;}
  .player-timeline-row{display:flex;align-items:center;gap:10px;width:100%;}
  .player-time-label{font-size:9px;color:var(--text3);font-family:'Cinzel',serif;letter-spacing:1px;flex-shrink:0;}
  .player-timeline-track{flex:1;height:4px;background:var(--border);border-radius:2px;overflow:hidden;cursor:pointer;position:relative;}
  .player-timeline-loop{position:absolute;height:100%;background:rgba(62,184,160,.28);}
  .player-timeline-fill{height:100%;background:linear-gradient(90deg,var(--gold),var(--teal));border-radius:2px;transition:width .1s linear;}
  .player-progress{flex:1;display:flex;align-items:center;gap:8px;min-width:0;}
  .progress-bar-wrap{flex:1;height:3px;background:var(--border);border-radius:2px;position:relative;}
  .progress-bar-fill{height:100%;background:linear-gradient(90deg,var(--gold),var(--teal));border-radius:2px;transition:width .3s;}
  .progress-range{position:absolute;top:0;height:100%;background:rgba(62,184,160,.3);border-radius:2px;pointer-events:none;}
  .progress-text{font-size:8px;color:var(--text3);letter-spacing:1px;white-space:nowrap;}
  .loop-bar{display:flex;align-items:center;gap:8px;padding:6px 20px 8px;border-top:1px solid rgba(42,47,64,.5);flex-wrap:wrap;}
  .loop-label{font-size:9px;letter-spacing:1.5px;color:var(--teal);flex-shrink:0;}
  .loop-inputs{display:flex;align-items:center;gap:6px;flex-shrink:0;}
  .loop-input{background:var(--surface3);border:1px solid var(--border2);border-radius:4px;padding:3px 6px;color:var(--text2);font-family:'Cinzel',serif;font-size:10px;width:52px;outline:none;text-align:center;}
  .loop-input:focus{border-color:var(--teal);}
  .loop-sep{font-size:10px;color:var(--text3);}
  .loop-rep-wrap{display:flex;align-items:center;gap:5px;margin-left:6px;}
  .loop-rep-label{font-size:9px;letter-spacing:1px;color:var(--text3);}
  .loop-rep-btns{display:flex;gap:3px;}
  .loop-rep-btn{font-family:'Cinzel',serif;font-size:9px;padding:3px 7px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;border-radius:3px;transition:all .15s;}
  .loop-rep-btn:hover{border-color:var(--teal);color:var(--teal);}
  .loop-rep-btn.sel{border-color:var(--teal);color:var(--teal);background:rgba(62,184,160,.1);}
  .loop-count-badge{font-size:9px;letter-spacing:1px;color:var(--text3);margin-left:auto;}
  .loop-count-badge span{color:var(--teal);}

  /* ── DASHBOARD PAGE ──────────────────────────────────────────────── */
  .dash-page{flex:1;min-height:0;min-width:0;overflow-y:auto;overscroll-behavior-y:contain;padding:24px 28px 60px;display:flex;flex-direction:column;gap:24px;}
  .dash-widget-cell{min-width:0;min-height:0;}
  .dash-kpi-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;}
  .dash-kpi{background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:18px 16px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden;transition:border-color .2s;}
  .dash-kpi::before{content:'';position:absolute;top:0;left:0;right:0;height:2px;background:var(--kpi-color,var(--gold));}
  .dash-kpi-val{font-family:'Cinzel',serif;font-size:28px;font-weight:700;color:var(--kpi-color,var(--gold));letter-spacing:-1px;line-height:1;}
  .dash-kpi-label{font-size:9px;letter-spacing:2px;color:var(--text3);}
  .dash-kpi-sub{font-size:9px;color:var(--text2);}
  .dash-section-title{font-size:9px;letter-spacing:3px;color:var(--gold);margin-bottom:12px;display:flex;align-items:center;gap:10px;}
  .dash-section-title::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--border),transparent);}
  .dash-two-col{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start;}
  .dash-card{background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:18px 20px;}
  .dash-surah-bar{display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid rgba(42,47,64,.4);cursor:pointer;transition:background .15s;}
  .dash-surah-bar:last-child{border-bottom:none;}
  .dash-surah-bar:hover{background:rgba(255,255,255,.02);}
  .dash-surah-num{width:22px;font-size:9px;color:var(--text3);flex-shrink:0;text-align:right;}
  .dash-surah-name{font-size:10px;letter-spacing:.5px;color:var(--text2);flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .dash-surah-ar{font-family:'Amiri',serif;font-size:14px;color:var(--gold);direction:rtl;flex-shrink:0;}
  .dash-bar-track{flex:1;max-width:90px;height:4px;background:var(--border);border-radius:2px;overflow:hidden;}
  .dash-bar-fill{height:100%;border-radius:2px;background:linear-gradient(90deg,var(--teal),var(--green));}
  .dash-bar-pct{font-size:9px;color:var(--text3);width:28px;text-align:right;flex-shrink:0;}
  .dash-heatmap{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;}
  .dash-heatmap-cell{aspect-ratio:1;border-radius:3px;background:var(--surface3);border:1px solid var(--border);transition:transform .15s;cursor:default;}
  .dash-heatmap-cell:hover{transform:scale(1.15);}
  .dash-streak-badge{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:20px;border:1px solid var(--gold);background:rgba(201,168,76,.06);font-family:'Cinzel',serif;font-size:9px;letter-spacing:1.5px;color:var(--gold2);}
  .dash-activity-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(42,47,64,.4);}
  .dash-activity-row:last-child{border-bottom:none;}
  .dash-activity-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
  .dash-activity-text{font-size:10px;color:var(--text2);flex:1;}
  .dash-activity-time{font-size:9px;color:var(--text3);}
  .dash-donut-wrap{display:flex;align-items:center;gap:20px;flex-wrap:wrap;}
  .dash-legend-item{display:flex;align-items:center;gap:6px;font-size:9px;letter-spacing:.5px;color:var(--text2);}
  .dash-legend-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;}
  .dash-ring-label{font-family:'Cinzel',serif;font-size:10px;letter-spacing:2px;color:var(--text3);text-align:center;margin-top:4px;}
  .dash-empty-hint{font-size:10px;color:var(--text3);letter-spacing:1px;text-align:center;padding:20px 0;}

  /* Dashboard Revision Category Bar and Group Scrolling */
  .revision-category-scroll-container {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 159, 67, 0.45) rgba(255, 159, 67, 0.06);
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;
  }
  .revision-category-scroll-container::-webkit-scrollbar {
    height: 5px;
  }
  .revision-category-scroll-container::-webkit-scrollbar-track {
    background: rgba(255, 159, 67, 0.06);
    border-radius: 4px;
  }
  .revision-category-scroll-container::-webkit-scrollbar-thumb {
    background: rgba(255, 159, 67, 0.45);
    border-radius: 4px;
  }
  .revision-category-scroll-container::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 159, 67, 0.75);
  }

  .revision-groups-container {
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 159, 67, 0.35) rgba(255, 159, 67, 0.05);
    scroll-behavior: smooth;
    -webkit-overflow-scrolling: touch;
  }
  .revision-groups-container::-webkit-scrollbar {
    width: 6px;
  }
  .revision-groups-container::-webkit-scrollbar-track {
    background: rgba(255, 159, 67, 0.05);
    border-radius: 4px;
  }
  .revision-groups-container::-webkit-scrollbar-thumb {
    background: rgba(255, 159, 67, 0.35);
    border-radius: 4px;
  }
  .revision-groups-container::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 159, 67, 0.65);
  }

  @media(max-width:700px){
    .dash-two-col{grid-template-columns:1fr;}
    .dash-page{padding:12px 8px 60px;}
    .dash-kpi-row{grid-template-columns:repeat(2,1fr);}
    .dash-card{min-width:0;max-width:100%;overflow-x:hidden;}
    /* Force all dashboard grid cells to full width */
    .dash-widget-cell{grid-column:1 / -1 !important;max-width:100%;min-width:0;}
  }
  @media(max-width:480px){
    .dash-kpi-row{grid-template-columns:repeat(2,1fr);}
    .dash-kpi{padding:10px 8px;min-width:0;}
    .dash-kpi-val{font-size:20px;}
  }

  /* ── PRONONCIATION PAGE ───────────────────────────────────────────── */
  .pronon-page{flex:1;overflow-y:auto;padding:24px 28px 80px;display:flex;flex-direction:column;gap:28px;}
  .pronon-section-title{font-size:9px;letter-spacing:3px;color:var(--gold);margin-bottom:14px;display:flex;align-items:center;gap:10px;}
  .pronon-section-title::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--border),transparent);}
  .pronon-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px;}
  .pronon-card{
    background:var(--surface2);border:1px solid var(--border);border-radius:10px;
    padding:14px 8px 10px;cursor:pointer;transition:all .2s;
    display:flex;flex-direction:column;align-items:center;gap:6px;
    position:relative;overflow:hidden;
  }
  .pronon-card:hover{border-color:var(--gold);background:var(--surface3);transform:translateY(-2px);box-shadow:0 8px 24px rgba(0,0,0,.3);}
  .pronon-card.selected{border-color:var(--teal);background:rgba(62,184,160,.07);box-shadow:0 0 0 2px rgba(62,184,160,.25);}
  .pronon-card.playing{border-color:var(--gold2);background:rgba(201,168,76,.08);}
  .pronon-letter{font-family:'Amiri Quran',serif;font-size:36px;color:var(--text);line-height:1.2;direction:rtl;}
  .pronon-letter-name{font-size:8px;letter-spacing:1px;color:var(--text3);text-align:center;font-family:'Cinzel',serif;}
  .pronon-letter-trans{font-size:9px;color:var(--teal2);letter-spacing:.5px;}
  .pronon-harakat-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;}
  .pronon-harakat-btn{
    background:var(--surface3);border:1px solid var(--border2);border-radius:8px;
    padding:10px 14px;cursor:pointer;transition:all .2s;
    display:flex;flex-direction:column;align-items:center;gap:4px;min-width:72px;
  }
  .pronon-harakat-btn:hover{border-color:var(--gold);background:rgba(201,168,76,.06);}
  .pronon-harakat-btn.playing{border-color:var(--teal);background:rgba(62,184,160,.08);}
  .pronon-harakat-arabic{font-family:'Amiri Quran',serif;font-size:28px;color:var(--gold2);direction:rtl;}
  .pronon-harakat-name{font-size:8px;letter-spacing:1px;color:var(--text3);font-family:'Cinzel',serif;text-align:center;}
  .pronon-harakat-desc{font-size:8px;color:var(--teal2);text-align:center;}
  .pronon-detail-panel{
    background:var(--surface2);border:1px solid var(--border2);border-radius:12px;
    padding:20px;display:flex;flex-direction:column;gap:16px;
    position:sticky;top:0;
  }
  .pronon-detail-letter{font-family:'Amiri Quran',serif;font-size:72px;color:var(--gold2);direction:rtl;text-align:center;line-height:1;}
  .pronon-detail-name{font-size:11px;letter-spacing:3px;color:var(--gold);text-align:center;}
  .pronon-detail-forms{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:4px;}
  .pronon-form-item{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 10px;background:var(--surface3);border-radius:6px;border:1px solid var(--border);}
  .pronon-form-arabic{font-family:'Amiri Quran',serif;font-size:22px;color:var(--text);direction:rtl;}
  .pronon-form-label{font-size:7px;letter-spacing:1px;color:var(--text3);font-family:'Cinzel',serif;}
  .pronon-detail-harakats{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;}
  .pronon-detail-hbtn{
    display:flex;flex-direction:column;align-items:center;gap:3px;
    padding:10px 16px;background:var(--surface3);border:1px solid var(--border2);
    border-radius:8px;cursor:pointer;transition:all .2s;min-width:80px;
  }
  .pronon-detail-hbtn:hover{border-color:var(--teal);transform:scale(1.04);}
  .pronon-detail-hbtn.playing{border-color:var(--gold);background:rgba(201,168,76,.08);animation:softGlow .6s ease-in-out infinite alternate;}
  @keyframes softGlow{from{box-shadow:0 0 0 0 rgba(201,168,76,0);}to{box-shadow:0 0 12px 2px rgba(201,168,76,.2);}}
  .pronon-detail-hbtn-arabic{font-family:'Amiri Quran',serif;font-size:26px;color:var(--gold2);direction:rtl;}
  .pronon-detail-hbtn-name{font-size:8px;letter-spacing:1px;color:var(--text3);font-family:'Cinzel',serif;}
  .pronon-detail-hbtn-desc{font-size:8px;color:var(--teal);text-align:center;}
  .pronon-play-btn{
    display:flex;align-items:center;justify-content:center;gap:8px;
    padding:10px 20px;border:1px solid var(--teal);background:rgba(62,184,160,.08);
    border-radius:8px;cursor:pointer;font-family:'Cinzel',serif;font-size:9px;
    letter-spacing:2px;color:var(--teal);transition:all .2s;
  }
  .pronon-play-btn:hover{background:rgba(62,184,160,.16);}
  .pronon-play-btn.playing{border-color:var(--red);color:var(--red);background:rgba(224,90,90,.08);}
  .pronon-tip-box{padding:10px 14px;background:rgba(201,168,76,.05);border:1px solid rgba(201,168,76,.2);border-radius:8px;font-size:10px;color:var(--text2);line-height:1.6;}
  .pronon-makhraj-tag{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:10px;background:rgba(62,184,160,.1);border:1px solid rgba(62,184,160,.3);font-size:8px;letter-spacing:1px;color:var(--teal2);}
  .pronon-nav-tabs{display:flex;gap:0;border-bottom:1px solid var(--border);margin-bottom:20px;overflow-x:auto;flex-shrink:0;}
  .pronon-nav-tab{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1.5px;color:var(--text3);padding:10px 16px;background:transparent;border:none;cursor:pointer;border-bottom:2px solid transparent;transition:all .2s;white-space:nowrap;flex-shrink:0;}
  .pronon-nav-tab:hover{color:var(--text2);}
  .pronon-nav-tab.active{color:var(--gold);border-bottom-color:var(--gold);}
  .pronon-two-col{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start;}
  .makharij-diagram-container{width:100%;max-width:520px;margin:0 auto;}
  .makharij-svg{width:100%;height:auto;border-radius:10px;}
  .makharij-hotspot:hover circle{filter:drop-shadow(0 0 6px #ffb703);}
  .heavy-detail-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start;}
  .contrast-cards-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
  @media (max-width:850px){
    .pronon-two-col{grid-template-columns:1fr;}
    .heavy-detail-grid{grid-template-columns:1fr !important;}
    .contrast-cards-grid{grid-template-columns:1fr !important;}
    .pronon-page{padding:16px 14px 80px;}
  }

  /* ── MISC ─────────────────────────────────────────────────────────── */
  .loading{display:flex;flex-direction:column;align-items:center;justify-content:center;height:200px;gap:12px;color:var(--text3);font-size:11px;letter-spacing:2px;}
  .loading-ring{width:32px;height:32px;border:2px solid var(--border);border-top-color:var(--gold);border-radius:50%;animation:spin .8s linear infinite;}
  @keyframes spin{to{transform:rotate(360deg);}}
  @keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
  @keyframes blink{0%,100%{opacity:1}50%{opacity:0}}
  .empty-state{display:flex;align-items:center;justify-content:center;height:300px;color:var(--text3);font-size:11px;letter-spacing:2px;flex-direction:column;gap:12px;}
  /* ── Quran Book (CSS 3D Transforms — inspired by Codrops AnimatedBooks) ── */
  .qbook-wrapper{
    display:flex;flex-direction:column;height:100%;
    background:radial-gradient(ellipse at 50% 30%,#18090200 0%,#060200 100%);
    align-items:center;justify-content:space-between;overflow:hidden;position:relative;
    background-color:#0c0501;
  }
  /* ── Scene / perspective ── */
  .qbook-scene{
    perspective:2000px;perspective-origin:50% 40%;
    display:flex;align-items:center;justify-content:center;
    flex:1;width:100%;position:relative;
  }
  /* ── Book root ── */
  .qbook{
    position:relative;transform-style:preserve-3d;
    transition:transform .5s ease;
    transform:rotateX(4deg) rotateY(-1deg);
  }
  /* ── Hardcover front ── */
  .qbook-hc-front{
    position:absolute;top:0;left:0;width:100%;height:100%;
    transform-style:preserve-3d;transform-origin:left center;
    transition:transform .82s cubic-bezier(.645,.045,.355,1.000),opacity .26s ease 0s,visibility 0s linear 0s;
    z-index:150;
  }
  .qbook-hc-front > li:first-child{
    /* front face */
    position:absolute;top:0;left:0;width:100%;height:100%;
    border-radius:0 3px 3px 0;overflow:hidden;
    background:linear-gradient(135deg,#2d0e02 0%,#5c1e06 35%,#8b3410 55%,#5c1e06 75%,#2d0e02 100%);
    box-shadow:inset -6px 0 20px rgba(0,0,0,.5),inset 0 0 40px rgba(0,0,0,.3),0 18px 44px rgba(0,0,0,.78);
    backface-visibility:hidden;
    display:flex;align-items:center;justify-content:center;
  }
  .qbook-hc-front > li:last-child{
    /* back face of front cover (inside) */
    position:absolute;top:0;left:0;width:100%;height:100%;
    border-radius:0 3px 3px 0;overflow:hidden;
    background:linear-gradient(to right,#1a0500,#3d1208);
    transform:rotateY(180deg);backface-visibility:hidden;
  }
  /* front cover open state — flips open then hides completely behind/away from spread */
  .qbook-hc-front.qbook-open,
  .qbook-open .qbook-hc-front{
    transform:rotateY(-180deg);
    opacity:0;
    visibility:hidden;
    pointer-events:none;
    z-index:0;
    transition:transform .82s cubic-bezier(.645,.045,.355,1.000),opacity .26s ease .52s,visibility 0s linear .78s;
  }
  .qbook-hc-front:not(.qbook-open){
    cursor:pointer;
  }
  .qbook-hc-front:not(.qbook-open):hover > li:first-child{
    box-shadow:inset -6px 0 20px rgba(0,0,0,.45),inset 0 0 40px rgba(201,168,76,.14),0 22px 52px rgba(0,0,0,.85);
  }
  /* Left wing (back board + left page) stays folded edge-on at the spine during the first half of opening (0..48%), then unfolds smoothly with the cover onto the left table */
  .qbook-opening-left{
    transform-origin:right center;
    animation:qOpenLeftWing .82s cubic-bezier(.25,.8,.25,1) forwards;
    pointer-events:none;
  }
  @keyframes qOpenLeftWing{
    0%,46%{
      transform:rotateY(90deg);
      opacity:0;
    }
    50%{
      transform:rotateY(84deg);
      opacity:1;
    }
    100%{
      transform:rotateY(0deg);
      opacity:1;
    }
  }
  /* Cover decorative design */
  .qbook-cover-design{
    position:absolute;inset:0;display:flex;flex-direction:column;
    align-items:center;justify-content:center;gap:4px;
    padding:16px;
  }
  .qbook-cover-title{
    font-family:'Amiri Quran',serif;font-size:clamp(16px,4vw,32px);
    color:#c9a84c;direction:rtl;text-align:center;line-height:1.4;
    text-shadow:0 0 20px rgba(201,168,76,.4),0 2px 4px rgba(0,0,0,.6);
  }
  .qbook-cover-sub{
    font-family:'Cinzel',serif;font-size:clamp(6px,1.2vw,9px);
    letter-spacing:3px;color:rgba(201,168,76,.55);text-align:center;
    margin-top:4px;
  }
  /* Gold border on cover */
  .qbook-cover-design::before{
    content:'';position:absolute;inset:8%;
    border:1px solid rgba(201,168,76,.30);pointer-events:none;
  }
  .qbook-cover-design::after{
    content:'';position:absolute;inset:11%;
    border:1px solid rgba(201,168,76,.15);pointer-events:none;
  }
  /* Medallion ornament */
  .qbook-medallion{
    width:clamp(40px,8vw,70px);height:clamp(40px,8vw,70px);
    border-radius:50%;
    background:radial-gradient(circle,rgba(201,168,76,.25) 0%,rgba(201,168,76,.05) 60%,transparent 100%);
    border:1px solid rgba(201,168,76,.35);
    display:flex;align-items:center;justify-content:center;
    font-size:clamp(18px,3.5vw,28px);
    margin-bottom:4px;
  }
  /* ── Hardcover back ── */
  .qbook-hc-back{
    position:absolute;top:0;left:0;width:100%;height:100%;
    z-index:0;
  }
  .qbook-hc-back > li:first-child{
    position:absolute;top:0;left:0;width:100%;height:100%;
    border-radius:3px 0 0 3px;overflow:hidden;
    background:linear-gradient(135deg,#2d0e02,#4a1608,#2d0e02);
    box-shadow:-3px 0 10px rgba(0,0,0,.4),inset 3px 0 10px rgba(0,0,0,.3);
  }
  .qbook-hc-back > li:last-child{
    position:absolute;top:0;right:-8px;width:8px;height:100%;
    background:linear-gradient(to right,#1a0500,#0a0200);
    border-radius:0 2px 2px 0;
  }
  /* ── Spine ── */
  .qbook-spine-el{
    position:absolute;top:0;left:0;
    width:100%;height:100%;
    transform:translateX(-100%) rotateY(-90deg);
    transform-origin:right center;
    background:linear-gradient(to bottom,#0e0300,#3a1204,#7c3010,#c07828,#e8a840,#c07828,#7c3010,#3a1204,#0e0300);
    display:flex;align-items:center;justify-content:center;
    overflow:hidden;
  }
  .qbook-spine-el::before{
    content:'';position:absolute;inset:0;
    background:repeating-linear-gradient(to bottom,transparent 0,transparent 18px,rgba(255,195,70,.10) 18px,rgba(255,195,70,.10) 19px);
  }
  .qbook-spine-text{
    writing-mode:vertical-rl;text-orientation:mixed;transform:rotate(180deg);
    font-family:'Amiri Quran',serif;font-size:clamp(8px,1.5vw,12px);
    color:rgba(201,168,76,.55);letter-spacing:3px;white-space:nowrap;
    text-shadow:0 0 8px rgba(201,168,76,.2);
  }
  /* ── Pages stack ── */
  .qbook-pages{
    position:absolute;top:3px;left:3px;right:3px;bottom:3px;
    transform-style:preserve-3d;
  }
  .qbook-pages > li{
    position:absolute;top:0;left:0;width:100%;height:100%;
    border-radius:0 2px 2px 0;overflow:hidden;
    background:linear-gradient(to right,#f5ead0,#fdf8ea,#f5ead0);
  }
  .qbook-pages > li:nth-child(1){ transform:translateX(0px);background:#f0e4c0; }
  .qbook-pages > li:nth-child(2){ transform:translateX(-1px);background:#f3e8c8; }
  .qbook-pages > li:nth-child(3){ transform:translateX(-2px);background:#f6ecce; }
  .qbook-pages > li:nth-child(4){ transform:translateX(-3px);background:#f9f0d4; }
  .qbook-pages > li:nth-child(5){ transform:translateX(-4px);background:#fcf4da; }
  /* ── Individual flipping page ── */
  .qbook-page{
    position:absolute;top:0;height:100%;width:100%;
    transform-style:preserve-3d;transform-origin:left center;
    z-index:200;
  }
  .qbook-page-face{
    position:absolute;top:0;left:0;width:100%;height:100%;
    backface-visibility:hidden;overflow:hidden;
    border-radius:0 2px 2px 0;
    background:linear-gradient(160deg,#fef9ee 0%,#fdf3d8 40%,#faecc0 100%);
  }
  .qbook-page-face-back{
    transform:rotateY(180deg);
    background:linear-gradient(160deg,#fdf8e8 0%,#fcefd2 50%,#f8e4b8 100%);
  }
  /* Paper grain on pages */
  .qbook-page-face::after{
    content:'';position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;opacity:.5;
    background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)' opacity='.08'/%3E%3C/svg%3E");
  }
  /* Flip animations — both lift toward +Z (viewer) cleanly */
  .qbook-flip-fwd{animation:qFlipFwd .72s cubic-bezier(.455,.030,.515,.955) forwards;}
  .qbook-flip-bwd{animation:qFlipBwd .72s cubic-bezier(.455,.030,.515,.955) forwards;}
  @keyframes qFlipFwd{
    0%  {transform:rotateY(0deg);z-index:200;}
    100%{transform:rotateY(180deg);z-index:200;}
  }
  @keyframes qFlipBwd{
    0%  {transform:rotateY(0deg);z-index:200;}
    100%{transform:rotateY(-180deg);z-index:200;}
  }
  /* Shadow during page turn */
  .qbook-flip-fwd .qbook-page-face::before,
  .qbook-flip-bwd .qbook-page-face::before{
    content:'';position:absolute;inset:0;z-index:10;pointer-events:none;
    animation:qShadowFwd .72s cubic-bezier(.455,.030,.515,.955) forwards;
  }
  .qbook-flip-bwd .qbook-page-face::before{
    animation:qShadowBwd .72s cubic-bezier(.455,.030,.515,.955) forwards;
  }
  @keyframes qShadowFwd{
    0%  {background:linear-gradient(to right,rgba(0,0,0,.0),rgba(0,0,0,.0));}
    20% {background:linear-gradient(to right,rgba(0,0,0,.22),rgba(0,0,0,.0));}
    50% {background:linear-gradient(to left,rgba(0,0,0,.28),rgba(0,0,0,.05) 40%,transparent);}
    100%{background:linear-gradient(to right,rgba(0,0,0,.0),rgba(0,0,0,.0));}
  }
  @keyframes qShadowBwd{
    0%  {background:linear-gradient(to right,rgba(0,0,0,.0),rgba(0,0,0,.0));}
    20% {background:linear-gradient(to left,rgba(0,0,0,.22),rgba(0,0,0,.0));}
    50% {background:linear-gradient(to right,rgba(0,0,0,.28),rgba(0,0,0,.05) 40%,transparent);}
    100%{background:linear-gradient(to right,rgba(0,0,0,.0),rgba(0,0,0,.0));}
  }
  /* Click zones */
  .qbook-click{position:absolute;top:0;height:100%;width:44%;cursor:pointer;z-index:300;transition:background .2s;}
  .qbook-click-left{left:0;}.qbook-click-right{right:0;}
  .qbook-click:hover{background:rgba(255,240,180,.03);}
  /* Page content */
  .qbook-page-content{
    padding:clamp(8px,2%,20px) clamp(7px,2%,16px) clamp(6px,1.5%,12px);
    direction:rtl;font-family:'Amiri Quran',serif;color:#1a0a03;
    overflow:hidden;height:100%;display:flex;flex-direction:column;
    box-sizing:border-box;position:relative;
  }
  /* Inset border */
  .qbook-page-content::before{
    content:'';position:absolute;
    inset:clamp(4px,1.2%,8px);
    border:1px solid rgba(139,90,20,.14);pointer-events:none;border-radius:1px;
  }
  /* Spine shadow on page */
  .qbook-page-content::after{
    content:'';position:absolute;top:0;bottom:0;left:0;width:20%;
    background:linear-gradient(to right,rgba(0,0,0,.08),transparent);
    pointer-events:none;
  }
  .qbook-page-content-right::after{
    left:auto;right:0;
    background:linear-gradient(to left,rgba(0,0,0,.08),transparent);
  }
  .qbook-ayah-text{line-height:2.1;text-align:justify;word-break:break-word;flex:1;overflow:hidden;}
  .qbook-surah-header{
    text-align:center;font-family:'Cinzel',serif;font-size:clamp(7px,1.3vw,9px);letter-spacing:1.5px;
    color:#7a4010;
    border-top:1px solid rgba(139,90,20,.28);border-bottom:1px solid rgba(139,90,20,.28);
    padding:4px 0;margin:6px 0 4px;
    background:linear-gradient(to right,transparent,rgba(201,168,76,.09),transparent);
  }
  .qbook-basmala{
    text-align:center;font-family:'Amiri Quran',serif;color:#3d1a05;
    margin:3px 0 5px;direction:rtl;text-shadow:0 1px 2px rgba(255,255,255,.6);
  }
  .qbook-page-num{
    text-align:center;font-family:'Cinzel',serif;font-size:clamp(6px,1.1vw,7.5px);
    letter-spacing:2.5px;color:rgba(120,76,20,.48);
    padding-top:5px;border-top:1px solid rgba(139,90,20,.12);
    margin-top:auto;
  }
  .qbook-page-num::before,.qbook-page-num::after{content:'❧';font-size:8px;color:rgba(139,90,20,.22);margin:0 4px;}
  .qbook-ayah-num{font-size:.68em;color:#9b6020;padding:0 2px;vertical-align:middle;font-family:'Amiri Quran',serif;}
  .qbook-loading-page{display:flex;align-items:center;justify-content:center;height:100%;
    font-family:'Amiri Quran',serif;font-size:clamp(24px,5vw,40px);color:rgba(139,92,26,.14);direction:rtl;}
  /* Topbar */
  .qbook-topbar{
    display:flex;align-items:center;gap:10px;width:100%;padding:10px 20px;
    box-sizing:border-box;flex-shrink:0;flex-wrap:wrap;
    background:linear-gradient(to bottom,rgba(0,0,0,.38),transparent);
  }
  /* Bottom nav */
  .qbook-botnav{display:flex;align-items:center;gap:14px;padding:10px 0 16px;flex-shrink:0;flex-wrap:wrap;justify-content:center;}
  .qbook-navbtn{
    font-size:9px;letter-spacing:1.5px;padding:6px 18px;font-family:'Cinzel',serif;
    background:rgba(201,168,76,.08);border:1px solid rgba(201,168,76,.30);
    color:var(--gold2);border-radius:8px;cursor:pointer;transition:all .2s;
  }
  .qbook-navbtn:hover:not(:disabled){background:rgba(201,168,76,.18);border-color:rgba(201,168,76,.55);}
  .qbook-navbtn:disabled{opacity:.3;cursor:default;}
  .qbook-navlabel{font-size:9px;letter-spacing:1.5px;color:rgba(201,168,76,.4);font-family:'Cinzel',serif;min-width:70px;text-align:center;}
  /* Progress bar */
  .qbook-progress{width:88px;height:2px;background:rgba(201,168,76,.10);border-radius:2px;overflow:hidden;margin-top:4px;}
  .qbook-progress-bar{height:100%;border-radius:2px;background:linear-gradient(to right,#7a3c0a,#c9a84c);transition:width .5s;}
  /* Open/close book button */
  .qbook-open-btn{
    font-size:clamp(7px,1.5vw,9px);letter-spacing:clamp(2px,0.5vw,3px);
    padding:clamp(4px,1vh,6px) clamp(12px,2.5vw,20px);
    font-family:'Cinzel',serif;border-radius:20px;cursor:pointer;
    background:rgba(0,0,0,.38);border:1px solid rgba(201,168,76,.25);
    color:rgba(201,168,76,.72);text-shadow:0 0 12px rgba(201,168,76,.35);
    animation:qbpulse 2.4s ease-in-out infinite;
  }
  @keyframes qbpulse{0%,100%{opacity:.5;transform:scale(1)}50%{opacity:1;transform:scale(1.04)}}
  /* Surah picker */
  .qbook-surah-select{
    background:rgba(201,168,76,.08);border:1px solid rgba(201,168,76,.25);
    color:var(--gold2);font-family:'Cinzel',serif;font-size:9px;letter-spacing:1px;
    border-radius:6px;padding:4px 8px;outline:none;cursor:pointer;
  }
  .qbook-surah-select option{background:#1a0a03;color:#c9a84c;}
  /* Responsive */
  @media(max-width:600px){
    .qbook-page-content{padding:8px 7px 6px;}
  }

  .empty-arabic{font-family:'Amiri Quran',serif;font-size:32px;color:var(--gold);opacity:.3;direction:rtl;}

  /* ══════════════════════════════════════════════════════════════════
     RESPONSIVE — TABLET  (≤ 1080px / ≤ 900px)
  ══════════════════════════════════════════════════════════════════ */
  @media (max-width:1080px) {
    .desktop-only { display:none !important; }
    .header-actions { overflow-x:auto; scrollbar-width:none; -webkit-overflow-scrolling:touch; }
    .header-actions::-webkit-scrollbar { display:none; }
  }
  @media (max-width:900px) {
    :root{ --sidebar-w:240px; }
    .header-bismillah{ display:none; }
    .header-nav{ min-width:140px; }
    .ayat-arabic{ font-size:var(--ayat-font-size, 22px); }
    .recit-compare{ font-size:22px; line-height:2.2; }
    .surah-header{ padding:4px 10px; }
    .surah-header-ornament{ font-size:18px; }
    .bismillah-line{ font-size:17px; padding:5px 12px; }
    .player-info{ min-width:90px; max-width:140px; }
  }
  @media (max-width:880px) {
    .header-nav{ flex:0 1 auto; min-width:0; gap:2px; }
    .header-nav-btn{ flex:0 0 auto; min-width:34px; padding:5px 8px; }
    .header-nav-btn .nav-label{ display:none; }
    .header-nav-btn .nav-icon{ font-size:14px; margin:0; }
  }

  /* ══════════════════════════════════════════════════════════════════
     RESPONSIVE — MOBILE  (≤ 640px)
  ══════════════════════════════════════════════════════════════════ */
  @media (max-width:640px) {
    :root{ --sidebar-w:min(320px, 86vw); --header-h:calc(42px + env(safe-area-inset-top, 0px)); --player-h:54px; }

    * { -webkit-tap-highlight-color: transparent; }
    button, input, select, a { touch-action: manipulation; }

    /* Header: Ultra-compact fluid bar */
    .header{ padding:max(env(safe-area-inset-top, 0px), 0px) 5px 0 5px; height:var(--header-h); gap:4px; }
    .header-left{ gap:4px; flex-shrink:0; }
    .header-menu-btn{ width:28px; height:28px; font-size:13px; border-radius:7px; }
    .header-logo{ font-size:11px; letter-spacing:1px; }
    .header-logo .header-subtitle{ font-size:4.5px; letter-spacing:1px; }
    
    .header-nav{ padding:2px; gap:1px; border-radius:7px; flex:1 1 110px; min-width:108px; justify-content:space-around; }
    .header-nav-btn{ padding:3px 2px; font-size:7.5px; letter-spacing:0; border-radius:5px; flex:1; min-width:20px; }
    .header-nav-btn .nav-label{ display:none; }
    .header-nav-btn .nav-icon{ font-size:13.5px; margin:0; }

    .header-actions{ gap:2px; flex:0 1 auto; min-width:0; overflow-x:auto; scrollbar-width:none; -webkit-overflow-scrolling:touch; }
    .header-actions::-webkit-scrollbar{ display:none; }
    .voice-btn{ width:27px; height:27px; font-size:12px; border-radius:7px; }
    .header-tool-btn{ width:27px; height:27px; padding:0; justify-content:center; border-radius:7px; }
    .header-tool-btn .tool-label{ display:none; }
    .header-ui-edit-btn{ width:27px; height:27px; min-width:27px; padding:0; justify-content:center; border-radius:7px; }
    .header-compact-btn{ width:27px; height:27px; min-width:27px; padding:0; justify-content:center; border-radius:7px; }
    .desktop-only-action{ display:none !important; }
    .header-ux-badge{ height:26px !important; padding:0 5px !important; font-size:8px !important; gap:2px !important; border-radius:6px !important; }
    .header-ux-badge .ux-badge-label{ display:none !important; }
    .header-ux-badge .ux-badge-icon{ font-size:11px !important; }
    
    .header-user-btn{ width:27px; height:27px; }
    .header-avatar,.header-avatar-placeholder{ width:22px; height:22px; font-size:10px; }

    /* Ultra-compact Surah Header Mobile Specifics */
    .m-surah-card-compact{ padding:3px 6px 2px 6px; }
    .m-compact-ar{ font-size:16px; }
    .m-compact-en{ font-size:9px; }
    .m-compact-meta{ display:none; } /* Hide 114v on narrow mobile to keep title spacious */
    .m-surah-actions-bar{ flex-wrap:wrap; justify-content:center; gap:4px; padding:4px 6px; overflow-x:visible; }
    .m-surah-actions-bar #surah-header-ux-badge{ display:none; }
    .m-action-btn{ height:24px; padding:0 6px; font-size:7.5px; }
    .m-compact-bism-text{ font-size:13px; }
    .study-recency-legend-bar{ padding:5px 8px; gap:4px; }
    .edge-pills-bar{ max-width:calc(100% - 8px); gap:3px 4px; }
    .edge-pills-bar .page-edge-pill,.edge-pills-bar .hizb-edge-pill,.edge-pills-bar .quarter-edge-pill,.edge-pills-bar .juz-edge-pill{
      font-size:6.5px; letter-spacing:0.6px; padding:2.5px 7px; max-width:100%; white-space:normal; text-align:center; line-height:1.25;
    }

    /* Sidebar becomes a sliding drawer aligned below header */
    .sidebar{
      position:fixed; top:var(--header-h); left:0; bottom:0; z-index:300;
      width:var(--sidebar-w); transform:translateX(-100%);
      visibility:hidden; pointer-events:none;
      transition:transform .25s cubic-bezier(.2,0,0,1), visibility 0s linear .25s;
      box-shadow:4px 0 32px rgba(0,0,0,.6);
    }
    .sidebar.open{ transform:translateX(0); visibility:visible; pointer-events:auto; transition:transform .25s cubic-bezier(.2,0,0,1), visibility 0s linear 0s; }

    /* Overlay when sidebar open */
    .sidebar-overlay{
      display:none; position:fixed; inset:0; z-index:299;
      background:rgba(0,0,0,.6); backdrop-filter:blur(3px);
    }
    .sidebar-overlay.open{ display:block; }

    /* Main takes full width */
    .main{ width:100%; }

    /* Ayat list */
    .ayat-scroll{ padding:22px 0 calc(var(--player-h) + var(--player-loop-h) + env(safe-area-inset-bottom, 0px) + 36px); }
    .ayat-row.page-start,.ayat-row.hizb-start,.ayat-row.quarter-start,.ayat-row.juz-start{ margin-top:32px; }
    .ayat-row.page-end,.ayat-row.hizb-end,.ayat-row.quarter-end,.ayat-row.juz-end{ margin-bottom:28px; }
    .ayat-main{ padding:10px 12px; gap:8px; }
    .ayat-arabic{ font-size:var(--ayat-font-size, 20.5px); line-height:1.95; }
    .ayat-number-badge{ width:28px; height:28px; font-size:9px; }
    .submenu{ padding:10px 12px 14px; }
    .submenu-tabs{ overflow-x:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; gap:4px; }
    .submenu-tabs::-webkit-scrollbar{ display:none; }
    .mode-btn{ padding:5px 8px; font-size:8px; white-space:nowrap; flex-shrink:0; }

    /* Clean 2-tier Page & Part Navigator Bar on mobile */
    .page-navigator-bar, .part-navigator-bar {
      padding: 5px 6px;
      gap: 4px;
      row-gap: 5px;
    }
    .page-nav-group-center {
      gap: 4px;
    }
    .page-nav-btn {
      padding: 2px 5px !important;
      font-size: 7.5px !important;
    }
    .page-nav-input {
      width: 36px !important;
      font-size: 11px !important;
      padding: 2px 3px !important;
    }
    .page-nav-badge {
      font-size: 7px !important;
      padding: 1.5px 5px !important;
      letter-spacing: 0.4px !important;
    }
    .page-nav-badge-sub {
      display: none;
    }
    .ayat-mastery-col {
      min-width: 46px;
      gap: 2px;
    }
    .ayat-mastery-badge {
      font-size: 7px;
      padding: 1.5px 4px;
    }

    /* Surah header compact */
    .surah-header{ padding:3px 8px; }
    .surah-header-ornament{ font-size:16px; }
    .surah-header-bismillah{ font-size:12.5px !important; }
    .surah-header-title{ font-size:7.5px; letter-spacing:.8px; }
    .bismillah-line{ font-size:16px; padding:4px 10px; }

    /* TS & Options bar compact & touch friendly */
    .ts-global-bar{ padding:3px 8px; gap:5px; min-height:28px; overflow-x:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
    .ts-global-bar::-webkit-scrollbar{ display:none; }

    /* Floating popovers (Tajweed, Options, Langue) become responsive centered panels on mobile */
    .panel-expand, .panel-expand-right{
      position:fixed !important;
      top:calc(var(--header-h) + 40px) !important;
      left:8px !important;
      right:8px !important;
      width:auto !important;
      min-width:0 !important;
      max-width:none !important;
      z-index:200 !important;
      margin:0 !important;
    }
    .tajweed-panel{
      max-height:calc(85vh - var(--header-h));
      overflow-y:auto;
      box-shadow:0 16px 40px rgba(0,0,0,.75), 0 0 16px rgba(201,168,76,.15);
    }

    /* Player compact */
    .player-bar{ padding-bottom:max(env(safe-area-inset-bottom, 0px), 4px); }
    .player-row{ padding:4px 8px; gap:6px; justify-content:space-between; flex-wrap:wrap; }
    .player-controls{ flex-wrap:wrap; min-width:0; max-width:100%; justify-content:flex-end; gap:4px; }
    .player-info{ display:flex !important; min-width:0 !important; max-width:130px !important; flex:1 1 auto !important; }
    .player-surah{ font-size:9.5px !important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .player-ayah{ font-size:8px !important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .ctrl-btn{ width:30px !important; height:30px !important; min-height:30px !important; max-height:30px !important; font-size:11px !important; }
    .ctrl-btn.play-btn{ width:36px !important; height:36px !important; min-height:36px !important; max-height:36px !important; font-size:13px !important; }
    .player-speed-select{ height:30px !important; min-height:30px !important; max-height:30px !important; padding:0 4px !important; font-size:10px !important; }
    .player-tajweed-modal-trigger{ width:30px !important; height:30px !important; min-height:30px !important; max-height:30px !important; padding:0 !important; border-radius:50% !important; font-size:13px !important; }
    .reciter-trigger{position:fixed;right:12px;bottom:calc(var(--player-h) + env(safe-area-inset-bottom, 0px) + 10px);z-index:201;min-height:42px;padding:0 12px;border-radius:22px;background:var(--surface2);box-shadow:0 6px 20px rgba(0,0,0,.35);}
    .reciter-trigger-label{display:inline;max-width:110px;}
    .reciter-sheet{right:0;bottom:0;width:100%;max-height:min(82dvh,680px);border-radius:18px 18px 0 0;}
    .reciter-sheet-header{padding:16px 14px 12px;}
    .reciter-list{padding-bottom:16px;}
    .reciter-option{min-height:52px;font-size:15px;}
    .player-progress-container{ padding:1px 10px 4px !important; }
    .player-timeline-row{ gap:6px !important; }
    .player-time-label{ font-size:7.5px !important; }
    .progress-text{ display:none; }
    .loop-bar{ padding:4px 12px 6px; gap:6px; }
    .loop-rep-wrap{ display:none; }

    /* Recitation */
    .recit-compare{ font-size:18px; line-height:2; padding:10px 10px; }
    .recit-score-arc{ width:68px; height:68px; }
    .recit-score-arc-num{ font-size:17px; }
    .recit-mic-circle{ width:56px; height:56px; font-size:22px; }
    .recit-mic-zone{ padding:14px 10px; }
    .recit-debug-table{ font-size:9px; }
    .recit-debug-table td,.recit-debug-table th{ padding:3px 4px; }

    /* Voice help full-width on mobile */
    .voice-help{ right:8px; left:8px; max-width:none; top:calc(var(--header-h) + 6px); }

    /* Ayat FullScreen Modal (Big View) Mobile Overrides */
    .hide-mobile{ display:none !important; }
    .show-mobile{ display:inline-flex !important; }
    .fs-float-nav{ display:none !important; }

    #ayat-fullscreen-modal {
      width: 100vw !important;
      max-width: 100vw !important;
      height: 100% !important;
      height: 100dvh !important;
      max-height: 100dvh !important;
      box-sizing: border-box !important;
      overflow: hidden !important;
    }
    #ayat-fullscreen-modal .fs-header {
      width: 100% !important;
      max-width: 100vw !important;
      box-sizing: border-box !important;
      padding: max(env(safe-area-inset-top, 0px), 6px) 8px 6px 8px !important;
    }
    #ayat-fullscreen-modal .fs-header-row-1,
    #ayat-fullscreen-modal .fs-header-row-2 {
      width: 100% !important;
      max-width: 100% !important;
      box-sizing: border-box !important;
    }
    #ayat-fullscreen-modal .fs-body {
      padding: 10px 8px calc(86px + env(safe-area-inset-bottom, 0px)) !important;
      box-sizing: border-box !important;
      max-width: 100vw !important;
      overflow-x: hidden !important;
    }
    #ayat-fullscreen-modal .fs-footer {
      padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px)) !important;
      max-width: 100vw !important;
      box-sizing: border-box !important;
      overflow-x: auto !important;
      -webkit-overflow-scrolling: touch !important;
    }
    #ayat-fullscreen-modal .fs-footer::-webkit-scrollbar { display: none; }
    #ayat-fullscreen-modal .fs-arabic-text { padding: 0 4px !important; line-height: 2.1 !important; word-break: break-word !important; }
    #ayat-fullscreen-modal .fs-reciter-dialog {
      max-height: 80dvh !important;
      border-radius: 16px 16px 0 0 !important;
      align-self: flex-end !important;
      margin: 0 !important;
      width: 100% !important;
      box-sizing: border-box !important;
    }
    #ayat-fullscreen-modal #btn-fs-return-normal,
    #ayat-fullscreen-modal #btn-fs-mobile-close,
    #ayat-fullscreen-modal #btn-fs-footer-exit {
      flex-shrink: 0 !important;
    }
  }

  /* Utility display classes default */
  .hide-mobile{ display:inline-flex; }
  .show-mobile{ display:none; }
  .fs-float-nav{ display:flex; }
  @media (max-width:768px){
    .fs-float-nav{ display:none !important; }
  }

  /* ══════════════════════════════════════════════════════════════════
     RESPONSIVE — SMALL MOBILE  (≤ 400px)
  ══════════════════════════════════════════════════════════════════ */
  @media (max-width:440px) {
    .header{ padding:max(env(safe-area-inset-top, 0px), 0px) 4px 0 4px; gap:3px; }
    .header-menu-btn{ width:26px; height:26px; font-size:12px; border-radius:7px; }
    .header-logo{ display:none; }
    .header-nav{ min-width:100px; }
    .header-nav-btn{ padding:3px 2px; min-width:18px; }
    .header-nav-btn .nav-icon{ font-size:13px; }
    .voice-btn{ width:26px; height:26px; font-size:11.5px; border-radius:7px; }
    .header-tool-btn{ width:26px; height:26px; font-size:11.5px; border-radius:7px; }
    .header-ui-edit-btn,.header-compact-btn{ width:26px; height:26px; min-width:26px; font-size:11.5px; border-radius:7px; }
    .header-user-btn{ width:26px; height:26px; }
    .header-avatar,.header-avatar-placeholder{ width:21px; height:21px; font-size:9.5px; }
    .ayat-arabic{ font-size:var(--ayat-font-size, 18px); line-height:1.9; }
    .recit-compare{ font-size:16px; }
    .surah-header{ padding:2px 6px; }
    .surah-header-ornament{ font-size:15px; }
    .surah-header-bismillah{ font-size:12px !important; }
    .bismillah-line{ font-size:15px; padding:3px 8px; }
    .ts-global-bar{ padding:2px 4px; gap:3px; }
  }

  /* ── COLLECTIONS PAGE ────────────────────────────────────────────── */
  .collections-page{flex:1;overflow-y:auto;padding:24px 28px 80px;display:flex;flex-direction:column;gap:20px;}
  .coll-top-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;}
  .coll-create-form{display:flex;gap:8px;align-items:center;flex:1;min-width:200px;}
  .coll-input{flex:1;background:var(--surface2);border:1px solid var(--border2);border-radius:var(--radius-sm);padding:9px 14px;color:var(--text);font-family:'Cinzel',serif;font-size:11px;letter-spacing:1px;outline:none;transition:border-color var(--transition);}
  .coll-input:focus{border-color:var(--gold);}
  .coll-input::placeholder{color:var(--text3);}
  .coll-list{display:flex;flex-direction:column;gap:14px;}
  .coll-card{background:var(--surface);border:1px solid var(--border);border-radius:10px;overflow:hidden;transition:border-color var(--transition);}
  .coll-card:hover{border-color:var(--border2);}
  .coll-card-header{display:flex;align-items:center;gap:12px;padding:13px 18px;cursor:pointer;background:linear-gradient(135deg,var(--surface),var(--surface2));}
  .coll-card-header:hover{background:var(--surface2);}
  .coll-card-icon{width:34px;height:34px;border-radius:8px;background:rgba(201,168,76,.12);border:1px solid rgba(201,168,76,.3);display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;}
  .coll-card-name{font-size:11px;letter-spacing:2px;color:var(--gold2);font-weight:600;flex:1;}
  .coll-card-count{font-size:9px;letter-spacing:1px;color:var(--text3);padding:2px 8px;border:1px solid var(--border2);border-radius:10px;flex-shrink:0;}
  .coll-card-chevron{font-size:10px;color:var(--text3);transition:transform .2s;flex-shrink:0;}
  .coll-card-chevron.open{transform:rotate(90deg);}
  .coll-card-actions{display:flex;gap:6px;align-items:center;flex-shrink:0;}
  .coll-ayat-list{border-top:1px solid var(--border);display:flex;flex-direction:column;}
  .coll-ayat-row{display:flex;align-items:flex-start;gap:12px;padding:12px 18px;border-bottom:1px solid rgba(42,47,64,.4);transition:background var(--transition);}
  .coll-ayat-row:last-child{border-bottom:none;}
  .coll-ayat-row:hover{background:rgba(255,255,255,.02);}
  .coll-ayat-ref{display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0;width:46px;}
  .coll-ayat-surah{font-size:8px;letter-spacing:1px;color:var(--text3);}
  .coll-ayat-num{width:28px;height:28px;border:1px solid var(--border2);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--gold);font-weight:600;}
  .coll-ayat-text{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 20px);line-height:1.9;direction:rtl;text-align:right;flex:1;color:var(--text);}
  .coll-ayat-btns{display:flex;flex-direction:column;gap:4px;flex-shrink:0;align-self:center;}
  .coll-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px 20px;gap:14px;color:var(--text3);}
  .coll-empty-arabic{font-family:'Amiri Quran',serif;font-size:36px;color:var(--gold);opacity:.3;direction:rtl;}
  .coll-empty-msg{font-size:10px;letter-spacing:2px;text-align:center;line-height:1.8;}
  /* Modal overlay for "add to collection" */
  .coll-modal-overlay{position:fixed;inset:0;z-index:3000;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;}
  .coll-modal{background:var(--surface2);border:1px solid var(--border2);border-radius:12px;padding:24px;width:100%;max-width:400px;display:flex;flex-direction:column;gap:16px;box-shadow:0 24px 64px rgba(0,0,0,.5);}
  .coll-modal-title{font-size:11px;letter-spacing:3px;color:var(--gold2);}
  .coll-modal-subtitle{font-family:'Amiri Quran',serif;font-size:17px;direction:rtl;text-align:right;color:var(--text2);line-height:1.7;padding:8px 12px;background:var(--surface3);border-radius:6px;border:1px solid var(--border);}
  .coll-modal-list{display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;}
  .coll-modal-item{display:flex;align-items:center;gap:10px;padding:9px 14px;border:1px solid var(--border);border-radius:8px;cursor:pointer;transition:all .15s;}
  .coll-modal-item:hover{border-color:var(--gold);background:rgba(201,168,76,.07);}
  .coll-modal-item.selected{border-color:var(--teal);background:rgba(62,184,160,.08);}
  .coll-modal-check{width:18px;height:18px;border-radius:4px;border:1px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:10px;flex-shrink:0;transition:all .15s;}
  .coll-modal-item.selected .coll-modal-check{background:var(--teal);border-color:var(--teal);color:var(--bg);}
  .coll-modal-item-name{font-size:10px;letter-spacing:1.5px;color:var(--text2);flex:1;}
  .coll-modal-item-count{font-size:9px;color:var(--text3);}
  .coll-modal-actions{display:flex;gap:8px;justify-content:flex-end;}
  .coll-modal-new{display:flex;gap:8px;padding-top:8px;border-top:1px solid var(--border);}
  @media(max-width:640px){.collections-page{padding:16px 14px 80px;}.coll-top-bar{flex-direction:column;align-items:stretch;}.coll-ayat-text{font-size:var(--ayat-font-size, 17px);}}
  .coll-search-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 20px;border-bottom:1px solid var(--border2);flex-shrink:0;}
  .coll-search-input{background:var(--surface2);border:1px solid var(--border2);border-radius:var(--radius-sm);padding:7px 12px;color:var(--text);font-family:'Cinzel',serif;font-size:11px;letter-spacing:1px;outline:none;flex:1;min-width:140px;transition:border-color .2s;}
  .coll-search-input:focus{border-color:#c878ff;}
  .coll-search-chip{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1px;padding:5px 12px;border-radius:20px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;transition:all .2s;white-space:nowrap;}
  .coll-search-chip.active{border-color:#c878ff;color:#c878ff;background:rgba(200,120,255,.08);}
  .coll-search-results{flex:1;overflow-y:auto;padding:8px 0;}
  .coll-search-result-item{display:flex;align-items:flex-start;gap:10px;padding:10px 20px;border-bottom:1px solid rgba(42,47,64,.4);cursor:pointer;transition:background .15s;}
  .coll-search-result-item:hover{background:var(--surface2);}
  .coll-search-meta{font-size:9px;letter-spacing:1.5px;color:#c878ff;margin-bottom:4px;}
  .coll-search-arabic{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 18px);direction:rtl;text-align:right;line-height:1.8;color:var(--text);flex:1;}

  /* ── CALENDAR & GOALS ────────────────────────────────────────────── */
  .cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;}
  .cal-day-name{font-size:8px;letter-spacing:1px;color:var(--text3);text-align:center;padding-bottom:4px;font-family:'Cinzel',serif;}
  .cal-cell{aspect-ratio:1;border-radius:6px;border:1px solid var(--border);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;cursor:default;transition:all .15s;position:relative;font-size:9px;color:var(--text3);}
  .cal-cell.today{border-color:var(--gold);color:var(--gold2);font-weight:700;}
  .cal-cell.has-activity{border-color:rgba(62,184,160,.4);}
  .cal-cell.goal-reached{background:rgba(62,184,160,.12);border-color:var(--teal);}
  .cal-cell.goal-partial{background:rgba(201,168,76,.08);border-color:rgba(201,168,76,.4);}
  .cal-cell.other-month{opacity:.3;}
  .cal-cell-num{font-family:'Cinzel',serif;font-size:9px;line-height:1;}
  .cal-cell-dot{width:4px;height:4px;border-radius:50%;flex-shrink:0;}
  .cal-month-nav{display:flex;align-items:center;gap:10px;margin-bottom:12px;}
  .cal-month-title{flex:1;text-align:center;font-family:'Cinzel',serif;font-size:11px;letter-spacing:2px;color:var(--text2);}
  .cal-nav-btn{background:var(--surface2);border:1px solid var(--border2);border-radius:6px;padding:4px 10px;color:var(--text3);cursor:pointer;font-size:12px;transition:all .15s;}
  .cal-nav-btn:hover{border-color:var(--gold);color:var(--gold);}
  .cal-legend{display:flex;gap:12px;margin-top:10px;flex-wrap:wrap;}
  .cal-legend-item{display:flex;align-items:center;gap:5px;font-size:8px;letter-spacing:1px;color:var(--text3);}
  .cal-legend-dot{width:8px;height:8px;border-radius:2px;flex-shrink:0;}
  /* Goals */
  .goals-grid{display:flex;flex-direction:column;gap:12px;}
  .goal-row{display:flex;align-items:center;gap:12px;padding:12px 16px;background:var(--surface);border:1px solid var(--border);border-radius:10px;transition:border-color .15s;}
  .goal-row:hover{border-color:var(--border2);}
  .goal-icon{font-size:20px;flex-shrink:0;width:36px;text-align:center;}
  .goal-info{flex:1;min-width:0;}
  .goal-label{font-size:9px;letter-spacing:2px;color:var(--text3);margin-bottom:3px;}
  .goal-value{font-family:'Cinzel',serif;font-size:13px;color:var(--text2);}
  .goal-track{flex:1;height:5px;background:var(--surface3);border-radius:3px;overflow:hidden;}
  .goal-fill{height:100%;border-radius:3px;transition:width .5s ease;}
  .goal-pct{font-family:'Cinzel',serif;font-size:10px;color:var(--text3);min-width:34px;text-align:right;}
  .goal-edit-btn{background:var(--surface2);border:1px solid var(--border2);border-radius:6px;padding:4px 10px;color:var(--text3);cursor:pointer;font-size:9px;letter-spacing:1px;font-family:'Cinzel',serif;transition:all .15s;flex-shrink:0;}
  .goal-edit-btn:hover{border-color:var(--gold);color:var(--gold2);}
  .goal-input{background:var(--surface2);border:1px solid var(--gold);border-radius:6px;padding:4px 8px;color:var(--text);font-family:'Cinzel',serif;font-size:11px;width:60px;outline:none;text-align:center;}
  .goal-today-box{background:rgba(201,168,76,.06);border:1px solid rgba(201,168,76,.2);border-radius:10px;padding:14px 18px;display:flex;gap:16px;flex-wrap:wrap;align-items:center;}
  .goal-today-stat{display:flex;flex-direction:column;align-items:center;gap:3px;flex:1;min-width:70px;}
  .goal-today-val{font-family:'Cinzel',serif;font-size:20px;color:var(--gold2);}
  .goal-today-label{font-size:8px;letter-spacing:1.5px;color:var(--text3);text-align:center;}
  .goal-streak{display:flex;align-items:center;gap:8px;padding:8px 14px;background:rgba(224,90,90,.06);border:1px solid rgba(224,90,90,.2);border-radius:8px;}
  .goal-streak-fire{font-size:18px;}
  .goal-streak-num{font-family:'Cinzel',serif;font-size:16px;color:#e05a5a;}
  .goal-streak-label{font-size:8px;letter-spacing:1px;color:var(--text3);}
  @media(max-width:640px){.cal-cell{font-size:8px;}.cal-cell-num{font-size:8px;}}

  /* ── RECORDING ────────────────────────────────────────────────────── */
  .rec-wrap{display:flex;flex-direction:column;gap:14px;}
  .rec-btn{display:flex;align-items:center;justify-content:center;gap:10px;padding:14px 20px;border-radius:50px;border:2px solid;cursor:pointer;font-family:'Cinzel',serif;font-size:10px;letter-spacing:2px;transition:all .2s;width:100%;}
  .rec-btn.idle{background:rgba(201,168,76,.08);border-color:var(--gold);color:var(--gold2);}
  .rec-btn.idle:hover{background:rgba(201,168,76,.16);}
  .rec-btn.recording{background:rgba(224,90,90,.15);border-color:var(--red);color:#e05a5a;animation:recPulse 1s ease-in-out infinite;}
  @keyframes recPulse{0%,100%{box-shadow:0 0 0 0 rgba(224,90,90,.4)}50%{box-shadow:0 0 0 8px rgba(224,90,90,0)}}
  .rec-dot{width:10px;height:10px;border-radius:50%;background:currentColor;flex-shrink:0;}
  .rec-timer{font-variant-numeric:tabular-nums;font-size:13px;font-family:'Cinzel',serif;color:var(--red);}
  .rec-list{display:flex;flex-direction:column;gap:8px;}
  .rec-item{background:var(--surface2);border:1px solid var(--border);border-radius:10px;overflow:hidden;transition:border-color .15s;}
  .rec-item:hover{border-color:var(--border2);}
  .rec-item-header{display:flex;align-items:center;gap:10px;padding:10px 14px;}
  .rec-item-icon{width:30px;height:30px;border-radius:50%;background:rgba(62,184,160,.1);border:1px solid rgba(62,184,160,.3);display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;}
  .rec-item-info{flex:1;min-width:0;}
  .rec-item-date{font-size:9px;letter-spacing:1px;color:var(--text3);}
  .rec-item-dur{font-family:'Cinzel',serif;font-size:11px;color:var(--teal2);}
  .rec-item-actions{display:flex;gap:6px;align-items:center;}
  .rec-audio{width:100%;padding:0 14px 10px;display:block;}
  .rec-compare{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 14px 12px;}
  .rec-compare-label{font-size:8px;letter-spacing:1.5px;color:var(--text3);padding-bottom:4px;}

  /* ── INLINE PART PLAYER & AUDIO CHAINING ──────────────────────────── */
  .part-player-card{display:flex;flex-direction:column;gap:8px;padding:8px 10px;background:var(--surface2);border:1px solid var(--border2);border-radius:8px;margin:4px 0 2px;width:100%;box-sizing:border-box;}
  .part-player-inline{display:flex;flex-direction:column;gap:8px;padding:8px 10px;background:var(--surface2);border:1px solid var(--border2);border-radius:8px;margin:4px 0 2px;width:100%;box-sizing:border-box;}
  .part-player-controls{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;}
  .part-player-controls-left{display:flex;align-items:center;gap:6px;}
  .part-player-chain-group{display:flex;align-items:center;gap:4px;flex-wrap:wrap;}
  .part-player-btn{width:32px;height:32px;border-radius:50%;border:1.5px solid;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:13px;background:transparent;flex-shrink:0;transition:all .15s;touch-action:manipulation;}
  .part-player-btn.play{border-color:var(--teal);color:var(--teal);}
  .part-player-btn.play:hover{background:rgba(62,184,160,.15);}
  .part-player-btn.stop{border-color:var(--red);color:var(--red);}
  .part-player-btn.stop:hover{background:rgba(224,90,90,.15);}
  .part-player-btn.loop-on{border-color:var(--gold);color:var(--gold2);background:rgba(201,168,76,.12);}
  .part-player-btn.loop-off{border-color:var(--border2);color:var(--text3);}
  .part-player-dur{font-family:'Cinzel',serif;font-size:9.5px;color:var(--text3);letter-spacing:1px;font-variant-numeric:tabular-nums;margin-left:4px;}
  .part-player-chars{font-family:'Amiri Quran',serif;font-size:21px;direction:rtl;text-align:right;line-height:2.1;width:100%;min-height:38px;padding:6px 10px;background:rgba(0,0,0,.15);border-radius:6px;border:1px solid rgba(255,255,255,.05);box-sizing:border-box;word-spacing:4px;}
  .part-player-progress{height:3px;background:var(--border2);border-radius:2px;overflow:hidden;width:100%;margin-top:2px;}
  .part-player-progress-fill{height:100%;background:var(--teal);border-radius:2px;transition:width .1s linear;}
  .part-chain-btn{font-family:'Cinzel',serif;font-size:8px;letter-spacing:0.8px;padding:3px 7px;border-radius:4px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;transition:all .15s;white-space:nowrap;display:inline-flex;align-items:center;gap:3px;touch-action:manipulation;}
  .part-chain-btn:hover{border-color:var(--text2);color:var(--text1);}
  .part-chain-btn.active-none{border-color:var(--text2);background:rgba(255,255,255,.1);color:var(--text1);font-weight:600;}
  .part-chain-btn.active-prev{border-color:var(--teal);background:rgba(62,184,160,.18);color:var(--teal2);box-shadow:0 0 8px rgba(62,184,160,.25);font-weight:600;}
  .part-chain-btn.active-all{border-color:var(--gold);background:rgba(201,168,76,.18);color:var(--gold2);box-shadow:0 0 8px rgba(201,168,76,.25);font-weight:600;}
  .part-word-span{display:inline-block;padding:1px 5px;margin:1px 2px;border-radius:4px;cursor:pointer;position:relative;transition:all .15s;border:1px solid transparent;}
  .part-word-span:hover{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.15);}
  .part-word-span.word-boosted{background:rgba(255,209,102,.18);border-color:rgba(255,209,102,.6);color:var(--gold2,#ffd166);box-shadow:0 0 8px rgba(255,209,102,.3);}
  .part-word-span.word-active{background:rgba(62,184,160,.22);border-color:var(--teal);color:var(--teal2);}
  .part-word-span.word-done{color:var(--text3);}
  .word-boost-icon{font-size:10px;vertical-align:middle;margin-left:3px;display:inline-block;animation:pulse 1.5s infinite;}
  .part-player-banner{font-size:9px;font-family:'Cinzel',serif;letter-spacing:1px;padding:4px 8px;border-radius:4px;display:flex;align-items:center;justify-content:space-between;width:100%;margin-top:2px;box-sizing:border-box;}
  .part-global-chain-bar{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;background:rgba(255,255,255,.03);border-radius:6px;border:1px solid var(--border2);font-size:9px;font-family:'Cinzel',serif;letter-spacing:1px;flex-wrap:wrap;gap:6px;margin-bottom:8px;}
  .part-global-chain-title{color:var(--text3);display:inline-flex;align-items:center;gap:4px;font-weight:600;white-space:nowrap;}
  .part-global-chain-btns{display:flex;gap:4px;flex-wrap:wrap;align-items:center;}
  @media(max-width:640px){
    .part-header{gap:6px;padding:6px 8px;}
    .part-header-actions{gap:4px;}
    .part-label{font-size:9px;}
    .part-player-card{padding:6px 8px;gap:6px;}
    .part-player-controls{flex-direction:row;justify-content:space-between;gap:6px;}
    .part-player-chain-group{gap:3px;}
    .part-chain-btn{font-size:7.5px;padding:3px 5px;letter-spacing:0.5px;}
    .part-player-chars{font-size:19px;line-height:2.0;padding:5px 8px;}
    .part-global-chain-bar{flex-direction:column;align-items:stretch;gap:6px;padding:6px 8px;}
    .part-global-chain-btns{justify-content:flex-start;}
  }
  /* ── CREATE PART FROM AUDIO ────────────────────────────────────────── */
  .cpa-wrap{display:flex;flex-direction:column;gap:10px;padding:12px;background:rgba(201,168,76,.04);border:1px solid rgba(201,168,76,.2);border-radius:10px;margin-top:8px;}
  .cpa-title{font-family:'Cinzel',serif;font-size:9px;letter-spacing:2px;color:var(--gold2);}
  .cpa-controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
  .cpa-marker{display:flex;flex-direction:column;align-items:center;gap:3px;flex:1;min-width:80px;}
  .cpa-marker-label{font-size:8px;letter-spacing:1.5px;color:var(--text3);}
  .cpa-marker-time{font-family:'Cinzel',serif;font-size:13px;color:var(--text2);font-variant-numeric:tabular-nums;}
  .cpa-marker-time.set{color:var(--gold2);}
  .cpa-btn-capture{padding:6px 14px;border:1.5px solid var(--gold);background:rgba(201,168,76,.1);color:var(--gold2);border-radius:6px;cursor:pointer;font-family:'Cinzel',serif;font-size:9px;letter-spacing:1.5px;transition:all .15s;white-space:nowrap;}
  .cpa-btn-capture:hover{background:rgba(201,168,76,.2);}
  .cpa-btn-capture:active{transform:scale(.96);}
  .cpa-preview{font-family:'Amiri Quran',serif;font-size:20px;direction:rtl;text-align:right;padding:8px 12px;background:var(--surface3);border-radius:6px;border:1px solid var(--border);color:var(--text);line-height:1.9;}
  .cpa-preview-word{display:inline;transition:all .12s;}
  .cpa-preview-word.in-range{background:rgba(62,184,160,.2);outline:1px solid var(--teal);border-radius:3px;padding:0 2px;}
  .cpa-create-btn{padding:9px 18px;border:1.5px solid var(--teal);background:rgba(62,184,160,.1);color:var(--teal2);border-radius:8px;cursor:pointer;font-family:'Cinzel',serif;font-size:10px;letter-spacing:2px;transition:all .15s;align-self:flex-start;}
  .cpa-create-btn:hover{background:rgba(62,184,160,.2);}
  .cpa-create-btn:disabled{opacity:.4;cursor:default;}

  /* ── CONCORDANCE PAGE ─────────────────────────────────────────────── */
  .concord-page{flex:1;overflow-y:auto;padding:24px 28px 80px;display:flex;flex-direction:column;gap:20px;}
  .concord-search-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:14px 18px;}
  .concord-search-bar input{flex:1;min-width:200px;background:var(--surface2);border:1px solid var(--border2);border-radius:var(--radius-sm);padding:10px 14px;color:var(--text);font-family:'Amiri Quran',serif;font-size:20px;direction:rtl;text-align:right;outline:none;transition:border-color var(--transition);}
  .concord-search-bar input:focus{border-color:var(--gold);}
  .concord-search-bar input::placeholder{font-family:'Cinzel',serif;font-size:11px;direction:ltr;color:var(--text3);}
  .concord-filter-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
  .concord-filter-label{font-size:9px;letter-spacing:2px;color:var(--text3);flex-shrink:0;}
  .concord-surah-select{background:var(--surface2);border:1px solid var(--border2);border-radius:var(--radius-sm);padding:5px 10px;color:var(--text2);font-family:'Cinzel',serif;font-size:9px;letter-spacing:1px;outline:none;cursor:pointer;max-width:200px;}
  .concord-surah-select:focus{border-color:var(--gold);}
  .concord-mode-tabs{display:flex;border:1px solid var(--border2);border-radius:var(--radius-sm);overflow:hidden;}
  .concord-mode-tab{font-family:'Cinzel',serif;font-size:9px;letter-spacing:1px;padding:5px 12px;background:transparent;color:var(--text3);border:none;cursor:pointer;border-right:1px solid var(--border2);transition:all .2s;white-space:nowrap;}
  .concord-mode-tab:last-child{border-right:none;}
  .concord-mode-tab.active{background:rgba(201,168,76,.12);color:var(--gold2);}
  .concord-results-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;}
  .concord-results-count{font-size:10px;letter-spacing:1.5px;color:var(--text3);}
  .concord-results-count span{color:var(--gold2);}
  .concord-group{background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-bottom:0;}
  .concord-group-header{display:flex;align-items:center;gap:12px;padding:12px 18px;background:linear-gradient(90deg,var(--surface2),var(--surface));border-bottom:1px solid var(--border);cursor:pointer;transition:background .2s;user-select:none;}
  .concord-group-header:hover{background:var(--surface2);}
  .concord-group-num{width:28px;height:28px;border-radius:50%;background:var(--surface3);border:1px solid var(--border2);display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--gold);font-weight:600;flex-shrink:0;}
  .concord-group-name{flex:1;font-size:11px;letter-spacing:1px;color:var(--text);}
  .concord-group-ar{font-family:'Amiri',serif;font-size:15px;color:var(--gold);direction:rtl;}
  .concord-group-badge{font-size:9px;letter-spacing:1px;padding:3px 8px;border-radius:10px;background:rgba(62,184,160,.1);border:1px solid rgba(62,184,160,.3);color:var(--teal2);flex-shrink:0;}
  .concord-group-chevron{font-size:10px;color:var(--text3);transition:transform .2s;flex-shrink:0;}
  .concord-group-chevron.open{transform:rotate(90deg);}
  .concord-ayat-item{display:flex;align-items:flex-start;gap:14px;padding:14px 18px;border-bottom:1px solid rgba(42,47,64,.3);transition:background .15s;cursor:pointer;}
  .concord-ayat-item:last-child{border-bottom:none;}
  .concord-ayat-item:hover{background:rgba(255,255,255,.02);}
  .concord-ayat-num{width:30px;height:30px;border:1px solid var(--border2);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:9px;color:var(--text3);flex-shrink:0;margin-top:4px;}
  .concord-ayat-text{font-family:'Amiri Quran',serif;font-size:var(--ayat-font-size, 22px);direction:rtl;text-align:right;flex:1;line-height:2;color:var(--text);}
  .concord-highlight{background:rgba(201,168,76,.25);color:var(--gold2);border-radius:3px;padding:0 2px;}
  .concord-ayat-actions{display:flex;flex-direction:column;gap:6px;flex-shrink:0;align-items:flex-end;}
  .concord-go-btn{font-family:'Cinzel',serif;font-size:8px;letter-spacing:1px;padding:5px 10px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;border-radius:var(--radius-sm);transition:all .2s;white-space:nowrap;}
  .concord-go-btn:hover{border-color:var(--gold);color:var(--gold);}
  .concord-link-btn{font-family:'Cinzel',serif;font-size:8px;letter-spacing:1px;padding:5px 10px;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;border-radius:var(--radius-sm);transition:all .2s;}
  .concord-link-btn:hover{border-color:var(--teal);color:var(--teal);}
  .concord-link-btn.linked{border-color:var(--teal);color:var(--teal);background:rgba(62,184,160,.08);}
  .concord-links-panel{background:var(--surface2);border:1px solid var(--border);border-radius:12px;padding:18px 20px;}
  .concord-links-title{font-size:9px;letter-spacing:3px;color:var(--gold);margin-bottom:14px;display:flex;align-items:center;gap:10px;}
  .concord-links-title::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--border),transparent);}
  .concord-link-card{display:flex;align-items:flex-start;gap:12px;padding:12px 0;border-bottom:1px solid rgba(42,47,64,.3);cursor:pointer;transition:background .15s;}
  .concord-link-card:last-child{border-bottom:none;}
  .concord-link-card:hover{background:rgba(255,255,255,.02);}
  .concord-link-ref{font-size:9px;letter-spacing:1px;color:var(--gold2);flex-shrink:0;padding-top:4px;}
  .concord-link-text{font-family:'Amiri Quran',serif;font-size:19px;direction:rtl;text-align:right;flex:1;line-height:1.9;color:var(--text2);}
  .concord-link-remove{width:22px;height:22px;border-radius:50%;border:1px solid var(--border2);background:transparent;color:var(--text3);cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .2s;}
  .concord-link-remove:hover{border-color:var(--red);color:var(--red);}
  .concord-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:60px 20px;color:var(--text3);}
  .concord-empty-arabic{font-family:'Amiri Quran',serif;font-size:40px;color:var(--gold);opacity:.25;direction:rtl;}
  .concord-empty-msg{font-size:11px;letter-spacing:2px;text-align:center;line-height:1.8;}
  .concord-loading{display:flex;align-items:center;gap:12px;padding:24px;justify-content:center;color:var(--text3);font-size:10px;letter-spacing:2px;}
  .concord-tag{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:20px;border:1px solid var(--border2);background:var(--surface2);font-size:9px;letter-spacing:1px;color:var(--text2);cursor:pointer;transition:all .2s;}
  .concord-tag:hover{border-color:var(--gold);color:var(--gold);}
  .concord-tags-row{display:flex;flex-wrap:wrap;gap:6px;}
  @keyframes toastSlideIn {
    0% { transform: translateY(-20px) scale(0.95); opacity: 0; }
    100% { transform: translateY(0) scale(1); opacity: 1; }
  }

  /* ── UX Profile Enhancements & Ayat Responsive Design ── */
  .ux-profile-beginner .ayat-row {
    margin: 6px 12px 10px;
    border-radius: 14px;
    border: 1px solid rgba(245, 158, 11, 0.22);
    background: linear-gradient(180deg, rgba(245, 158, 11, 0.05) 0%, rgba(20, 24, 33, 0.85) 100%);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.25);
    transition: border-color .2s, box-shadow .2s;
  }
  .ux-profile-beginner .ayat-row:hover,
  .ux-profile-beginner .ayat-row.active {
    border-color: rgba(245, 158, 11, 0.45);
    box-shadow: 0 4px 18px rgba(245, 158, 11, 0.15);
  }
  .ux-profile-beginner .ayat-main {
    padding: 14px 16px;
    gap: 14px;
  }
  .ux-profile-beginner .ayat-arabic {
    line-height: 2.25;
    font-size: min(var(--ayat-font-size, 32px), 32px);
    color: #fef3c7;
  }
  .ux-profile-beginner .ayat-trans {
    font-size: 15.5px;
    line-height: 1.65;
    color: #fde68a;
    background: rgba(245, 158, 11, 0.07);
    padding: 10px 14px;
    border-radius: 8px;
    border-left: 3px solid #f59e0b;
  }
  .ux-profile-beginner button:not(.ctrl-btn):not(.player-tajweed-modal-trigger):not(.reciter-option) {
    min-height: 42px;
  }
  .ux-profile-beginner .ctrl-btn {
    border-color: rgba(245, 158, 11, 0.35);
    color: #fde68a;
    width: 32px !important;
    height: 32px !important;
    min-height: 32px !important;
    max-height: 32px !important;
  }
  .ux-profile-beginner .beginner-play-btn {
    background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%) !important;
    border-color: #fbbf24 !important;
    color: #ffffff !important;
    font-weight: 700 !important;
    width: 38px !important;
    height: 38px !important;
    min-height: 38px !important;
    max-height: 38px !important;
    box-shadow: 0 4px 14px rgba(245, 158, 11, 0.35) !important;
  }
  .ux-profile-beginner .player-tajweed-modal-trigger,
  .ux-profile-child .player-tajweed-modal-trigger {
    width: 32px !important;
    height: 32px !important;
    min-height: 32px !important;
    max-height: 32px !important;
    padding: 0 !important;
    border-radius: 50% !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    position: relative !important;
  }
  .ux-profile-beginner .player-info,
  .ux-profile-child .player-info {
    min-width: 80px;
    max-width: 160px;
    flex: 1 1 auto;
    overflow: hidden;
  }
  .ux-profile-beginner .player-surah,
  .ux-profile-child .player-surah {
    font-size: 11px;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.25;
  }
  .ux-profile-beginner .player-ayah,
  .ux-profile-child .player-ayah {
    font-size: 9px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.2;
    margin-top: 1px;
  }

  .ux-profile-child .ayat-row {
    margin: 8px 14px 14px;
    border-radius: 20px;
    border: 2px solid rgba(255, 183, 3, 0.45);
    background: linear-gradient(180deg, rgba(255, 248, 220, 0.18) 0%, rgba(255, 230, 130, 0.10) 35%, rgba(28, 34, 48, 0.90) 100%);
    box-shadow: 0 6px 22px rgba(0, 0, 0, 0.25), 0 0 16px rgba(255, 183, 3, 0.15);
  }
  .ux-profile-child .ayat-row:hover,
  .ux-profile-child .ayat-row.active,
  .ux-profile-child .ayat-row.playing {
    border-color: #ffb703;
    background: linear-gradient(180deg, rgba(255, 250, 230, 0.28) 0%, rgba(255, 235, 150, 0.18) 40%, rgba(30, 38, 54, 0.94) 100%);
    box-shadow: 0 8px 30px rgba(255, 183, 3, 0.38), 0 0 24px rgba(255, 220, 80, 0.28);
  }
  .ux-profile-child .ayat-main {
    padding: 16px 20px;
    gap: 16px;
    align-items: center;
  }
  .ux-profile-child .ayat-arabic {
    font-size: min(var(--ayat-font-size, 36px), 40px) !important;
    line-height: 2.5 !important;
    color: #fffbee !important;
    text-shadow: 0 2px 14px rgba(255, 183, 3, 0.40);
    padding: 6px 0;
  }
  .ux-profile-child .ayat-trans {
    font-size: 17px;
    line-height: 1.7;
    color: #ffe082;
    background: rgba(255, 183, 3, 0.14);
    padding: 12px 18px;
    border-radius: 12px;
    border: 1.5px solid rgba(255, 183, 3, 0.40);
  }
  .ux-profile-child .child-play-btn {
    background: linear-gradient(135deg, #ffb703 0%, #fb8500 100%) !important;
    border-color: #ffd166 !important;
    color: #0c0e14 !important;
    font-weight: 800 !important;
    width: 38px !important;
    height: 38px !important;
    min-height: 38px !important;
    max-height: 38px !important;
    box-shadow: 0 4px 14px rgba(255, 183, 3, 0.35) !important;
  }
  .ux-profile-child .ctrl-btn {
    border-color: rgba(255, 183, 3, 0.45);
    color: #ffd166;
    width: 32px !important;
    height: 32px !important;
    min-height: 32px !important;
    max-height: 32px !important;
  }
  /* Clutter removal in child mode: maximize room for the Quranic text */
  .ux-profile-child .ayat-mastery-col {
    display: none !important;
  }
  .ux-profile-child .edge-pills-bar {
    display: none !important;
  }
  .ux-profile-child .ayat-page-badge {
    display: none !important;
  }
  .ux-profile-child .ayat-number-badge {
    width: 32px;
    height: 32px;
    font-size: 13px;
    font-weight: 800;
    border-radius: 50%;
    border: 2px solid #ffb703;
    background: rgba(255, 183, 3, 0.22);
    color: #fff8db;
    box-shadow: 0 2px 8px rgba(255, 183, 3, 0.35);
  }

  .ux-profile-expert .ayat-row {
    margin: 0;
    border-radius: 0;
    border-bottom: 1px solid rgba(200, 120, 255, 0.20);
    background: rgba(18, 16, 28, 0.4);
  }
  .ux-profile-expert .ayat-row:hover,
  .ux-profile-expert .ayat-row.active {
    background: rgba(200, 120, 255, 0.06);
    border-bottom-color: rgba(200, 120, 255, 0.45);
  }
  .ux-profile-expert .ayat-main {
    padding: 7px 14px;
    gap: 10px;
  }
  .ux-profile-expert .ayat-arabic {
    font-size: min(var(--ayat-font-size, 22px), 21.5px) !important;
    line-height: 1.8 !important;
    letter-spacing: 0;
    color: #f3e8ff;
  }
  .ux-profile-expert .ayat-trans {
    font-size: 13px;
    line-height: 1.45;
    color: #d8b4fe;
    border-left: 2px solid #a855f7;
    padding-left: 8px;
  }
  .ux-profile-expert .ayat-number-badge {
    width: 25px;
    height: 25px;
    font-size: 9px;
    border-color: rgba(200, 120, 255, 0.4);
    color: #c878ff;
  }
  .ux-profile-expert .ctrl-btn {
    border-color: rgba(200, 120, 255, 0.3);
    color: #d99aff;
  }

  .ux-profile-standard .ayat-row {
    margin: 4px 10px 8px;
    border-radius: 12px;
    border: 1px solid rgba(201, 168, 76, 0.15);
    background: rgba(201, 168, 76, 0.015);
  }
  .ux-profile-standard .ayat-row:hover,
  .ux-profile-standard .ayat-row.active {
    border-color: rgba(201, 168, 76, 0.35);
  }
  .ux-profile-standard .ayat-trans {
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--text);
  }

  /* Responsive breakpoints for Ayat typography & padding */
  @media (max-width: 900px) {
    .ux-profile-beginner .ayat-arabic {
      font-size: min(var(--ayat-font-size, 28px), 28px);
      line-height: 2.15;
    }
    .ux-profile-child .ayat-arabic {
      font-size: 34px !important;
      line-height: 2.45 !important;
    }
    .ux-profile-expert .ayat-arabic {
      font-size: 19.5px !important;
      line-height: 1.8 !important;
    }
  }

  @media (max-width: 768px) {
    .ayat-main {
      padding: 10px 12px;
      gap: 10px;
    }
    .ayat-arabic {
      font-size: 20px;
      line-height: 1.95;
    }
    .ux-profile-beginner .ayat-row {
      margin: 3px 6px 6px;
    }
    .ux-profile-child .ayat-row {
      margin: 6px 8px 10px;
    }
    .ux-profile-beginner .ayat-main {
      padding: 9px 10px;
      gap: 8px;
    }
    .ux-profile-child .ayat-main {
      padding: 12px 14px;
      gap: 10px;
    }
    .ux-profile-beginner .ayat-arabic {
      font-size: 23px !important;
      line-height: 2.05 !important;
    }
    .ux-profile-child .ayat-arabic {
      font-size: 30px !important;
      line-height: 2.35 !important;
    }
    .ux-profile-expert .ayat-arabic {
      font-size: 18.5px !important;
      line-height: 1.78 !important;
    }
    .ux-profile-expert .ayat-main {
      padding: 6px 8px;
      gap: 7px;
    }
  }

  @media (max-width: 480px) {
    .ayat-main {
      padding: 8px 8px;
      gap: 7px;
    }
    .ayat-arabic {
      font-size: 18.5px;
      line-height: 1.9;
    }
    .ux-profile-beginner .ayat-row {
      margin: 2px 4px 5px;
    }
    .ux-profile-child .ayat-row {
      margin: 4px 6px 8px;
    }
    .ux-profile-beginner .ayat-main {
      padding: 7px 7px;
      gap: 6px;
    }
    .ux-profile-child .ayat-main {
      padding: 10px 10px;
      gap: 8px;
    }
    .ux-profile-beginner .ayat-arabic {
      font-size: 21px !important;
      line-height: 2.0 !important;
    }
    .ux-profile-child .ayat-arabic {
      font-size: 28px !important;
      line-height: 2.3 !important;
    }
    .ux-profile-expert .ayat-arabic {
      font-size: 17px !important;
      line-height: 1.72 !important;
    }
    .ux-profile-expert .ayat-main {
      padding: 5px 6px;
      gap: 6px;
    }
    .ayat-number-badge {
      width: 25px;
      height: 25px;
      font-size: 8.5px;
    }
  }

  @media(max-width:700px){.concord-page{padding:16px 14px 80px;}.concord-ayat-text{font-size:var(--ayat-font-size, 18px);}.concord-search-bar input{font-size:16px;}}

  /* ══════════════════════════════════════════════════════════════════
     GLOBAL COMPACT MODE — ALL USER PROFILES & ALL PAGES (MOBILE-FIRST)
  ══════════════════════════════════════════════════════════════════ */
  .app.compact-mode {
    --header-h: calc(40px + env(safe-area-inset-top, 0px));
    --player-h: 50px;
    --sidebar-w: 236px;
  }
  .app.compact-mode .header {
    padding: max(env(safe-area-inset-top, 0px), 0px) 8px 0 8px;
    gap: 5px;
  }
  .app.compact-mode .header-menu-btn,
  .app.compact-mode .voice-btn,
  .app.compact-mode .header-tool-btn,
  .app.compact-mode .header-compact-btn,
  .app.compact-mode .header-ux-badge {
    height: 30px !important;
    min-height: 30px !important;
  }
  .app.compact-mode .header-nav {
    padding: 2px;
    gap: 2px;
  }
  .app.compact-mode .header-nav-btn {
    padding: 3px 6px;
    font-size: 8px;
    gap: 3px;
  }
  .app.compact-mode .sidebar-search {
    padding: 7px 8px;
  }
  .app.compact-mode .sidebar-search input {
    padding: 5px 9px;
    font-size: 10px;
  }
  .app.compact-mode .surah-item {
    padding: 6px 10px;
    gap: 8px;
  }
  .app.compact-mode .surah-num {
    width: 24px;
    height: 24px;
    font-size: 9px;
  }
  .app.compact-mode .surah-name-en {
    font-size: 10px;
  }
  .app.compact-mode .surah-meta {
    font-size: 8px;
    margin-top: 1px;
  }
  .app.compact-mode .surah-name-ar {
    font-size: 14px;
  }

  /* Compact SurahHeader */
  .app.compact-mode .m-surah-card-compact {
    padding: 2px 6px;
    gap: 1px;
  }
  .app.compact-mode .m-surah-compact-row {
    min-height: 26px;
  }
  .app.compact-mode .m-compact-bismillah-bar {
    padding: 1px 6px;
    font-size: 13px;
  }
  .app.compact-mode .m-surah-actions-bar {
    padding: 2px 6px 3px;
    gap: 4px;
  }
  .app.compact-mode .m-action-btn {
    padding: 3px 7px;
    font-size: 8px;
    min-height: 28px;
  }

  /* Compact Ayat Rows — All 4 UX Profiles */
  .app.compact-mode .ayat-main {
    padding: 6px 10px;
    gap: 8px;
  }
  .app.compact-mode .ayat-number-badge {
    width: 24px;
    height: 24px;
    font-size: 9px;
  }
  .app.compact-mode.ux-profile-standard .ayat-row {
    margin: 2px 6px 3px;
    border-radius: 8px;
  }
  .app.compact-mode.ux-profile-standard .ayat-arabic {
    font-size: min(var(--ayat-font-size, 22px), 22px);
    line-height: 1.7;
  }
  .app.compact-mode.ux-profile-standard .ayat-trans {
    font-size: 12.5px;
    line-height: 1.38;
  }

  .app.compact-mode.ux-profile-beginner .ayat-row {
    margin: 2px 6px 4px;
    border-radius: 10px;
  }
  .app.compact-mode.ux-profile-beginner .ayat-main {
    padding: 7px 10px;
    gap: 8px;
  }
  .app.compact-mode.ux-profile-beginner .ayat-arabic {
    font-size: min(var(--ayat-font-size, 24px), 24px) !important;
    line-height: 1.8 !important;
  }
  .app.compact-mode.ux-profile-beginner .ayat-trans {
    font-size: 13px;
    line-height: 1.4;
    padding: 6px 10px;
  }
  .app.compact-mode.ux-profile-beginner button:not(.ctrl-btn):not(.player-tajweed-modal-trigger):not(.reciter-option) {
    min-height: 36px;
  }

  .app.compact-mode.ux-profile-child .ayat-row {
    margin: 3px 6px 5px;
    border-radius: 12px;
    border-width: 1.5px;
  }
  .app.compact-mode.ux-profile-child .ayat-main {
    padding: 8px 10px;
    gap: 8px;
  }
  .app.compact-mode.ux-profile-child .ayat-arabic {
    font-size: min(var(--ayat-font-size, 26px), 27px) !important;
    line-height: 1.92 !important;
    padding: 2px 0;
  }
  .app.compact-mode.ux-profile-child .ayat-trans {
    font-size: 13.5px;
    line-height: 1.42;
    padding: 6px 10px;
    border-radius: 8px;
  }
  .app.compact-mode.ux-profile-child .ayat-number-badge {
    width: 26px;
    height: 26px;
    font-size: 11px;
  }

  .app.compact-mode.ux-profile-expert .ayat-main {
    padding: 4px 8px;
    gap: 6px;
  }
  .app.compact-mode.ux-profile-expert .ayat-arabic {
    font-size: min(var(--ayat-font-size, 18.5px), 19px) !important;
    line-height: 1.58 !important;
  }
  .app.compact-mode.ux-profile-expert .ayat-trans {
    font-size: 11.5px;
    line-height: 1.32;
  }

  /* Compact Audio Player Bar */
  .app.compact-mode .player-row {
    padding: 4px 10px;
    gap: 8px;
    min-height: 50px;
  }
  .app.compact-mode .ctrl-btn {
    width: 28px !important;
    height: 28px !important;
    min-height: 28px !important;
    max-height: 28px !important;
    font-size: 11px;
  }
  .app.compact-mode .child-play-btn,
  .app.compact-mode .beginner-play-btn {
    width: 34px !important;
    height: 34px !important;
    min-height: 34px !important;
    max-height: 34px !important;
  }

  /* Compact Secondary Pages */
  .app.compact-mode .pronon-page {
    padding: 10px 12px 62px;
    gap: 12px;
  }
  .app.compact-mode .pronon-section-title {
    margin-bottom: 6px;
  }
  .app.compact-mode .pronon-grid {
    grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
    gap: 6px;
  }
  .app.compact-mode .pronon-letter {
    font-size: 28px;
  }
  .app.compact-mode .pronon-detail-letter {
    font-size: 52px;
  }
  .app.compact-mode .dash-page,
  .app.compact-mode .rev-page,
  .app.compact-mode .collections-page,
  .app.compact-mode .concord-page,
  .app.compact-mode .offline-page,
  .app.compact-mode .recordings-page {
    padding: 10px 12px 62px !important;
    gap: 12px !important;
  }
  .app.compact-mode .dash-kpi {
    padding: 10px 12px;
    gap: 3px;
  }
  .app.compact-mode .dash-kpi-val {
    font-size: 21px;
  }
  .app.compact-mode .dash-card,
  .app.compact-mode .rev-surah-header,
  .app.compact-mode .coll-card-header {
    padding: 10px 12px;
  }
  .app.compact-mode .rev-ayat-card-header,
  .app.compact-mode .rev-ayat-body {
    padding: 8px 10px;
    gap: 8px;
  }
  .app.compact-mode .glossary-term-card {
    padding: 8px 10px !important;
  }

  @media (max-width: 640px) {
    .app.compact-mode .header {
      padding: max(env(safe-area-inset-top, 0px), 0px) 6px 0 6px;
      gap: 4px;
    }
    .app.compact-mode .header-ux-badge {
      padding: 0 6px !important;
      font-size: 8.5px !important;
    }
    .app.compact-mode .header-compact-btn {
      padding: 0 7px;
      min-width: 30px;
    }
    .app.compact-mode.ux-profile-child .ayat-arabic {
      font-size: 24px !important;
      line-height: 1.85 !important;
    }
    .app.compact-mode.ux-profile-beginner .ayat-arabic {
      font-size: 20px !important;
      line-height: 1.75 !important;
    }
    .app.compact-mode.ux-profile-expert .ayat-arabic {
      font-size: 16.5px !important;
      line-height: 1.55 !important;
    }
  }

  /* ── DIRECT INLINE UI EDITING MODE (+ / − SUR L'INTERFACE) ───────── */
  .header-ui-edit-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 34px;
    padding: 0 9px;
    border-radius: 9px;
    border: 1px solid rgba(201, 168, 76, 0.25);
    background: rgba(255, 255, 255, 0.035);
    color: var(--text2);
    cursor: pointer;
    font-family: 'Cinzel', serif;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.6px;
    white-space: nowrap;
    flex-shrink: 0;
    transition: transform .16s ease, background .16s ease, border-color .16s ease, color .16s ease;
    -webkit-tap-highlight-color: transparent;
  }
  .header-ui-edit-btn:hover {
    border-color: rgba(201, 168, 76, 0.55);
    color: var(--gold2);
    background: rgba(201, 168, 76, 0.12);
  }
  .header-ui-edit-btn.active {
    border-color: var(--teal);
    background: rgba(62, 184, 160, 0.2);
    color: var(--teal2);
    box-shadow: 0 0 12px rgba(62, 184, 160, 0.28);
  }

  .ui-edit-slot {
    position: relative;
    outline: 1px dashed rgba(201, 168, 76, 0.5);
    outline-offset: 2px;
    border-radius: 8px;
  }
  .ui-edit-slot.is-inline {
    display: inline-flex;
    align-items: center;
    max-width: 100%;
  }
  .ui-edit-slot.is-block {
    display: block;
    width: 100%;
    max-width: 100%;
    box-sizing: border-box;
  }

  .ui-edit-header-visibility-toggle {
    position: absolute;
    top: 4px;
    right: 6px;
    z-index: 260;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-width: 68px;
    min-height: 28px;
    padding: 3px 7px;
    border: 1px solid rgba(148, 163, 184, 0.55);
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.96);
    color: #cbd5e1;
    font: 800 9px/1 system-ui, sans-serif;
    letter-spacing: 0.25px;
    white-space: nowrap;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    pointer-events: auto;
  }
  .ui-edit-header-visibility-toggle.is-on {
    border-color: rgba(45, 212, 191, 0.8);
    color: #99f6e4;
  }
  .ui-edit-header-visibility-toggle.is-off {
    border-color: rgba(248, 113, 113, 0.75);
    color: #fecaca;
  }
  .ui-edit-header-toggle-track {
    position: relative;
    display: inline-block;
    flex: 0 0 23px;
    width: 23px;
    height: 13px;
    border-radius: 999px;
    background: #64748b;
    transition: background .15s ease;
  }
  .ui-edit-header-visibility-toggle.is-on .ui-edit-header-toggle-track {
    background: #0f9f8f;
  }
  .ui-edit-header-toggle-thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    transition: transform .15s ease;
  }
  .ui-edit-header-visibility-toggle.is-on .ui-edit-header-toggle-thumb {
    transform: translateX(10px);
  }
  .ui-edit-header-visibility-toggle:focus-visible {
    outline: 2px solid #5eead4;
    outline-offset: 3px;
  }

  .ui-edit-remove-btn {
    position: absolute;
    top: -7px;
    right: -7px;
    z-index: 25;
    width: 20px;
    height: 20px;
    min-width: 20px;
    min-height: 20px;
    border-radius: 50%;
    border: 1.5px solid #0c0e14;
    background: #dc2626;
    color: #ffffff;
    font-size: 14px;
    font-weight: 800;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.55);
    transition: transform .15s ease, background .15s ease;
    padding: 0;
    pointer-events: auto;
  }
  .ui-edit-slot.is-block > .ui-edit-remove-btn {
    top: 4px;
    right: 6px;
  }
  .ui-edit-remove-btn::after {
    content: "";
    position: absolute;
    inset: -5px;
  }
  .ui-edit-remove-btn:hover {
    background: #ef4444;
    transform: scale(1.12);
  }
  .ui-edit-remove-btn:active {
    transform: scale(0.92);
  }

  .ui-edit-add-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-height: 34px;
    padding: 4px 10px;
    border-radius: 8px;
    border: 1.5px dashed rgba(62, 184, 160, 0.65);
    background: rgba(62, 184, 160, 0.1);
    color: var(--teal2);
    font-family: 'Cinzel', serif;
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.4px;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    pointer-events: auto;
    transition: transform .15s ease, background .15s ease, border-color .15s ease;
  }
  .ui-edit-add-ghost.is-block {
    display: flex;
    width: calc(100% - 16px);
    margin: 4px 8px;
    min-height: 38px;
  }
  .ui-edit-add-ghost:hover {
    background: rgba(62, 184, 160, 0.22);
    border-color: var(--teal2);
    transform: translateY(-1px);
  }
  .ui-edit-add-ghost:active {
    transform: scale(0.97);
  }
  .ui-edit-add-plus {
    font-size: 14px;
    font-weight: 800;
    line-height: 1;
  }

  .ui-edit-toolbar {
    position: fixed;
    max-height: min(46dvh, 360px);
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--teal) rgba(255,255,255,.06);
    -webkit-overflow-scrolling: touch;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 76px);
    transform: translateX(-50%);
    z-index: 2650;
    width: min(calc(100vw - 20px), 760px);
    background: rgba(16, 19, 29, 0.94);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1.5px solid rgba(62, 184, 160, 0.55);
    border-radius: 14px;
    padding: 8px 12px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .ui-edit-toolbar-info {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .ui-edit-toolbar-title {
    font-family: 'Cinzel', serif;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.8px;
    color: var(--teal2);
    white-space: nowrap;
  }
  .ui-edit-toolbar-count {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--gold2);
    white-space: nowrap;
  }
  .ui-edit-toolbar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: nowrap;
    flex: 1 1 100%;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 2px 1px 5px;
    scrollbar-width: thin;
    scrollbar-color: var(--teal) rgba(255,255,255,.06);
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
  }
  /* Validation actions stay pinned to the left while the other tools scroll. */
  .ui-edit-toolbar-commit-actions {
    position: sticky;
    left: 0;
    z-index: 4;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex: 0 0 auto;
    padding: 0 8px 0 1px;
    background: rgba(16, 19, 29, .98);
    box-shadow: 5px 0 9px rgba(0, 0, 0, .28);
  }
  .ui-edit-toolbar-secondary-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
    white-space: nowrap;
  }
  .ui-edit-toolbar-actions .ui-edit-tb-btn,
  .ui-edit-toolbar-actions .ui-edit-tb-done,
  .ui-edit-toolbar-actions .ui-edit-tb-cancel {
    flex: 0 0 auto;
  }
  .ui-edit-tb-control-ids {
    border-color: rgba(62, 184, 160, 0.65);
    background: rgba(62, 184, 160, 0.12);
    color: var(--teal2);
    font-weight: 800;
  }
  .ui-edit-tb-btn {
    min-height: 36px;
    padding: 5px 10px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.05);
    color: var(--text);
    font-size: 10.5px;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: background .15s ease, border-color .15s ease;
  }
  .ui-edit-tb-btn:hover {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(201, 168, 76, 0.45);
  }
  .ui-edit-tb-btn.is-teal {
    border-color: rgba(62, 184, 160, 0.45);
    background: rgba(62, 184, 160, 0.14);
    color: var(--teal2);
  }
  .ui-edit-tb-cancel {
    min-height: 36px;
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid rgba(251, 113, 133, .7);
    background: rgba(190, 24, 93, .18);
    color: #fecdd3;
    font-family: 'Cinzel', serif;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.4px;
    white-space: nowrap;
    flex: 0 0 auto;
    cursor: pointer;
    transition: transform .15s ease, filter .15s ease, background .15s ease;
  }
  .ui-edit-tb-cancel:hover {
    background: rgba(190, 24, 93, .3);
    filter: brightness(1.08);
  }
  .ui-edit-tb-cancel:active {
    transform: scale(0.96);
  }
  .ui-edit-tb-done {
    min-height: 36px;
    padding: 6px 14px;
    border-radius: 8px;
    border: 1px solid var(--gold2);
    background: var(--gold);
    color: #0c0e14;
    font-family: 'Cinzel', serif;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 0.6px;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: transform .15s ease, filter .15s ease;
  }
  .ui-edit-tb-done:hover {
    filter: brightness(1.08);
  }
  .ui-edit-tb-done:active {
    transform: scale(0.96);
  }

  /* ── UI EDIT MODE OVERFLOW-SAFE WRAPPING & CONTAINMENT ─────────────── */
  .app.is-ui-edit-mode .header {
    height: auto;
    min-height: var(--header-h);
    flex-wrap: wrap;
    align-items: center;
    row-gap: 14px;
    padding-top: max(env(safe-area-inset-top, 0px), 10px);
    padding-bottom: 10px;
    padding-right: 14px;
    overflow: visible;
  }
  .app.is-ui-edit-mode .header-left {
    flex-wrap: wrap;
    gap: 8px;
  }
  .app.is-ui-edit-mode .header-logo {
    display: flex !important;
  }
  .app.is-ui-edit-mode .header-nav {
    flex: 1 1 220px;
    max-width: 100%;
    min-width: 0;
    flex-wrap: wrap;
    overflow: visible;
    gap: 6px;
  }
  .app.is-ui-edit-mode .header-actions {
    flex: 1 1 auto;
    flex-wrap: wrap;
    row-gap: 12px;
    column-gap: 8px;
    max-width: 100%;
    overflow: visible;
    padding-top: 4px;
    padding-right: 8px;
  }
  .app.is-ui-edit-mode .m-surah-compact-row {
    flex-wrap: wrap;
    row-gap: 8px;
    column-gap: 12px;
    padding: 6px 10px;
    overflow: visible;
  }
  .app.is-ui-edit-mode .m-surah-compact-actions {
    gap: 10px;
  }
  .app.is-ui-edit-mode .m-surah-actions-bar {
    flex-wrap: wrap;
    row-gap: 14px;
    column-gap: 10px;
    padding: 12px 32px 10px 8px;
    margin-top: 8px;
    overflow-x: visible;
  }
  .app.is-ui-edit-mode .ayat-left-col {
    gap: 14px !important;
  }
  .app.is-ui-edit-mode .edge-pills-bar.start {
    position: static;
    transform: none;
    left: auto;
    top: auto;
    margin: 4px auto 12px;
  }
  .app.is-ui-edit-mode .ayat-main {
    margin-top: 4px;
  }
  .app.is-ui-edit-mode .main-player {
    z-index: 180;
  }
  .app.is-ui-edit-mode .player-row {
    flex-wrap: wrap;
    row-gap: 8px;
    padding: 8px 14px;
  }
  .app.is-ui-edit-mode .player-controls {
    flex-wrap: wrap;
    row-gap: 8px;
    gap: 8px;
    max-width: 100%;
    padding-right: 8px;
  }
  .app.is-ui-edit-mode .sidebar .surah-item {
    padding-left: 16px;
    padding-right: 20px;
    gap: 16px;
  }
  .app.is-ui-edit-mode .sidebar .surah-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .app.is-ui-edit-mode .sidebar .ui-edit-slot.is-inline > .ui-edit-remove-btn {
    top: -5px;
    right: -5px;
  }
  .ui-edit-slot.ui-edit-header-container {
    outline-color: rgba(62, 184, 160, 0.55);
  }
  .ui-edit-slot.ui-edit-header-container > .ui-edit-header-visibility-toggle {
    top: 4px;
    right: 4px;
  }
  .ui-edit-slot.ui-edit-header-container.is-content-hidden {
    min-height: 36px;
    outline: 2px dashed rgba(248, 113, 113, 0.82);
    outline-offset: 3px;
    background: rgba(248, 113, 113, 0.045);
  }
  .ui-edit-slot.ui-edit-header-container.is-content-hidden > :not(.ui-edit-header-visibility-toggle) {
    opacity: .46 !important;
    filter: grayscale(.32);
    pointer-events: none !important;
    user-select: none !important;
  }
  .ui-edit-slot.ui-edit-header-container > :not(.ui-edit-remove-btn):not(.ui-edit-header-visibility-toggle) {
    padding-right: 82px !important;
  }
  .ui-edit-submenu-tabs-slot {
    flex: 1 1 200px;
    min-width: 0;
    max-width: 100%;
  }
  .ui-edit-fs-title-slot {
    flex: 1 1 auto;
    min-width: 0;
  }
  .ui-edit-fs-stepper-slot {
    flex: 1 1 auto;
    min-width: 0;
  }
  .ui-edit-dash-actions-slot {
    margin-left: auto;
    max-width: 100%;
  }
  .app.is-ui-edit-mode .submenu-header-wrapper {
    flex-wrap: wrap;
    row-gap: 8px;
    padding-bottom: 8px;
  }
  .app.is-ui-edit-mode .submenu-meta-actions {
    flex-wrap: wrap;
    gap: 8px;
    max-width: 100%;
  }
  .app.is-ui-edit-mode .page-navigator-bar,
  .app.is-ui-edit-mode .part-navigator-bar {
    flex-wrap: wrap;
    row-gap: 8px;
    overflow: visible;
  }
  .app.is-ui-edit-mode .hizb-cross-nav-strip,
  .app.is-ui-edit-mode .study-recency-legend-bar {
    flex-wrap: wrap;
    row-gap: 6px;
    overflow-x: visible;
  }
  .app.is-ui-edit-mode .fs-header,
  .app.is-ui-edit-mode #ayat-fullscreen-modal .fs-header {
    flex-wrap: wrap !important;
    row-gap: 12px;
    padding: max(env(safe-area-inset-top, 0px), 18px) 38px 10px 10px !important;
    overflow: visible !important;
  }
  .app.is-ui-edit-mode .fs-header-row-1,
  .app.is-ui-edit-mode .fs-header-row-2 {
    flex-wrap: wrap !important;
    row-gap: 12px;
    column-gap: 10px;
    overflow: visible !important;
  }
  .app.is-ui-edit-mode .rev-header-block,
  .app.is-ui-edit-mode .rev-stats-row,
  .app.is-ui-edit-mode .rev-filter-row {
    flex-wrap: wrap;
    gap: 8px;
    overflow: visible;
  }
  .app.is-ui-edit-mode .pronon-nav-tabs,
  .app.is-ui-edit-mode .concord-mode-tabs,
  .app.is-ui-edit-mode .qbook-topbar {
    flex-wrap: wrap;
    gap: 6px;
    overflow-x: visible;
  }

  @media (max-width: 640px) {
    .app.is-ui-edit-mode .m-surah-actions-bar #surah-header-ux-badge {
      display: inline-flex;
    }
    .ui-edit-toolbar {
      bottom: calc(env(safe-area-inset-bottom, 0px) + 64px);
      padding: 6px 8px;
      gap: 6px;
      width: calc(100vw - 12px);
    }
    .ui-edit-toolbar-actions {
      width: 100%;
      flex-wrap: nowrap;
      justify-content: flex-start;
      gap: 6px;
      overflow-x: auto;
      overflow-y: hidden;
    }
    .ui-edit-tb-btn,
    .ui-edit-tb-done,
    .ui-edit-tb-cancel {
      min-height: 32px;
      padding: 4px 8px;
      font-size: 9.5px;
    }
    .ui-edit-toolbar-commit-actions {
      left: 0;
      gap: 4px;
      padding-right: 6px;
    }
    .ui-edit-add-ghost {
      min-height: 30px;
      padding: 3px 8px;
      font-size: 9px;
    }
    .app.is-ui-edit-mode .reciter-trigger {
      position: static;
      right: auto;
      bottom: auto;
      min-height: 30px;
      height: 30px;
      padding: 0 8px;
      box-shadow: none;
    }
    .app.is-ui-edit-mode .header-ui-edit-btn,
    .app.is-ui-edit-mode .header-compact-btn,
    .app.is-ui-edit-mode .header-tool-btn,
    .app.is-ui-edit-mode .voice-btn {
      width: auto;
      min-width: 30px;
      padding: 0 8px;
    }
  }

  /* ── REVISION WORKSPACE · UI/UX REFRESH ─────────────────────────── */
  .rev-page {
    flex: 1 1 0;
    width: 100%;
    min-width: 0;
    min-height: 0;
    height: 100%;
    max-height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-gutter: stable;
    padding: clamp(14px, 2.2vw, 30px) clamp(12px, 2.4vw, 32px) 96px;
    gap: clamp(14px, 1.8vw, 22px);
  }
  .rev-header-block {
    align-items: center;
    padding: clamp(16px, 2.3vw, 26px);
    border: 1px solid rgba(201,168,76,.18);
    border-radius: 18px;
    background:
      radial-gradient(ellipse at 12% 0%, rgba(201,168,76,.12), transparent 48%),
      linear-gradient(135deg, rgba(26,30,42,.98), rgba(19,22,31,.96));
    box-shadow: 0 12px 30px rgba(0,0,0,.16), inset 0 1px 0 rgba(255,255,255,.025);
  }
  .rev-heading-copy { min-width: 220px; flex: 1 1 260px; }
  .rev-eyebrow {
    color: var(--teal2);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 2.2px;
    margin-bottom: 8px;
  }
  .rev-title-row { display:flex; align-items:center; gap:12px; }
  .rev-title-icon {
    width: 42px; height: 42px; flex:0 0 42px;
    display:inline-flex; align-items:center; justify-content:center;
    border-radius: 12px;
    color:var(--gold2);
    background:rgba(201,168,76,.12);
    border:1px solid rgba(201,168,76,.28);
    font-size:20px;
  }
  .rev-title { font-size:clamp(20px,2.4vw,28px); letter-spacing:1.6px; line-height:1.12; }
  .rev-subtitle { font-size:10px; letter-spacing:.8px; line-height:1.5; margin-top:5px; color:var(--text2); }
  .rev-description { color:var(--text3); font-family:Arial,sans-serif; font-size:12px; line-height:1.55; margin:12px 0 0 54px; max-width:540px; }
  .rev-stats-row {
    display:grid;
    grid-template-columns:repeat(4,minmax(86px,1fr));
    gap:8px;
    flex:0 1 540px;
    min-width:0;
  }
  .rev-stat-pill {
    appearance:none;
    position:relative;
    display:grid;
    grid-template-columns:auto 1fr;
    grid-template-rows:auto auto;
    align-items:center;
    justify-items:start;
    column-gap:7px;
    row-gap:1px;
    min-width:0;
    min-height:74px;
    padding:10px 11px;
    border:1px solid var(--border);
    border-radius:11px;
    background:rgba(12,14,20,.36);
    color:var(--text);
    text-align:left;
    cursor:pointer;
    transition:transform .16s ease,border-color .16s ease,background .16s ease,box-shadow .16s ease;
  }
  .rev-stat-pill:hover { transform:translateY(-2px); border-color:var(--border2); background:var(--surface3); }
  .rev-stat-pill:focus-visible { outline:2px solid var(--teal2); outline-offset:3px; }
  .rev-stat-pill.active { border-color:var(--teal); background:rgba(62,184,160,.11); box-shadow:0 0 0 1px rgba(62,184,160,.12); }
  .rev-stat-icon { grid-row:1 / span 2; font-size:17px; opacity:.9; }
  .rev-stat-num { font-size:clamp(18px,2vw,23px); font-weight:800; line-height:1.05; font-variant-numeric:tabular-nums; }
  .rev-stat-label { font-size:7.5px; letter-spacing:1px; color:var(--text3); line-height:1.3; white-space:normal; }
  .rev-filter-row {
    position:sticky;
    top:0;
    z-index:25;
    display:flex;
    flex-wrap:nowrap;
    align-items:center;
    gap:6px;
    max-width:100%;
    overflow-x:auto;
    overflow-y:hidden;
    padding:8px;
    border:1px solid rgba(54,60,82,.82);
    border-radius:12px;
    background:rgba(19,22,31,.94);
    backdrop-filter:blur(16px);
    -webkit-backdrop-filter:blur(16px);
    scrollbar-width:none;
    -webkit-overflow-scrolling:touch;
  }
  .rev-filter-row::-webkit-scrollbar { display:none; }
  .rev-filter-btn {
    display:inline-flex;
    align-items:center;
    justify-content:center;
    gap:7px;
    flex:0 0 auto;
    min-height:38px;
    padding:8px 13px;
    border-radius:9px;
    border-color:transparent;
    background:rgba(255,255,255,.035);
    color:var(--text2);
    font-size:9px;
    letter-spacing:.55px;
    white-space:nowrap;
  }
  .rev-filter-btn:hover { background:rgba(255,255,255,.08); }
  .rev-filter-btn.active { border-color:rgba(62,184,160,.55); background:rgba(62,184,160,.14); color:var(--teal2); box-shadow:inset 0 0 0 1px rgba(62,184,160,.08); }
  .rev-filter-btn:focus-visible { outline:2px solid var(--teal2); outline-offset:2px; }
  .rev-filter-icon { font-size:13px; line-height:1; }
  .rev-list-toolbar {
    display:flex;
    align-items:center;
    justify-content:space-between;
    flex-wrap:wrap;
    gap:10px;
    padding:10px 12px;
    border:1px solid var(--border);
    border-radius:12px;
    background:rgba(26,30,42,.78);
  }
  .rev-search-control {
    display:flex;
    align-items:center;
    gap:8px;
    flex:1 1 220px;
    min-width:180px;
    max-width:380px;
    min-height:38px;
    padding:0 10px;
    border:1px solid var(--border2);
    border-radius:9px;
    background:var(--surface);
    color:var(--text3);
  }
  .rev-search-control:focus-within { border-color:var(--teal); box-shadow:0 0 0 3px rgba(62,184,160,.1); }
  .rev-search-control > span { font-size:19px; line-height:1; }
  .rev-search-control input {
    width:100%; min-width:0; height:36px;
    border:0; outline:0; background:transparent;
    color:var(--text); font:12px Arial,sans-serif;
  }
  .rev-search-control input::placeholder { color:var(--text3); }
  .rev-search-control button {
    border:0; background:transparent; color:var(--text2);
    font-size:19px; cursor:pointer; padding:2px 4px;
  }
  .rev-list-actions { display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:10px; }
  .rev-list-counts { display:flex; align-items:baseline; gap:5px; color:var(--text3); font:10px Arial,sans-serif; }
  .rev-list-counts strong { color:var(--text); font:700 13px 'Cinzel',serif; font-variant-numeric:tabular-nums; }
  .rev-list-counts i { width:3px; height:3px; border-radius:50%; background:var(--border2); margin:0 4px; }
  .rev-expand-all-btn {
    min-height:36px; padding:7px 11px;
    border:1px solid rgba(62,184,160,.35); border-radius:8px;
    background:rgba(62,184,160,.08); color:var(--teal2);
    font:600 9px 'Cinzel',serif; letter-spacing:.4px; cursor:pointer;
  }
  .rev-expand-all-btn:hover { background:rgba(62,184,160,.16); border-color:var(--teal); }
  .rev-expand-all-btn:focus-visible { outline:2px solid var(--teal2); outline-offset:2px; }
  .rev-surah-block {
    overflow:hidden;
    margin-bottom:0 !important;
    border-radius:14px;
    border-color:rgba(54,60,82,.9);
    background:linear-gradient(145deg,rgba(26,30,42,.96),rgba(19,22,31,.98));
    box-shadow:0 6px 18px rgba(0,0,0,.12);
    transition:border-color .18s ease,box-shadow .18s ease;
  }
  .rev-surah-block:hover { border-color:rgba(201,168,76,.3); }
  .rev-surah-header {
    appearance:none;
    width:100%;
    min-height:76px;
    padding:14px 16px;
    border:0;
    background:transparent;
    color:var(--text);
    text-align:left;
    gap:13px;
  }
  .rev-surah-header:hover { background:rgba(255,255,255,.035); }
  .rev-surah-header:focus-visible { outline:2px solid var(--teal2); outline-offset:-3px; }
  .rev-surah-num {
    width:38px; height:38px;
    border-radius:11px;
    background:rgba(201,168,76,.07);
    border-color:rgba(201,168,76,.25);
    color:var(--gold2);
    font-weight:700;
  }
  .rev-surah-name { min-width:0; }
  .rev-surah-name-ar { font-size:22px; color:var(--gold2); line-height:1.25; }
  .rev-surah-name-en { font-size:9px; letter-spacing:1.1px; }
  .rev-surah-badge { padding:5px 9px; background:rgba(76,175,129,.06); font-size:8px; }
  .rev-surah-chevron {
    display:inline-flex; align-items:center; justify-content:center;
    width:28px; height:28px; flex:0 0 28px;
    border:1px solid var(--border2); border-radius:8px;
    color:var(--text2); font:600 17px Arial,sans-serif;
  }
  .rev-ayat-grid { padding:12px 14px 16px; gap:9px; background:rgba(8,10,16,.22); }
  .rev-ayat-card { border-radius:10px; border-color:rgba(54,60,82,.9); background:rgba(19,22,31,.8); }
  .rev-ayat-card.rev-ayat-active { box-shadow:0 0 0 1px rgba(201,168,76,.16),0 8px 22px rgba(0,0,0,.18); }
  .rev-ayat-card-header {
    min-height:60px;
    display:flex;
    align-items:stretch;
    gap:8px;
    padding:7px;
    background:transparent;
  }
  .rev-ayat-expand {
    display:flex; align-items:center; gap:10px;
    flex:1 1 auto; min-width:0;
    padding:7px 8px;
    border:0; border-radius:8px;
    background:var(--surface2); color:var(--text);
    text-align:left; cursor:pointer;
    transition:background .15s ease;
  }
  .rev-ayat-expand:hover { background:var(--surface3); }
  .rev-ayat-expand:focus-visible { outline:2px solid var(--teal2); outline-offset:1px; }
  .rev-ayat-num { width:34px; height:34px; border-radius:10px; font-size:11px; }
  .rev-ayat-text-preview {
    min-width:0;
    font-size:clamp(15px,1.3vw,18px);
    line-height:1.6;
    color:var(--text);
  }
  .rev-ayat-score-badge { font-size:8px; letter-spacing:.2px; padding:4px 8px; }
  .rev-ayat-chevron {
    display:inline-flex; align-items:center; justify-content:center;
    width:24px; height:24px; flex:0 0 24px;
    border:1px solid var(--border2); border-radius:7px;
    color:var(--text2); font:600 15px Arial,sans-serif;
  }
  .rev-ayat-open-button {
    align-self:center;
    width:38px; height:38px; flex:0 0 38px;
    border:1px solid var(--border2); border-radius:9px;
    background:var(--surface3); color:var(--gold2);
    font-size:16px; cursor:pointer;
  }
  .rev-ayat-open-button:hover { border-color:var(--gold); background:rgba(201,168,76,.1); }
  .rev-ayat-open-button:focus-visible { outline:2px solid var(--teal2); outline-offset:2px; }
  .rev-ayat-body { padding:14px; gap:14px; }
  .rev-ayat-arabic { border:1px solid rgba(201,168,76,.12); font-size:clamp(22px,2.2vw,30px); line-height:2; padding:14px 16px; }
  .rev-empty {
    padding:clamp(36px,6vw,64px) 20px;
    border:1px dashed var(--border2);
    border-radius:16px;
    background:rgba(26,30,42,.4);
    color:var(--text2);
    font:13px/1.7 Arial,sans-serif;
    letter-spacing:0;
  }
  .rev-page .surah-ayats-mastery-ribbon {
    padding:10px 12px !important;
    border:1px solid rgba(54,60,82,.72);
    border-radius:10px;
    background:rgba(8,10,16,.18);
  }
  .rev-page .dash-card {
    border-radius:15px;
    border-color:rgba(54,60,82,.85);
    box-shadow:0 8px 24px rgba(0,0,0,.12);
  }
  .rev-page button { touch-action:manipulation; }

  /* Metadata/revision explorer widget */
  .revision-metadata-explorer {
    width:100%;
    min-width:0;
    padding:clamp(14px,2vw,24px) !important;
    gap:18px !important;
    border-radius:16px !important;
    border-color:rgba(54,60,82,.9) !important;
    background:linear-gradient(145deg,rgba(26,30,42,.98),rgba(19,22,31,.98)) !important;
    box-shadow:0 12px 30px rgba(0,0,0,.16);
  }
  .revision-explorer-tab {
    min-height:40px !important;
    padding:8px 13px !important;
    border-radius:9px !important;
    font-size:9.5px !important;
    letter-spacing:.6px !important;
  }
  .revision-explorer-tab:focus-visible { outline:2px solid var(--teal2); outline-offset:2px; }
  .revision-metadata-explorer .revision-category-scroll-container { gap:8px !important; padding:4px 2px 8px !important; }
  .revision-metadata-explorer .revision-category-scroll-container button { min-height:36px !important; padding:7px 12px !important; font-size:9px !important; }
  .revision-metadata-explorer select { min-height:34px; font-size:9px !important; }
  .revision-metadata-explorer details summary { min-height:36px; display:flex; align-items:center; font-size:10px !important; }
  .revision-metadata-explorer button { touch-action:manipulation; }
  .revision-metadata-explorer button:focus-visible { outline:2px solid var(--teal2); outline-offset:2px; }

  @media (max-width: 900px) {
    .rev-header-block { align-items:stretch; }
    .rev-stats-row { flex:1 1 100%; }
  }
  @media (max-width: 640px) {
    .rev-page { padding:12px 10px calc(var(--player-h) + 32px); gap:12px; }
    .rev-header-block { padding:14px; border-radius:14px; }
    .rev-heading-copy { min-width:0; }
    .rev-title-icon { width:36px; height:36px; flex-basis:36px; }
    .rev-description { margin-left:0; font-size:11px; }
    .rev-stats-row { grid-template-columns:repeat(2,minmax(0,1fr)); gap:7px; }
    .rev-stat-pill { min-height:64px; padding:8px 9px; }
    .rev-stat-num { font-size:19px; }
    .rev-stat-label { font-size:7px; }
    .rev-filter-row { top:0; padding:6px; border-radius:10px; }
    .rev-filter-btn { min-height:36px; padding:7px 10px; font-size:8px; }
    .rev-list-toolbar { align-items:stretch; padding:9px; }
    .rev-search-control { flex-basis:100%; max-width:none; }
    .rev-list-actions { justify-content:space-between; }
    .rev-surah-header { min-height:68px; gap:8px; padding:10px; }
    .rev-surah-num { width:32px; height:32px; border-radius:9px; }
    .rev-surah-name-ar { font-size:19px; }
    .rev-surah-badge { font-size:7px; padding:4px 6px; max-width:90px; white-space:normal; text-align:center; }
    .rev-surah-chevron { width:24px; height:24px; flex-basis:24px; }
    .rev-ayat-grid { padding:8px 8px 12px; }
    .rev-ayat-card-header { min-height:52px; gap:5px; padding:5px; }
    .rev-ayat-expand { gap:7px; padding:6px; }
    .rev-ayat-num { width:29px; height:29px; flex-basis:29px; }
    .rev-ayat-score-badge { max-width:92px; white-space:normal; text-align:center; line-height:1.3; padding:3px 5px; font-size:7px; }
    .rev-ayat-chevron { width:20px; height:20px; flex-basis:20px; }
    .rev-ayat-open-button { width:32px; height:32px; flex-basis:32px; }
    .rev-ayat-body { padding:9px; }
    .revision-metadata-explorer { padding:12px !important; gap:13px !important; }
    .revision-explorer-tab { min-height:38px !important; padding:7px 9px !important; font-size:8px !important; }
  }
  @media (max-width: 380px) {
    .rev-title { font-size:19px; }
    .rev-stat-pill { grid-template-columns:auto 1fr; column-gap:5px; }
    .rev-stat-icon { font-size:14px; }
    .rev-surah-badge { display:none; }
    .rev-ayat-text-preview { font-size:14px; }
  }


  /* Consistent, immediate feedback for every interactive control. */
  :where(button, [role="button"], input[type="checkbox"], input[type="radio"], select) {
    -webkit-tap-highlight-color: transparent;
  }
  :where(button, [role="button"]) {
    transition-property: transform, filter, box-shadow, border-color, background-color, color;
    transition-duration: 140ms;
    transition-timing-function: ease-out;
  }
  :where(button:not(:disabled), [role="button"]:not([aria-disabled="true"])):hover {
    filter: brightness(1.09);
  }
  :where(button:not(:disabled), [role="button"]:not([aria-disabled="true"])):active {
    transform: scale(.97);
    filter: brightness(.94);
    transition-duration: 65ms;
  }
  :where(button, [role="button"], input, select, textarea):focus-visible {
    outline: 2px solid var(--teal2, #55cdb5);
    outline-offset: 3px;
  }
  :where(button, [role="button"])[aria-pressed="true"],
  :where(button, [role="button"])[aria-expanded="true"] {
    box-shadow: inset 0 0 0 1px currentColor, 0 0 0 2px rgba(62,184,160,.13);
  }
  :where(button:disabled, [role="button"][aria-disabled="true"]) {
    cursor: not-allowed !important;
    filter: saturate(.55);
    opacity: .52;
  }
  :where(input[type="checkbox"], input[type="radio"]) {
    accent-color: var(--teal2, #3eb8a0);
    cursor: pointer;
  }
  @media (prefers-reduced-motion: reduce) {
    :where(button, [role="button"]) {
      transition-duration: 0.01ms !important;
      animation-duration: 0.01ms !important;
    }
    :where(button:not(:disabled), [role="button"]:not([aria-disabled="true"])):active {
      transform: none;
    }
  }

  /* Revision routes use natural document height instead of a viewport-locked app shell. */
  .app.content-height-page {
    height: auto !important;
    min-height: 100dvh;
    overflow: visible !important;
  }
  .app.content-height-page > .body {
    flex: 0 0 auto !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    align-items: stretch;
  }
  .app.content-height-page .page-container-content-height {
    flex: 0 0 auto !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
  }
  .app.content-height-page .rev-page {
    flex: 0 0 auto !important;
    width: 100%;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    overflow: visible !important;
    overscroll-behavior: auto;
    touch-action: auto;
    padding-bottom: 110px;
  }
  .app.content-height-page .revision-metadata-explorer {
    height: auto !important;
    max-height: none !important;
    min-height: 0 !important;
    overflow: visible !important;
  }
  .app.content-height-page .revision-groups-container,
  .app.content-height-page [data-testid="ayat-history-results-scroll"] {
    height: auto !important;
    max-height: none !important;
    min-height: 0 !important;
    overflow: visible !important;
    overscroll-behavior: auto !important;
    touch-action: auto !important;
    scrollbar-gutter: auto !important;
  }
  .app.content-height-page [data-testid="ayat-history-results-scroll"] {
    display: grid;
  }

`;

export const StyleTag = () => {
  const ayatFontSize = useSelector(sel.ayatFontSize) || 26;
  const uxMode = useSelector(sel.uxMode) || "standard";

  // Dynamic theme tokens calculated according to the active mode
  const themeCss = React.useMemo(() => {
    // Mode-specific CSS variables
    if (uxMode === "beginner") {
      return `
        :root {
          --gold: #f59e0b;
          --gold2: #fbbf24;
          --gold3: #fef3c7;
          --header-border: rgba(245, 158, 11, 0.28);
          --header-glow: rgba(245, 158, 11, 0.40);
          --active-nav-bg: linear-gradient(135deg, rgba(245, 158, 11, 0.26), rgba(217, 119, 6, 0.14));
          --active-nav-border: rgba(245, 158, 11, 0.45);
          --active-nav-color: #fbbf24;
          --play-btn-bg: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
          --play-btn-border: #fbbf24;
          --play-btn-color: #ffffff;
        }
      `;
    }
    if (uxMode === "child") {
      return `
        :root {
          --gold: #ffb703;
          --gold2: #ffe082;
          --gold3: #fff9db;
          --header-border: rgba(255, 183, 3, 0.40);
          --header-glow: rgba(255, 200, 50, 0.55);
          --active-nav-bg: linear-gradient(135deg, rgba(255, 183, 3, 0.32), rgba(255, 160, 0, 0.18));
          --active-nav-border: rgba(255, 183, 3, 0.65);
          --active-nav-color: #ffe082;
          --play-btn-bg: linear-gradient(135deg, #ffb703 0%, #fb8500 100%);
          --play-btn-border: #ffe082;
          --play-btn-color: #0c0e14;
        }
      `;
    }
    if (uxMode === "expert") {
      return `
        :root {
          --gold: #c878ff;
          --gold2: #d99aff;
          --gold3: #f3e8ff;
          --header-border: rgba(200, 120, 255, 0.30);
          --header-glow: rgba(200, 120, 255, 0.40);
          --active-nav-bg: linear-gradient(135deg, rgba(200, 120, 255, 0.24), rgba(168, 85, 247, 0.12));
          --active-nav-border: rgba(200, 120, 255, 0.45);
          --active-nav-color: #d99aff;
          --play-btn-bg: linear-gradient(135deg, #a855f7 0%, #7c3aed 100%);
          --play-btn-border: #c878ff;
          --play-btn-color: #ffffff;
        }
      `;
    }
    // Standard / Équilibré (Classic Warm Gold)
    return `
      :root {
        --gold: #c9a84c;
        --gold2: #e8c96e;
        --gold3: #f5e0a0;
        --header-border: rgba(201, 168, 76, 0.18);
        --header-glow: rgba(201, 168, 76, 0.35);
        --active-nav-bg: linear-gradient(135deg, rgba(201, 168, 76, 0.22), rgba(201, 168, 76, 0.10));
        --active-nav-border: rgba(201, 168, 76, 0.30);
        --active-nav-color: #e8c96e;
        --play-btn-bg: var(--surface2);
        --play-btn-border: var(--border2);
        --play-btn-color: var(--gold2);
      }
    `;
  }, [uxMode]);

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `${CSS}\n${themeCss}\n:root { --ayat-font-size: ${ayatFontSize}px; }`,
      }}
    />
  );
};
