import { useEffect, useState, useRef, useCallback } from "react";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import "./Chat.css";

const CHUNK_SIZE = 32 * 1024;
function fmtSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });
}

/* ── THEMES ── */
const THEMES = {
  light: { appBg: "#EAECF0", nav: "#fff", list: "#fff", chat: "#F8F9FA", header: "#fff", inputArea: "#fff", msgOwn: "#7C3AED", msgOther: "#fff", textPrimary: "#1F2937", textSecondary: "#6B7280", border: "#E5E7EB", activeItem: "#EDE9FE", activeBorder: "#7C3AED", hover: "#F3F4F6", tabActive: "#7C3AED", sys: "#F3F4F6", sysText: "#9CA3AF", inputBg: "#F3F4F6", navIcon: "#4B5563", navActive: "#7C3AED", navActiveBg: "#EDE9FE" },
  dark: { appBg: "#0F172A", nav: "#1E293B", list: "#1E293B", chat: "#0F172A", header: "#1E293B", inputArea: "#1E293B", msgOwn: "#7C3AED", msgOther: "#334155", textPrimary: "#F1F5F9", textSecondary: "#94A3B8", border: "#334155", activeItem: "#2D1F63", activeBorder: "#7C3AED", hover: "#334155", tabActive: "#A78BFA", sys: "#334155", sysText: "#64748B", inputBg: "#0F172A", navIcon: "#94A3B8", navActive: "#A78BFA", navActiveBg: "#2D1F63" },
  ocean: { appBg: "#EFF6FF", nav: "#0C4A6E", list: "#fff", chat: "#EFF6FF", header: "#fff", inputArea: "#fff", msgOwn: "#0284C7", msgOther: "#fff", textPrimary: "#1E3A5F", textSecondary: "#64748B", border: "#BFDBFE", activeItem: "#DBEAFE", activeBorder: "#0284C7", hover: "#F0F9FF", tabActive: "#0284C7", sys: "#E0F2FE", sysText: "#0369A1", inputBg: "#F0F9FF", navIcon: "rgba(255,255,255,.8)", navActive: "#fff", navActiveBg: "rgba(255,255,255,.18)" },
  sunset: { appBg: "#FFF7ED", nav: "#fff", list: "#fff", chat: "#FFF7ED", header: "#fff", inputArea: "#fff", msgOwn: "#F97316", msgOther: "#fff", textPrimary: "#1C1917", textSecondary: "#78716C", border: "#FED7AA", activeItem: "#FFEDD5", activeBorder: "#F97316", hover: "#FEF3C7", tabActive: "#F97316", sys: "#FFEDD5", sysText: "#C2410C", inputBg: "#FEF9F5", navIcon: "#78716C", navActive: "#F97316", navActiveBg: "#FFEDD5" },
  forest: { appBg: "#F0FDF4", nav: "#fff", list: "#fff", chat: "#F0FDF4", header: "#fff", inputArea: "#fff", msgOwn: "#059669", msgOther: "#fff", textPrimary: "#14532D", textSecondary: "#6B7280", border: "#BBF7D0", activeItem: "#DCFCE7", activeBorder: "#059669", hover: "#ECFDF5", tabActive: "#059669", sys: "#DCFCE7", sysText: "#15803D", inputBg: "#F0FDF4", navIcon: "#4B5563", navActive: "#059669", navActiveBg: "#DCFCE7" },
  neon: { appBg: "#0a0a0f", nav: "#0D0D0D", list: "#0D0D0D", chat: "#0a0a0f", header: "#111", inputArea: "#111", msgOwn: "#a855f7", msgOther: "#1a1a2e", textPrimary: "#F0F0FF", textSecondary: "#94A3B8", border: "#1a1a2e", activeItem: "#1a0a2e", activeBorder: "#a855f7", hover: "#12121f", tabActive: "#a855f7", sys: "#1a1a2e", sysText: "#94A3B8", inputBg: "#0D0D0D", navIcon: "#94A3B8", navActive: "#a855f7", navActiveBg: "rgba(168,85,247,.18)" },
};
const THEME_META = {
  light: { label: "Light", dot: "#7C3AED" }, dark: { label: "Dark", dot: "#475569" },
  ocean: { label: "Ocean", dot: "#0284C7" }, sunset: { label: "Sunset", dot: "#F97316" },
  forest: { label: "Forest", dot: "#059669" }, neon: { label: "Neon", dot: "#a855f7" },
};

/* ── ANIMATED BACKGROUND ── */
function ThemeBackground({ theme }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = canvas.width = canvas.offsetWidth;
    let h = canvas.height = canvas.offsetHeight;
    const resize = () => { w = canvas.width = canvas.offsetWidth; h = canvas.height = canvas.offsetHeight; };
    window.addEventListener("resize", resize);
    const cfgs = {
      light: { count: 16, color: "rgba(124,58,237,", speed: .25, sz: [4, 14], op: [.03, .08] },
      dark: { count: 22, color: "rgba(167,139,250,", speed: .2, sz: [3, 10], op: [.04, .12] },
      ocean: { count: 20, color: "rgba(2,132,199,", speed: .35, sz: [5, 18], op: [.03, .10] },
      sunset: { count: 16, color: "rgba(249,115,22,", speed: .3, sz: [6, 20], op: [.04, .11] },
      forest: { count: 24, color: "rgba(5,150,105,", speed: .22, sz: [4, 12], op: [.03, .09] },
      neon: { count: 30, color: "rgba(168,85,247,", speed: .45, sz: [2, 8], op: [.05, .22] },
    };
    const c = cfgs[theme] || cfgs.light;
    const ps = Array.from({ length: c.count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: c.sz[0] + Math.random() * (c.sz[1] - c.sz[0]),
      vx: (Math.random() - .5) * c.speed, vy: (Math.random() - .5) * c.speed,
      op: c.op[0] + Math.random() * (c.op[1] - c.op[0]),
      phase: Math.random() * Math.PI * 2, ps: .004 + Math.random() * .008,
    }));
    let t = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h); t++;
      ps.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -p.r) p.x = w + p.r; if (p.x > w + p.r) p.x = -p.r;
        if (p.y < -p.r) p.y = h + p.r; if (p.y > h + p.r) p.y = -p.r;
        const op = p.op * (.8 + .2 * Math.sin(t * p.ps + p.phase));
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `${c.color}${op})`; ctx.fill();
      });
      animRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener("resize", resize); };
  }, [theme]);
  return <canvas ref={canvasRef} className="theme-bg-canvas" />;
}

/* ── LIGHTBOX ── */
function Lightbox({ items, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex);
  const item = items[idx];
  useEffect(() => {
    const fn = e => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") setIdx(i => Math.min(i + 1, items.length - 1)); if (e.key === "ArrowLeft") setIdx(i => Math.max(i - 1, 0)); };
    window.addEventListener("keydown", fn); return () => window.removeEventListener("keydown", fn);
  }, [items.length, onClose]);
  if (!item) return null;
  return (
    <div className="lightbox-overlay" onClick={onClose}>
      <button className="lightbox-close" onClick={onClose}><svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
      {idx > 0 && <button className="lightbox-nav lightbox-nav--prev" onClick={e => { e.stopPropagation(); setIdx(i => i - 1); }}><svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button>}
      <div onClick={e => e.stopPropagation()}>
        {item.type === "IMAGE" ? <img className="lightbox-img" src={item.mediaUrl} alt="" /> : <video className="lightbox-video" src={item.mediaUrl} controls autoPlay />}
      </div>
      {idx < items.length - 1 && <button className="lightbox-nav lightbox-nav--next" onClick={e => { e.stopPropagation(); setIdx(i => i + 1); }}><svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg></button>}
      <span className="lightbox-counter">{idx + 1} / {items.length}</span>
    </div>
  );
}

/* ── INPUT EMOJI PICKER ── */
const ALL_EMOJIS = ["😀", "😂", "😍", "😎", "😭", "😤", "🥰", "😴", "🤔", "😱", "👍", "👎", "❤️", "🔥", "🎉", "✅", "💯", "🙏", "👏", "💪", "🌟", "😅", "🤣", "😊", "🥳", "😜", "🤩", "😇", "😏", "🙄", "💀", "🤯", "🫡", "😬", "🤗", "😆", "🫶", "🥹", "😋", "🤭"];
function InputEmojiPicker({ onSelect, onClose }) {
  const ref = useRef();
  useEffect(() => { const fn = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); }; document.addEventListener("mousedown", fn); return () => document.removeEventListener("mousedown", fn); }, [onClose]);
  return (
    <div ref={ref} className="emoji-picker">
      <p className="emoji-picker-label">Emoji</p>
      <div className="emoji-grid">{ALL_EMOJIS.map(e => <button key={e} className="emoji-btn-item" onClick={() => onSelect(e)}>{e}</button>)}</div>
    </div>
  );
}

/* ── REACTION PICKER (inline beside message) ── */
const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥", "🎉", "💯", "😍", "✅"];
function ReactionPicker({ msgLocalRef, onReact, onClose, isOwn }) {
  const ref = useRef();
  useEffect(() => {
    const t = setTimeout(() => { const fn = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); }; document.addEventListener("mousedown", fn); return () => document.removeEventListener("mousedown", fn); }, 60);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div ref={ref} className={`reaction-picker reaction-picker--${isOwn ? "own" : "other"}`}>
      {QUICK_REACTIONS.map(e => (
        <button key={e} className="reaction-picker-btn"
          onMouseDown={ev => { ev.stopPropagation(); onReact(msgLocalRef, e); onClose(); }}>
          {e}
        </button>
      ))}
    </div>
  );
}

/* ── MESSAGE MENU (3-dot) ── */
function MessageMenu({ msg, onEdit, onDelete, onClose, isOwn }) {
  const ref = useRef();
  useEffect(() => {
    const t = setTimeout(() => { const fn = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); }; document.addEventListener("mousedown", fn); return () => document.removeEventListener("mousedown", fn); }, 60);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div ref={ref} className={`msg-menu msg-menu--${isOwn ? "own" : "other"}`}>
      {msg.type === "CHAT" && (
        <button className="msg-menu-btn msg-menu-btn--edit" onMouseDown={e => { e.stopPropagation(); onEdit(); onClose(); }}>
          <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
          Edit
        </button>
      )}
      <button className="msg-menu-btn msg-menu-btn--delete" onMouseDown={e => { e.stopPropagation(); onDelete(); onClose(); }}>
        <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
        Delete
      </button>
    </div>
  );
}

/* ── AVATAR ── */
const PALETTE = ["#7C3AED", "#2563EB", "#059669", "#DC2626", "#D97706", "#DB2777", "#0891B2", "#65A30D"];
function Avatar({ src, name, size = 40, online = false }) {
  const bg = PALETTE[(name?.charCodeAt(0) || 0) % PALETTE.length];
  const dot = Math.max(8, Math.round(size * .24));
  return (
    <div className="avatar-wrap" style={{ width: size, height: size, minWidth: size }}>
      <div className="avatar-circle" style={{ width: size, height: size, background: bg, fontSize: Math.round(size * .4) }}>
        {src ? <img src={src} alt={name} /> : (name?.charAt(0).toUpperCase() || "?")}
      </div>
      {online && <span className="avatar-online-dot" style={{ width: dot, height: dot }} />}
    </div>
  );
}

/* ── FILE ICON ── */
function FileIcon({ name, isOwn }) {
  const ext = (name || "").split(".").pop().toLowerCase();
  const clr = ext === "pdf" ? "#EF4444" : (ext === "docx" || ext === "doc") ? "#2563EB" : "#059669";
  return (
    <div className={`file-icon file-icon--${isOwn ? "own" : "other"}`}>
      <svg width="20" height="20" fill="none" stroke={isOwn ? "#fff" : clr} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
      </svg>
    </div>
  );
}

/* ── DELIVERY ICON ── */
function DeliveryIcon({ status, color }) {
  if (status === "sending") return <span className="sending-label">Sending…</span>;
  if (status === "sent") return <span className="delivery-icon" title="Sent"><svg width="13" height="13" fill="none" stroke={color || "#9CA3AF"} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></span>;
  if (status === "delivered") return <span className="delivery-icon" title="Delivered"><svg width="18" height="13" fill="none" stroke="#7C3AED" viewBox="0 0 30 22"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M1 12l5 5L16 6" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 12l5 5L27 6" /></svg></span>;
  return null;
}

/* ── JOIN SCREEN ── */
function JoinScreen({ onJoin }) {
  const [name, setName] = useState(""); const [avatar, setAvatar] = useState(null); const fileRef = useRef();
  return (
    <div className="join-screen">
      <div className="join-card">
        <p className="join-subtitle">Set up your profile to join the conversation</p>
        <div className="join-avatar-row">
          <div className="join-avatar-circle" onClick={() => fileRef.current.click()}>
            {avatar ? <img src={avatar} alt="p" /> : <svg width="26" height="26" fill="none" stroke="#C4B5FD" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = ev => setAvatar(ev.target.result); r.readAsDataURL(f); }} />
          <div className="join-avatar-info"><p>Profile Photo</p><p>Optional — click to upload</p>{avatar && <button className="join-remove-photo" onClick={() => setAvatar(null)}>Remove</button>}</div>
        </div>
        <label className="join-label">Display Name *</label>
        <input className="join-input" placeholder="What should others call you?" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && name.trim() && onJoin(name.trim(), avatar)} />
        <button className="join-btn" disabled={!name.trim()} onClick={() => onJoin(name.trim(), avatar)}>Enter Chat →</button>
        <p className="join-footer">By joining, you agree to keep conversations respectful.</p>
      </div>
    </div>
  );
}

/* ── PROFILE MODAL ── */
function ProfileModal({ me, members, messages, connected, onClose, onUpdateAvatar }) {
  const myMsgs = messages.filter(m => m.sender === me?.name && m.type === "CHAT");
  const allMedia = messages.filter(m => m.type === "IMAGE" || m.type === "VIDEO");
  const fileRef = useRef(); const [lightbox, setLightbox] = useState(null);
  return (
    <div className="profile-overlay" onClick={onClose}>
      <div className="profile-card" onClick={e => e.stopPropagation()}>
        <div className="profile-banner"><div className="profile-banner-orb1" /><div className="profile-banner-orb2" /><div className="profile-banner-orb3" />
          <button className="profile-banner-close" onClick={onClose}><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
        <div className="profile-body">
          <div className="profile-avatar-outer">
            <div className="profile-avatar-img" onClick={() => fileRef.current.click()}>
              {me?.avatar ? <img src={me.avatar} alt="me" /> : <div className="profile-avatar-initials">{me?.name?.charAt(0).toUpperCase()}</div>}
            </div>
            <div className="profile-avatar-edit-badge" onClick={() => fileRef.current.click()}><svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-2.828 0L9 13zm-2 6h10" /></svg></div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = ev => onUpdateAvatar(ev.target.result); r.readAsDataURL(f); }} />
          </div>
          <div className="profile-name-row">
            <h2 className="profile-display-name">{me?.name}</h2>
            <div className={`profile-status-pill profile-status-pill--${connected ? "online" : "offline"}`}><span className={`status-dot status-dot--${connected ? "online" : "error"}`} />{connected ? "Online" : "Offline"}</div>
          </div>
          <p className="profile-role-text">Member of Public Channel</p>
          <div className="profile-stats-row">
            {[{ label: "My Msgs", value: myMsgs.length }, { label: "Media", value: allMedia.length }, { label: "Members", value: members.length }].map(s => (
              <div key={s.label} className="profile-stat-card"><p className="profile-stat-num">{s.value}</p><p className="profile-stat-label">{s.label}</p></div>
            ))}
          </div>
          {allMedia.length > 0 && <><div className="profile-divider" /><div className="profile-media-head"><span className="profile-media-title">Shared Media ({allMedia.length})</span></div>
            <div className="profile-media-grid">{allMedia.map((m, i) => <div key={i} className="profile-media-thumb" onClick={() => setLightbox(i)}>{m.type === "IMAGE" ? <img src={m.mediaUrl} alt="" /> : <video src={m.mediaUrl} />}<div className="profile-media-thumb-overlay"><svg width="22" height="22" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg></div></div>)}</div></>}
          <button className="profile-done-btn" onClick={onClose}>Close Profile</button>
        </div>
      </div>
      {lightbox !== null && <Lightbox items={allMedia} startIndex={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}

/* ── MEDIA GALLERY ── */
function MediaGallery({ messages, onClose }) {
  const media = messages.filter(m => m.type === "IMAGE" || m.type === "VIDEO"); const [lb, setLb] = useState(null);
  return (
    <div className="media-gallery">
      <div className="media-gallery-header"><button className="media-back-btn" onClick={onClose}><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg></button><h2 className="media-gallery-title">Shared Media ({media.length})</h2></div>
      {media.length === 0 ? <div className="media-gallery-empty"><svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg><span>No media shared yet</span></div> :
        <><div className="media-gallery-grid">{media.map((m, i) => <div key={i} className="media-thumb" onClick={() => setLb(i)}>{m.type === "IMAGE" ? <img src={m.mediaUrl} alt="" /> : <video src={m.mediaUrl} />}<div className="media-thumb-sender">{m.sender}</div></div>)}</div>{lb !== null && <Lightbox items={media} startIndex={lb} onClose={() => setLb(null)} />}</>}
    </div>
  );
}

/* ── SETTINGS ── */
function SettingsPanel({ settings, onChange, onClearHistory, onClose }) {
  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-card" onClick={e => e.stopPropagation()}>
        <div className="settings-header"><h2>⚙️ Settings</h2><button className="settings-close-btn" onClick={onClose}><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button></div>
        <div className="settings-body">
          <div className="settings-section">
            <p className="settings-section-title">Appearance</p>
            <div className="setting-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
              <div><div className="setting-label">Theme</div><div className="setting-sub">Pick your colour scheme</div></div>
              <div className="theme-grid">{Object.entries(THEME_META).map(([key, meta]) => <div key={key} className={`theme-swatch${settings.theme === key ? " active" : ""}`} onClick={() => onChange("theme", key)}><div className="theme-swatch-dot" style={{ background: meta.dot }} /><span className="theme-swatch-label">{meta.label}</span><div className="theme-swatch-check"><svg width="9" height="9" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg></div></div>)}</div>
            </div>
            <div className="setting-row"><div><div className="setting-label">Compact mode</div><div className="setting-sub">Reduce spacing</div></div><label className="toggle"><input type="checkbox" checked={settings.compact} onChange={e => onChange("compact", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label></div>
            <div className="setting-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}><div><div className="setting-label">Font size: {settings.fontSize}px</div><div className="setting-sub">Adjust message text size</div></div><input type="range" min={11} max={18} step={1} value={settings.fontSize} onChange={e => onChange("fontSize", Number(e.target.value))} className="font-slider" style={{ width: "100%" }} /></div>
          </div>
          <div className="settings-section">
            <p className="settings-section-title">Chat</p>
            <div className="setting-row"><div><div className="setting-label">Enter to send</div><div className="setting-sub">Shift+Enter for newline</div></div><label className="toggle"><input type="checkbox" checked={settings.enterToSend} onChange={e => onChange("enterToSend", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label></div>
            <div className="setting-row"><div><div className="setting-label">Show timestamps</div><div className="setting-sub">Display send time</div></div><label className="toggle"><input type="checkbox" checked={settings.showTimestamps} onChange={e => onChange("showTimestamps", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label></div>
            <div className="setting-row"><div><div className="setting-label">Show avatars</div></div><label className="toggle"><input type="checkbox" checked={settings.showAvatars} onChange={e => onChange("showAvatars", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label></div>
          </div>
          <div className="settings-section">
            <p className="settings-section-title">Privacy</p>
            <div className="setting-row"><div><div className="setting-label">Clear chat history</div></div><button className="settings-danger-btn" onClick={() => { onClearHistory(); onClose(); }}>Clear History</button></div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── NAV ── */
const NAV_ITEMS = [
  { id: "Chat", label: "Chat", icon: <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg> },
  { id: "Profile", label: "Profile", icon: <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> },
  { id: "Settings", label: "Settings", icon: <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><circle cx="12" cy="12" r="3" strokeWidth={1.8} /></svg> },
];
const DEFAULT_SETTINGS = { theme: "light", compact: false, fontSize: 13, soundAlerts: true, desktopNotif: false, enterToSend: true, showTimestamps: true, showAvatars: true };

/* ─────────────────────────────────────────────────────────────────────────────
   MAIN
───────────────────────────────────────────────────────────────────────────── */
export default function Chat() {
  const [me, setMe] = useState(null);
  const [joined, setJoined] = useState(false);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [input, setInput] = useState("");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [showInputEmoji, setShowInputEmoji] = useState(false);
  const [showMedia, setShowMedia] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeNav, setActiveNav] = useState("Chat");
  const [themeFlash, setThemeFlash] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [openReactionId, setOpenReactionId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");

  const chunkBuffer = useRef({}); const clientRef = useRef(null); const endRef = useRef(null);
  const fileInputRef = useRef(null); const mediaInputRef = useRef(null); const msgIdRef = useRef(0);
  const sentChunkIds = useRef(new Set());

  const T = THEMES[settings.theme];

  const changeSetting = useCallback((key, val) => {
    if (key === "theme") { setThemeFlash(true); setTimeout(() => setThemeFlash(false), 600); }
    setSettings(prev => ({ ...prev, [key]: val }));
  }, []);

  const handleReact = useCallback((localRef, emoji) => {
    setMessages(prev => prev.map(m => {
      if (m._localRef !== localRef) return m;
      const reactions = { ...(m.reactions || {}) };
      const senders = [...(reactions[emoji] || [])];
      const idx = senders.indexOf(me?.name);
      if (idx >= 0) senders.splice(idx, 1); else senders.push(me?.name);
      reactions[emoji] = senders;
      return { ...m, reactions };
    }));
    if (clientRef.current?.connected)
      clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify({ type: "REACT", msgId: localRef, emoji, sender: me?.name }) });
    setOpenReactionId(null);
  }, [me]);

  useEffect(() => {
    if (!joined || !me) return;
    const client = new Client({
      webSocketFactory: () => new SockJS("http://localhost:8080/ws"),
      reconnectDelay: 3000,
      onConnect: () => {
        setConnected(true);
        client.subscribe("/topic/channel1", frame => {
          const body = JSON.parse(frame.body);
          if (body.type === "CHUNK") {
            const { chunkId, chunkIndex, chunkTotal, data, sender, senderAvatar, mediaType, fileName, fileSize } = body;
            const isOwn = sentChunkIds.current.has(chunkId);
            if (!chunkBuffer.current[chunkId]) chunkBuffer.current[chunkId] = { parts: new Array(chunkTotal), receivedCount: 0, total: chunkTotal, sender, senderAvatar, mediaType, fileName, fileSize };
            const buf = chunkBuffer.current[chunkId];
            if (buf.parts[chunkIndex] === undefined) { buf.parts[chunkIndex] = data; buf.receivedCount++; }
            if (buf.receivedCount === buf.total) {
              const full = buf.parts.join("");
              const mt = buf.mediaType === "image" ? "IMAGE" : buf.mediaType === "video" ? "VIDEO" : "FILE";
              setMessages(prev => {
                const pi = prev.findIndex(m => m._chunkId === chunkId);
                const lr = pi >= 0 ? prev[pi]._localRef : `chunk-${chunkId}`;
                const a = { _id: pi >= 0 ? prev[pi]._id : ++msgIdRef.current, _chunkId: chunkId, _localRef: lr, sender: buf.sender, senderAvatar: buf.senderAvatar, type: mt, mediaUrl: full, fileName: buf.fileName, fileSize: buf.fileSize, timestamp: nowTime(), deliveryStatus: buf.sender === me?.name ? "sent" : undefined, reactions: pi >= 0 ? (prev[pi].reactions || {}) : {} };
                if (pi >= 0) { const u = [...prev]; u[pi] = a; return u; }
                if (!isOwn) return [...prev, a];
                return prev;
              });
              delete chunkBuffer.current[chunkId]; sentChunkIds.current.delete(chunkId);
            }
            return;
          }
          if (body.type === "EDIT") { setMessages(prev => prev.map(m => m._localRef === body.msgId ? { ...m, content: body.content, edited: true } : m)); return; }
          if (body.type === "DELETE") { setMessages(prev => prev.filter(m => m._localRef !== body.msgId)); return; }
          if (body.type === "REACT") {
            if (body.sender === me?.name) return;
            setMessages(prev => prev.map(m => {
              if (m._localRef !== body.msgId) return m;
              const reactions = { ...(m.reactions || {}) };
              const senders = [...(reactions[body.emoji] || [])];
              const idx = senders.indexOf(body.sender);
              if (idx >= 0) senders.splice(idx, 1); else senders.push(body.sender);
              reactions[body.emoji] = senders;
              return { ...m, reactions };
            }));
            return;
          }
          if (body.type === "CHAT" && body.sender === me?.name) return;
          const nm = { ...body, _id: ++msgIdRef.current, _localRef: `in-${Date.now()}-${Math.random()}`, timestamp: body.timestamp || nowTime(), reactions: {} };
          setMessages(prev => [...prev, nm]);
          if (settings.desktopNotif && Notification.permission === "granted" && body.sender !== me?.name) new Notification(body.sender, { body: body.content || "Sent media" });
          if (body.type === "JOIN") setMembers(prev => prev.find(m => m.name === body.sender) ? prev : [...prev, { name: body.sender, avatar: body.senderAvatar, online: true }]);
          if (body.type === "LEAVE") setMembers(prev => prev.map(m => m.name === body.sender ? { ...m, online: false } : m));
        });
        client.publish({ destination: "/app/chat", body: JSON.stringify({ sender: me.name, senderAvatar: me.avatar, content: "joined the chat", type: "JOIN" }) });
        setMessages(prev => prev.map(m => m.sender === me.name && m.deliveryStatus === "sent" ? { ...m, deliveryStatus: "delivered" } : m));
      },
      onDisconnect: () => { setConnected(false); setMembers(prev => prev.map(m => ({ ...m, online: false }))); },
    });
    client.activate(); clientRef.current = client;
    return () => { try { client.publish({ destination: "/app/chat", body: JSON.stringify({ sender: me.name, content: "", type: "LEAVE" }) }); } catch (_) { } client.deactivate(); };
  }, [joined, me]); // eslint-disable-line

  useEffect(() => {
    if (members.filter(m => m.online && m.name !== me?.name).length > 0)
      setMessages(prev => prev.map(m => m.sender === me?.name && m.deliveryStatus === "sent" ? { ...m, deliveryStatus: "delivered" } : m));
  }, [members]); // eslint-disable-line

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMsg = () => {
    if (!clientRef.current?.connected || !input.trim()) return;
    const id = ++msgIdRef.current; const lr = `msg-${id}-${Date.now()}`; const ts = nowTime();
    const payload = { sender: me.name, senderAvatar: me.avatar, content: input, type: "CHAT", timestamp: ts };
    clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify(payload) });
    setMessages(prev => [...prev, { ...payload, _id: id, _localRef: lr, deliveryStatus: "sent", reactions: {} }]);
    setInput("");
  };

  const handleFileInput = (e, kind) => {
    const file = e.target.files[0]; if (!file) return;
    const isImg = file.type.startsWith("image/"); const isVid = file.type.startsWith("video/");
    if (kind === "media" && !isImg && !isVid) return; if (kind === "file" && (isImg || isVid)) return;
    if (isVid && file.size > 20 * 1024 * 1024) alert("Video is over 20 MB — this may take a while.");
    const mt = isImg ? "image" : isVid ? "video" : "file";
    const id = ++msgIdRef.current; const lr = `media-${id}-${Date.now()}`; const ts = nowTime();
    const reader = new FileReader();
    reader.onload = ev => {
      const du = ev.target.result;
      const cid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sentChunkIds.current.add(cid);
      setMessages(prev => [...prev, { _id: id, _chunkId: cid, _localRef: lr, sender: me.name, senderAvatar: me.avatar, type: isImg ? "IMAGE" : isVid ? "VIDEO" : "FILE", mediaUrl: du, fileName: file.name, fileSize: fmtSize(file.size), timestamp: ts, deliveryStatus: "sending", reactions: {} }]);
      (async () => {
        const total = Math.ceil(du.length / CHUNK_SIZE);
        for (let i = 0; i < total; i++) {
          await new Promise(r => setTimeout(r, 30));
          clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify({ sender: me.name, senderAvatar: me.avatar, type: "CHUNK", chunkId: cid, chunkIndex: i, chunkTotal: total, mediaType: mt, data: du.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE), fileName: file.name, fileSize: fmtSize(file.size) }) });
        }
        setTimeout(() => setMessages(prev => prev.map(m => m._id === id && m.deliveryStatus === "sending" ? { ...m, deliveryStatus: "sent" } : m)), 300);
      })();
    };
    reader.readAsDataURL(file); e.target.value = "";
  };

  const startEdit = msg => { setEditingId(msg._id); setEditText(msg.content || ""); setOpenMenuId(null); };
  const cancelEdit = () => { setEditingId(null); setEditText(""); };
  const commitEdit = msg => {
    const c = editText.trim(); if (!c) return;
    setMessages(prev => prev.map(m => m._id === msg._id ? { ...m, content: c, edited: true } : m));
    if (clientRef.current?.connected) clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify({ type: "EDIT", msgId: msg._localRef, content: c, sender: me.name }) });
    setEditingId(null); setEditText("");
  };
  const deleteMsg = msg => {
    setMessages(prev => prev.filter(m => m._id !== msg._id)); setOpenMenuId(null);
    if (clientRef.current?.connected) clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify({ type: "DELETE", msgId: msg._localRef, sender: me.name }) });
  };

  const handleNav = id => { setActiveNav(id); if (id === "Profile") setShowProfile(true); if (id === "Settings") setShowSettings(true); };
  if (!joined) return <JoinScreen onJoin={(n, a) => { setMe({ name: n, avatar: a }); setJoined(true); }} />;

  const sp = settings.compact ? 6 : 14;

  return (
    <div className={`app-root${themeFlash ? " theme-flash" : ""}`} data-theme={settings.theme} style={{ background: T.appBg }}>
      <ThemeBackground theme={settings.theme} />

      {/* SIDEBAR */}
      <div className="sidebar" style={{ background: T.nav, borderRightColor: T.border }}>
        <div className="sidebar-logo"><svg width="19" height="19" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg></div>
        <div className="sidebar-nav">
          {NAV_ITEMS.map(nav => {
            const active = activeNav === nav.id; return (
              <button key={nav.id} onClick={() => handleNav(nav.id)} className={`nav-btn${active ? " active" : ""}`} style={{ background: active ? T.navActiveBg : "transparent", borderLeft: `3px solid ${active ? T.activeBorder : "transparent"}` }}>
                <span style={{ color: active ? T.navActive : T.navIcon }}>{nav.icon}</span>
                <span className="nav-btn-label" style={{ color: active ? T.navActive : T.navIcon }}>{nav.label}</span>
              </button>
            );
          })}
        </div>
        <div className="sidebar-spacer" />
        <div className="theme-dots">{Object.entries(THEME_META).map(([key, meta]) => <button key={key} onClick={() => changeSetting("theme", key)} className={`theme-dot${settings.theme === key ? " active" : ""}`} style={{ background: meta.dot }} />)}</div>
        <button className="sidebar-icon-btn sidebar-icon-btn--logout" onClick={() => { setJoined(false); setMe(null); setMessages([]); setMembers([]); setConnected(false); }}>
          <svg width="19" height="19" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
        </button>
      </div>

      {/* MEMBERS LIST */}
      <div className="members-list" style={{ background: T.list, borderRightColor: T.border }}>
        <div className="members-header" style={{ borderBottomColor: T.border }}><h3 style={{ color: T.textPrimary }}>Messages</h3></div>
        {members.filter(m => m.online).length > 0 && <div className="online-strip" style={{ borderBottomColor: T.border }}><p className="online-strip-label" style={{ color: T.textSecondary }}>Online — {members.filter(m => m.online).length}</p><div className="online-avatars">{members.filter(m => m.online).map((m, i) => <div key={i} className="online-avatar-item"><Avatar name={m.name} src={m.avatar} size={32} online /><span className="online-avatar-name" style={{ color: T.textSecondary }}>{m.name}</span></div>)}</div></div>}
        <div className="members-scroll">
          <div className="channel-item" style={{ background: T.activeItem, borderLeftColor: T.activeBorder }}>
            <div className="channel-icon"><svg width="22" height="22" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg></div>
            <div className="channel-meta"><div className="channel-meta-row"><span className="channel-name" style={{ color: T.textPrimary }}>Public Channel</span><span className="channel-time" style={{ color: T.textSecondary }}>{messages.length > 0 ? messages[messages.length - 1].timestamp || "" : ""}</span></div><p className="channel-preview" style={{ color: T.textSecondary }}>{messages.length > 0 ? `${messages[messages.length - 1].sender}: ${messages[messages.length - 1].type === "IMAGE" ? "📷 photo" : messages[messages.length - 1].type === "VIDEO" ? "🎥 video" : messages[messages.length - 1].type === "FILE" ? "📎 file" : messages[messages.length - 1].content?.substring(0, 24) || ""}` : "No messages yet"}</p></div>
          </div>
          {members.map((m, i) => <div key={i} className="member-item" onMouseEnter={e => e.currentTarget.style.background = T.hover} onMouseLeave={e => e.currentTarget.style.background = "transparent"}><Avatar name={m.name} src={m.avatar} size={46} online={m.online} /><div className="member-meta"><div className="member-name-row"><span className="member-name" style={{ color: T.textPrimary }}>{m.name}{m.name === me?.name ? " (you)" : ""}</span>{m.online && <span className="member-online-badge">now</span>}</div><p className="member-status" style={{ color: m.online ? "#22C55E" : T.textSecondary }}>{m.online ? "Active now" : "Offline"}</p></div></div>)}
        </div>
      </div>

      {/* CHAT AREA */}
      <div className="chat-area" style={{ background: T.chat }}>
        <div className="chat-topbar" style={{ background: T.header, borderBottomColor: T.border }}>
          <div className="topbar-channel-icon"><svg width="18" height="18" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg></div>
          <div><p className="topbar-channel-name" style={{ color: T.textPrimary }}>Public Channel</p><p className="topbar-channel-status" style={{ color: T.textSecondary }}><span className={`status-dot status-dot--${connected ? "online" : "offline"}`} />{connected ? `${members.filter(m => m.online).length} online` : "Disconnected"}</p></div>
          <div className="topbar-spacer" />
          <button className="topbar-icon-btn" title="Shared Media" onClick={() => setShowMedia(true)} style={{ color: T.textSecondary }}><svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg></button>
          <div className={`connection-badge connection-badge--${connected ? "online" : "offline"}`}><span className={`status-dot status-dot--${connected ? "online" : "error"}`} />{connected ? "Online" : "Offline"}</div>
          <div className="topbar-avatar" onClick={() => setShowProfile(true)}>{me?.avatar ? <img src={me.avatar} alt="me" /> : <div className="topbar-avatar-initial">{me?.name?.charAt(0).toUpperCase()}</div>}</div>
        </div>
        <div className="chat-tab-bar" style={{ background: T.header, borderBottomColor: T.border }}>
          <button className="tab-btn active" style={{ color: T.tabActive }}>All Messages</button>
        </div>

        {/* MESSAGES */}
        <div className="messages-scroll" onClick={() => { setOpenMenuId(null); setOpenReactionId(null); }}>
          {messages.length === 0 && <div className="empty-chat" style={{ color: T.textSecondary }}><svg width="56" height="56" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg><p>No messages yet — say hi! 👋</p></div>}

          {messages.map((msg, idx) => {
            const isOwn = msg.sender === me?.name;
            if (msg.type === "JOIN" || msg.type === "LEAVE") return (
              <div key={idx} className="sys-msg"><span className="sys-msg-pill" style={{ background: T.sys, color: T.sysText }}>{msg.sender} {msg.type === "JOIN" ? "joined the chat 👋" : "left the chat"}</span></div>
            );
            const isEd = editingId === msg._id;
            const rxEntries = Object.entries(msg.reactions || {}).filter(([, s]) => s.length > 0);

            return (
              <div
                key={msg._id || idx}
                className={`msg-row msg-row--${isOwn ? "own" : "other"}`}
                style={{ marginBottom: sp, alignItems: "flex-start" }}
                onClick={e => e.stopPropagation()}
              >
                {/* Avatar */}
                {!isOwn && settings.showAvatars && (
                  <Avatar
                    name={msg.sender}
                    src={msg.senderAvatar}
                    size={36}
                    online={members.find(m => m.name === msg.sender)?.online}
                  />
                )}

                <div
                  className={`msg-col msg-col--${isOwn ? "own" : "other"}`}
                  style={{ display: "flex", flexDirection: "column", position: "relative" }}
                >
                  {/* Sender name */}
                  {!isOwn && (
                    <span className="msg-sender-name" style={{ color: T.textSecondary }}>
                      {msg.sender}
                    </span>
                  )}

                  {/* Message bubble */}
                  {isEd ? (
                    <div className="msg-edit-wrap">
                      <input
                        className="msg-edit-input"
                        value={editText}
                        onChange={e => setEditText(e.target.value)}
                        onKeyDown={e => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            e.preventDefault();
                            commitEdit(msg);
                          }
                          if (e.key === "Escape") cancelEdit();
                        }}
                        onClick={e => e.stopPropagation()}
                        autoFocus
                      />
                      <div className="msg-edit-actions">
                        <button className="msg-edit-cancel" onMouseDown={e => { e.stopPropagation(); cancelEdit(); }}>Cancel</button>
                        <button className="msg-edit-save" onMouseDown={e => { e.stopPropagation(); commitEdit(msg); }}>Save</button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={[
                        "msg-bubble",
                        `msg-bubble--${isOwn ? "own" : "other"}`,
                        msg.type === "IMAGE" || msg.type === "VIDEO" || msg.type === "FILE" ? "msg-bubble--media" : "",
                        msg.deliveryStatus === "sending" ? "msg-bubble--sending" : "",
                      ].join(" ")}
                      style={{
                        fontSize: settings.fontSize,
                        ...(isOwn
                          ? { background: T.msgOwn }
                          : { background: T.msgOther, color: T.textPrimary, border: `1px solid ${T.border}` }),
                        position: "relative"
                      }}
                    >
                      {msg.type === "IMAGE" && msg.mediaUrl && (
                        <img
                          src={msg.mediaUrl}
                          alt="shared"
                          onClick={e => { e.stopPropagation(); window.open(msg.mediaUrl, "_blank"); }}
                        />
                      )}
                      {msg.type === "VIDEO" && msg.mediaUrl && <video src={msg.mediaUrl} controls onClick={e => e.stopPropagation()} />}
                      {msg.type === "FILE" && msg.mediaUrl && (
                        <a
                          href={msg.mediaUrl}
                          download={msg.fileName}
                          className={`file-attachment file-attachment--${isOwn ? "own" : "other"}`}
                          onClick={e => e.stopPropagation()}
                        >
                          <FileIcon name={msg.fileName} isOwn={isOwn} />
                          <div className="file-info">
                            <div className="file-name" style={{ color: isOwn ? "#fff" : T.textPrimary }}>{msg.fileName}</div>
                            <div className="file-size">{msg.fileSize}</div>
                          </div>
                        </a>
                      )}
                      {msg.content && (
                        <span
                          style={{
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            display: msg.type === "IMAGE" || msg.type === "VIDEO" || msg.type === "FILE" ? "block" : "inline",
                            padding: msg.type === "IMAGE" || msg.type === "VIDEO" || msg.type === "FILE" ? "4px 6px 2px" : 0,
                          }}
                        >
                          {msg.content}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Reactions */}
                  {rxEntries.length > 0 && (
                    <div className={`reactions-display reactions-display--${isOwn ? "own" : "other"}`}>
                      {rxEntries.map(([emoji, senders]) => (
                        <button
                          key={emoji}
                          className={`reaction-pill${senders.includes(me?.name) ? " reaction-pill--mine" : ""}`}
                          onMouseDown={e => { e.stopPropagation(); handleReact(msg._localRef, emoji); }}
                          title={senders.join(", ")}
                        >
                          {emoji}
                          <span className="reaction-count">{senders.length}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Hover buttons under message */}
                  {!isEd && (
                    <div className="msg-hover-actions" style={{ display: "flex", gap: 6, marginTop: 4, opacity: 0, transition: "opacity 0.2s" }}>
                      {/* Emoji */}
                      <button
                        className="mha-btn mha-btn--emoji"
                        style={{ width: 24, height: 24, padding: 2, borderRadius: "50%" }}
                        title="React with emoji"
                        onMouseDown={e => { e.stopPropagation(); setOpenReactionId(prev => (prev === msg._id ? null : msg._id)); setOpenMenuId(null); }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" />
                          <circle cx="8.5" cy="10" r="1.5" fill="currentColor" />
                          <circle cx="15.5" cy="10" r="1.5" fill="currentColor" />
                          <path d="M9 16c1 1.5 3 1.5 3 1.5s2-.2 3-1.5" strokeLinecap="round" stroke="currentColor" />
                        </svg>
                      </button>

                      {/* Vertical 3-dot menu */}
                      <button
                        className="mha-btn mha-btn--dots"
                        style={{ width: 20, height: 20, padding: 2, borderRadius: "50%" }}
                        title="More options"
                        onMouseDown={e => { e.stopPropagation(); setOpenMenuId(prev => (prev === msg._id ? null : msg._id)); setOpenReactionId(null); }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                          <circle cx="12" cy="6" r="2" />
                          <circle cx="12" cy="12" r="2" />
                          <circle cx="12" cy="18" r="2" />
                        </svg>
                      </button>
                    </div>
                  )}

                  {/* Timestamp */}
                  {settings.showTimestamps && (
                    <div className="msg-meta">
                      <span className="msg-timestamp" style={{ color: T.textSecondary }}>{msg.timestamp}</span>
                      {msg.edited && <span style={{ fontSize: 10, color: T.textSecondary, fontStyle: "italic" }}>edited</span>}
                      {isOwn && <DeliveryIcon status={msg.deliveryStatus} color={T.textSecondary} />}
                    </div>
                  )}
                </div>

                {/* Avatar right for own messages */}
                {isOwn && settings.showAvatars && (
                  <Avatar name={msg.sender} src={msg.senderAvatar} size={36} online={true} />
                )}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* INPUT BAR */}
        <div className="input-bar" style={{ background: T.inputArea, borderTopColor: T.border }}>
          <div className="input-inner" style={{ background: T.inputBg, borderColor: T.border }}>

            {/* PAPERCLIP — File attach */}
            <button className="ibar-btn ibar-btn--file" title="Attach file" onClick={() => fileInputRef.current.click()}>
              <span style={{ color: "#374151" }}>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </span>

            </button>
            <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,application/*" style={{ display: "none" }} onChange={e => handleFileInput(e, "file")} />

            {/* Text input */}
            <input className="input-text" placeholder="Write a message…" value={input} style={{ color: T.textPrimary, fontSize: settings.fontSize }}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (settings.enterToSend && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMsg(); } }} />

            {/* SMILEY FACE — Emoji picker */}
            <div className="emoji-wrapper">
              <button className="ibar-btn ibar-btn--emoji" title="Emoji" onClick={() => setShowInputEmoji(v => !v)}>
                <span style={{ color: "#374151" }}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="9" cy="10" r="1.2" fill="currentColor" stroke="none" />
                    <circle cx="15" cy="10" r="1.2" fill="currentColor" stroke="none" />
                    <path d="M8 15s1.5 2 4 2 4-2 4-2" />
                  </svg>
                </span>
              </button>
              {showInputEmoji && <InputEmojiPicker onSelect={e => { setInput(p => p + e); setShowInputEmoji(false); }} onClose={() => setShowInputEmoji(false)} />}
            </div>

            {/* MOUNTAIN/IMAGE — Image/Video upload */}
            <button className="ibar-btn ibar-btn--media" title="Image / Video" onClick={() => mediaInputRef.current.click()}>
              <span style={{ color: "#374151" }}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
              </span>
            </button>
            <input ref={mediaInputRef} type="file" accept="image/*,video/*" style={{ display: "none" }} onChange={e => handleFileInput(e, "media")} />

            {/* Send button */}
            <button className="send-btn" onClick={sendMsg} disabled={!input.trim()} style={{ color: "#6B7280" }}>
              Send
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </div>

        {showMedia && <MediaGallery messages={messages} onClose={() => setShowMedia(false)} />}
      </div>

      {showProfile && <ProfileModal me={me} members={members} messages={messages} connected={connected} onUpdateAvatar={av => setMe(prev => ({ ...prev, avatar: av }))} onClose={() => { setShowProfile(false); setActiveNav("Chat"); }} />}
      {showSettings && <SettingsPanel settings={settings} onChange={changeSetting} onClearHistory={() => setMessages([])} onClose={() => { setShowSettings(false); setActiveNav("Chat"); }} />}
    </div>
  );
}