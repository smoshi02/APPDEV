import { useEffect, useState, useRef, useCallback } from "react";
import SockJS from "sockjs-client";
import { Client } from "@stomp/stompjs";
import { useAuth } from "./hooks/useAuth";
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
  light:  { appBg: "#EAECF0", nav: "#fff", list: "#fff", chat: "#F8F9FA", header: "#fff", inputArea: "#fff", msgOwn: "#4f6ef7", msgOther: "#fff", textPrimary: "#1F2937", textSecondary: "#6B7280", border: "#E5E7EB", activeItem: "#EEF2FF", activeBorder: "#4f6ef7", hover: "#F3F4F6", tabActive: "#4f6ef7", sys: "#F3F4F6", sysText: "#9CA3AF", inputBg: "#F3F4F6", navIcon: "#4B5563", navActive: "#4f6ef7", navActiveBg: "#EEF2FF" },
  dark:   { appBg: "#0F1117", nav: "#151821", list: "#151821", chat: "#151821", header: "#1c2030", inputArea: "#1c2030", msgOwn: "#4f6ef7", msgOther: "#222638", textPrimary: "#e8eaf2", textSecondary: "#7c83a0", border: "#2a2f45", activeItem: "rgba(79,110,247,.12)", activeBorder: "#4f6ef7", hover: "#262b3d", tabActive: "#4f6ef7", sys: "#222638", sysText: "#4a5068", inputBg: "#0f1117", navIcon: "#7c83a0", navActive: "#4f6ef7", navActiveBg: "rgba(79,110,247,.12)" },
  ocean:  { appBg: "#EFF6FF", nav: "#0C4A6E", list: "#fff", chat: "#EFF6FF", header: "#fff", inputArea: "#fff", msgOwn: "#0284C7", msgOther: "#fff", textPrimary: "#1E3A5F", textSecondary: "#64748B", border: "#BFDBFE", activeItem: "#DBEAFE", activeBorder: "#0284C7", hover: "#F0F9FF", tabActive: "#0284C7", sys: "#E0F2FE", sysText: "#0369A1", inputBg: "#F0F9FF", navIcon: "rgba(255,255,255,.8)", navActive: "#fff", navActiveBg: "rgba(255,255,255,.18)" },
  sunset: { appBg: "#FFF7ED", nav: "#fff", list: "#fff", chat: "#FFF7ED", header: "#fff", inputArea: "#fff", msgOwn: "#F97316", msgOther: "#fff", textPrimary: "#1C1917", textSecondary: "#78716C", border: "#FED7AA", activeItem: "#FFEDD5", activeBorder: "#F97316", hover: "#FEF3C7", tabActive: "#F97316", sys: "#FFEDD5", sysText: "#C2410C", inputBg: "#FEF9F5", navIcon: "#78716C", navActive: "#F97316", navActiveBg: "#FFEDD5" },
  forest: { appBg: "#F0FDF4", nav: "#fff", list: "#fff", chat: "#F0FDF4", header: "#fff", inputArea: "#fff", msgOwn: "#059669", msgOther: "#fff", textPrimary: "#14532D", textSecondary: "#6B7280", border: "#BBF7D0", activeItem: "#DCFCE7", activeBorder: "#059669", hover: "#ECFDF5", tabActive: "#059669", sys: "#DCFCE7", sysText: "#15803D", inputBg: "#F0FDF4", navIcon: "#4B5563", navActive: "#059669", navActiveBg: "#DCFCE7" },
  neon:   { appBg: "#0a0a0f", nav: "#0D0D0D", list: "#0D0D0D", chat: "#0a0a0f", header: "#111", inputArea: "#111", msgOwn: "#a855f7", msgOther: "#1a1a2e", textPrimary: "#F0F0FF", textSecondary: "#94A3B8", border: "#1a1a2e", activeItem: "#1a0a2e", activeBorder: "#a855f7", hover: "#12121f", tabActive: "#a855f7", sys: "#1a1a2e", sysText: "#94A3B8", inputBg: "#0D0D0D", navIcon: "#94A3B8", navActive: "#a855f7", navActiveBg: "rgba(168,85,247,.18)" },
};

const THEME_META = {
  light:  { label: "Light",  dot: "#4f6ef7" },
  dark:   { label: "Dark",   dot: "#475569" },
  ocean:  { label: "Ocean",  dot: "#0284C7" },
  sunset: { label: "Sunset", dot: "#F97316" },
  forest: { label: "Forest", dot: "#059669" },
  neon:   { label: "Neon",   dot: "#a855f7" },
};

/* ── ANIMATED BACKGROUND ── */
function ThemeBackground({ theme }) {
  const canvasRef = useRef(null);
  const animRef   = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = canvas.width = canvas.offsetWidth;
    let h = canvas.height = canvas.offsetHeight;
    const resize = () => { w = canvas.width = canvas.offsetWidth; h = canvas.height = canvas.offsetHeight; };
    window.addEventListener("resize", resize);
    const cfgs = {
      light:  { count: 16, color: "rgba(79,110,247,",  speed: .25, sz: [4,14],  op: [.03,.08] },
      dark:   { count: 22, color: "rgba(79,110,247,",  speed: .2,  sz: [3,10],  op: [.04,.12] },
      ocean:  { count: 20, color: "rgba(2,132,199,",   speed: .35, sz: [5,18],  op: [.03,.10] },
      sunset: { count: 16, color: "rgba(249,115,22,",  speed: .3,  sz: [6,20],  op: [.04,.11] },
      forest: { count: 24, color: "rgba(5,150,105,",   speed: .22, sz: [4,12],  op: [.03,.09] },
      neon:   { count: 30, color: "rgba(168,85,247,",  speed: .45, sz: [2,8],   op: [.05,.22] },
    };
    const c = cfgs[theme] || cfgs.dark;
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
    const fn = e => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIdx(i => Math.min(i + 1, items.length - 1));
      if (e.key === "ArrowLeft")  setIdx(i => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [items.length, onClose]);
  if (!item) return null;
  return (
    <div className="lightbox-overlay" onClick={onClose}>
      <button className="lightbox-close" onClick={onClose}>
        <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
      </button>
      {idx > 0 && (
        <button className="lightbox-nav lightbox-nav--prev" onClick={e => { e.stopPropagation(); setIdx(i => i - 1); }}>
          <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
      )}
      <div onClick={e => e.stopPropagation()}>
        {item.type === "IMAGE"
          ? <img className="lightbox-img" src={item.mediaUrl} alt="" />
          : <video className="lightbox-video" src={item.mediaUrl} controls autoPlay />}
      </div>
      {idx < items.length - 1 && (
        <button className="lightbox-nav lightbox-nav--next" onClick={e => { e.stopPropagation(); setIdx(i => i + 1); }}>
          <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </button>
      )}
      <span className="lightbox-counter">{idx + 1} / {items.length}</span>
    </div>
  );
}

/* ── INPUT EMOJI PICKER ── */
const ALL_EMOJIS = ["😀","😂","😍","😎","😭","😤","🥰","😴","🤔","😱","👍","👎","❤️","🔥","🎉","✅","💯","🙏","👏","💪","🌟","😅","🤣","😊","🥳","😜","🤩","😇","😏","🙄","💀","🤯","🫡","😬","🤗","😆","🫶","🥹","😋","🤭"];
function InputEmojiPicker({ onSelect, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [onClose]);
  return (
    <div ref={ref} className="emoji-picker">
      <p className="emoji-picker-label">Emoji</p>
      <div className="emoji-grid">
        {ALL_EMOJIS.map(e => (
          <button key={e} className="emoji-btn-item" onClick={() => onSelect(e)}>{e}</button>
        ))}
      </div>
    </div>
  );
}

/* ── AVATAR ── */
const PALETTE = ["#4f6ef7","#2563EB","#059669","#DC2626","#D97706","#DB2777","#0891B2","#65A30D"];
function Avatar({ src, name, size = 40, online = false }) {
  const bg  = PALETTE[(name?.charCodeAt(0) || 0) % PALETTE.length];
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
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
        <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
      </svg>
    </div>
  );
}

/* ── DELIVERY ICON ── */
function DeliveryIcon({ status, color }) {
  if (status === "sending")   return <span className="sending-label">Sending…</span>;
  if (status === "sent")      return <span className="delivery-icon" title="Sent"><svg width="13" height="13" fill="none" stroke={color || "#9CA3AF"} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg></span>;
  if (status === "delivered") return <span className="delivery-icon" title="Delivered"><svg width="18" height="13" fill="none" stroke="#4f6ef7" viewBox="0 0 30 22"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M1 12l5 5L16 6" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 12l5 5L27 6" /></svg></span>;
  return null;
}

/* ── AUTH SCREEN ── */
function AuthScreen({ onLogin, onRegister, authLoading, authError }) {
  const [tab,      setTab]    = useState("login");
  const [username, setUser]   = useState("");
  const [password, setPass]   = useState("");
  const [confirm,  setConf]   = useState("");
  const [avatar,   setAvatar] = useState(null);
  const [success,  setSuccess] = useState("");
  const fileRef = useRef();

  const canSubmit = username.trim().length >= 3 && password.length >= 6
    && (tab === "login" || password === confirm);

  const submit = async () => {
    if (!canSubmit) return;
    if (tab === "login") {
      onLogin(username.trim(), password);
    } else {
      const ok = await onRegister(username.trim(), password, avatar);
      if (ok) {
        setSuccess(`Account "${username.trim()}" created! Please sign in.`);
        setTab("login");
        setPass("");
        setConf("");
        setAvatar(null);
      }
    }
  };

  return (
    <div className="join-screen">
      <div className="join-card" style={{ width: 440 }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="19" height="19" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 17, color: "var(--text-primary)" }}>smoshi chat</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Real-time • Secure • JWT-authenticated</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", borderBottom: "1px solid var(--border-light)", marginBottom: 22 }}>
          {["login","register"].map(t => (
            <button key={t} onClick={() => { setTab(t); setConf(""); setSuccess(""); }}
              style={{ flex: 1, padding: "9px 0", border: "none", background: "transparent", fontWeight: tab === t ? 700 : 500, fontSize: 13, color: tab === t ? "var(--accent)" : "var(--text-secondary)", borderBottom: `2.5px solid ${tab === t ? "var(--accent)" : "transparent"}`, cursor: "pointer", fontFamily: "inherit", textTransform: "capitalize", transition: "all .15s" }}>
              {t === "login" ? "Sign In" : "Create Account"}
            </button>
          ))}
        </div>

        {/* Avatar (register only) */}
        {tab === "register" && (
          <div className="join-avatar-row">
            <div className="join-avatar-circle" onClick={() => fileRef.current.click()}>
              {avatar
                ? <img src={avatar} alt="p" />
                : <svg width="26" height="26" fill="none" stroke="var(--text-muted)" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
              onChange={e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = ev => setAvatar(ev.target.result); r.readAsDataURL(f); }} />
            <div className="join-avatar-info">
              <p>Profile Photo</p>
              <p>Optional — click to upload</p>
              {avatar && <button className="join-remove-photo" onClick={() => setAvatar(null)}>Remove</button>}
            </div>
          </div>
        )}

        <label className="join-label">Username</label>
        <input className="join-input" placeholder="e.g. alice" value={username} onChange={e => setUser(e.target.value)} onKeyDown={e => e.key === "Enter" && submit()} style={{ marginBottom: 12 }} />

        <label className="join-label" style={{ marginTop: 4 }}>Password</label>
        <input className="join-input" type="password" placeholder="Min. 6 characters" value={password} onChange={e => setPass(e.target.value)} onKeyDown={e => e.key === "Enter" && submit()} />

        {tab === "register" && (
          <>
            <label className="join-label" style={{ marginTop: 12 }}>Confirm Password</label>
            <input className="join-input" type="password" placeholder="Re-enter password" value={confirm} onChange={e => setConf(e.target.value)} onKeyDown={e => e.key === "Enter" && submit()} />
          </>
        )}

        {success && (
          <div style={{ marginTop: 12, padding: "9px 13px", borderRadius: 10, background: "rgba(34,197,94,.1)", border: "1px solid rgba(34,197,94,.25)", color: "#22c55e", fontSize: 12.5, fontWeight: 600 }}>
            ✅ {success}
          </div>
        )}

        {authError && (
          <div style={{ marginTop: 12, padding: "9px 13px", borderRadius: 10, background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.25)", color: "#ef4444", fontSize: 12.5, fontWeight: 600 }}>
            {authError}
          </div>
        )}

        <button className="join-btn" disabled={!canSubmit || authLoading} onClick={submit} style={{ marginTop: 18 }}>
          {authLoading ? "Please wait…" : tab === "login" ? "Sign In →" : "Create Account →"}
        </button>

        <p className="join-footer">
          {tab === "login" ? "No account? Switch to Create Account above." : "Already have an account? Switch to Sign In above."}
        </p>
      </div>
    </div>
  );
}

/* ── PROFILE MODAL ── */
function ProfileModal({ me, members, messages, connected, onClose, onUpdateAvatar }) {
  const myMsgs  = messages.filter(m => m.sender === me?.username && m.type === "CHAT");
  const allMedia = messages.filter(m => m.type === "IMAGE" || m.type === "VIDEO");
  const fileRef  = useRef();
  const [lightbox, setLightbox] = useState(null);
  return (
    <div className="profile-overlay" onClick={onClose}>
      <div className="profile-card" onClick={e => e.stopPropagation()}>
        <div className="profile-banner">
          <div className="profile-banner-orb1" />
          <div className="profile-banner-orb2" />
          <div className="profile-banner-orb3" />
          <button className="profile-banner-close" onClick={onClose}>
            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="profile-body">
          <div className="profile-avatar-outer">
            <div className="profile-avatar-img" onClick={() => fileRef.current.click()}>
              {me?.avatar
                ? <img src={me.avatar} alt="me" />
                : <div className="profile-avatar-initials">{me?.username?.charAt(0).toUpperCase()}</div>}
            </div>
            <div className="profile-avatar-edit-badge" onClick={() => fileRef.current.click()}>
              <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15.232 5.232l3.536 3.536M9 13l6.5-6.5a2 2 0 012.828 2.828L11.828 15.828a2 2 0 01-2.828 0L9 13zm-2 6h10" /></svg>
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
              onChange={e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = ev => onUpdateAvatar(ev.target.result); r.readAsDataURL(f); }} />
          </div>
          <div className="profile-name-row">
            <h2 className="profile-display-name">{me?.username}</h2>
            <div className={`profile-status-pill profile-status-pill--${connected ? "online" : "offline"}`}>
              <span className={`status-dot status-dot--${connected ? "online" : "error"}`} />
              {connected ? "Online" : "Offline"}
            </div>
          </div>
          <p className="profile-role-text">Member of Public Channel</p>
          <div className="profile-stats-row">
            {[{ label: "My Msgs", value: myMsgs.length }, { label: "Media", value: allMedia.length }, { label: "Members", value: members.length }].map(s => (
              <div key={s.label} className="profile-stat-card">
                <p className="profile-stat-num">{s.value}</p>
                <p className="profile-stat-label">{s.label}</p>
              </div>
            ))}
          </div>
          {allMedia.length > 0 && (
            <>
              <div className="profile-divider" />
              <div className="profile-media-head"><span className="profile-media-title">Shared Media ({allMedia.length})</span></div>
              <div className="profile-media-grid">
                {allMedia.map((m, i) => (
                  <div key={i} className="profile-media-thumb" onClick={() => setLightbox(i)}>
                    {m.type === "IMAGE" ? <img src={m.mediaUrl} alt="" /> : <video src={m.mediaUrl} />}
                    <div className="profile-media-thumb-overlay">
                      <svg width="22" height="22" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          <button className="profile-done-btn" onClick={onClose}>Close Profile</button>
        </div>
      </div>
      {lightbox !== null && <Lightbox items={allMedia} startIndex={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}

/* ── MEDIA GALLERY ── */
function MediaGallery({ messages, onClose }) {
  const media = messages.filter(m => m.type === "IMAGE" || m.type === "VIDEO");
  const [lb, setLb] = useState(null);
  return (
    <div className="media-gallery">
      <div className="media-gallery-header">
        <button className="media-back-btn" onClick={onClose}>
          <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="media-gallery-title">Shared Media ({media.length})</h2>
      </div>
      {media.length === 0
        ? <div className="media-gallery-empty">
            <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            <span>No media shared yet</span>
          </div>
        : <>
            <div className="media-gallery-grid">
              {media.map((m, i) => (
                <div key={i} className="media-thumb" onClick={() => setLb(i)}>
                  {m.type === "IMAGE" ? <img src={m.mediaUrl} alt="" /> : <video src={m.mediaUrl} />}
                  <div className="media-thumb-sender">{m.sender}</div>
                </div>
              ))}
            </div>
            {lb !== null && <Lightbox items={media} startIndex={lb} onClose={() => setLb(null)} />}
          </>}
    </div>
  );
}

/* ── SETTINGS ── */
const DEFAULT_SETTINGS = { theme: "dark", compact: false, fontSize: 13, enterToSend: true, showTimestamps: true, showAvatars: true };

function SettingsPanel({ settings, onChange, onClearHistory, onClose }) {
  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-card" onClick={e => e.stopPropagation()}>
        <div className="settings-header">
          <h2>⚙️ Settings</h2>
          <button className="settings-close-btn" onClick={onClose}>
            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="settings-body">
          <div className="settings-section">
            <p className="settings-section-title">Appearance</p>
            <div className="setting-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
              <div><div className="setting-label">Theme</div><div className="setting-sub">Pick your colour scheme</div></div>
              <div className="theme-grid">
                {Object.entries(THEME_META).map(([key, meta]) => (
                  <div key={key} className={`theme-swatch${settings.theme === key ? " active" : ""}`} onClick={() => onChange("theme", key)}>
                    <div className="theme-swatch-dot" style={{ background: meta.dot }} />
                    <span className="theme-swatch-label">{meta.label}</span>
                    <div className="theme-swatch-check">
                      <svg width="9" height="9" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="setting-row">
              <div><div className="setting-label">Compact mode</div><div className="setting-sub">Reduce spacing</div></div>
              <label className="toggle"><input type="checkbox" checked={settings.compact} onChange={e => onChange("compact", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label>
            </div>
            <div className="setting-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
              <div><div className="setting-label">Font size: {settings.fontSize}px</div><div className="setting-sub">Adjust message text size</div></div>
              <input type="range" min={11} max={18} step={1} value={settings.fontSize} onChange={e => onChange("fontSize", Number(e.target.value))} className="font-slider" style={{ width: "100%" }} />
            </div>
          </div>
          <div className="settings-section">
            <p className="settings-section-title">Chat</p>
            <div className="setting-row"><div><div className="setting-label">Enter to send</div><div className="setting-sub">Shift+Enter for newline</div></div><label className="toggle"><input type="checkbox" checked={settings.enterToSend} onChange={e => onChange("enterToSend", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label></div>
            <div className="setting-row"><div><div className="setting-label">Show timestamps</div></div><label className="toggle"><input type="checkbox" checked={settings.showTimestamps} onChange={e => onChange("showTimestamps", e.target.checked)} /><div className="toggle-track" /><div className="toggle-thumb" /></label></div>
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

/* ── NAV ITEMS ── */
const NAV_ITEMS = [
  { id: "Chat",     label: "Chat",     icon: <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg> },
  { id: "Profile",  label: "Profile",  icon: <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> },
  { id: "Settings", label: "Settings", icon: <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><circle cx="12" cy="12" r="3" strokeWidth={1.8} /></svg> },
];

/* ═══════════════════════════════════════════════════════════
   MAIN CHAT COMPONENT
═══════════════════════════════════════════════════════════ */
export default function Chat() {
  const { auth, login, register, logout, authLoading, authError } = useAuth();

  const [localAvatar, setLocalAvatar] = useState(null);
  const me = auth ? { ...auth, avatar: localAvatar ?? auth.avatar } : null;

  const [connected,    setConnected]    = useState(false);
  const [messages,     setMessages]     = useState([]);
  const [members,      setMembers]      = useState([]);
  const [input,        setInput]        = useState("");
  const [settings,     setSettings]     = useState(DEFAULT_SETTINGS);
  const [showInputEmoji, setShowInputEmoji] = useState(false);
  const [showMedia,    setShowMedia]    = useState(false);
  const [showProfile,  setShowProfile]  = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeNav,    setActiveNav]    = useState("Chat");
  const [themeFlash,   setThemeFlash]   = useState(false);

  const chunkBuffer  = useRef({});
  const clientRef    = useRef(null);
  const endRef       = useRef(null);
  const fileInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const msgIdRef     = useRef(0);
  const sentChunkIds = useRef(new Set());

  const T = THEMES[settings.theme] || THEMES.dark;

  const changeSetting = useCallback((key, val) => {
    if (key === "theme") { setThemeFlash(true); setTimeout(() => setThemeFlash(false), 600); }
    setSettings(prev => ({ ...prev, [key]: val }));
  }, []);

  /* ── WebSocket lifecycle ── */
  useEffect(() => {
    if (!auth?.token) return;

    const client = new Client({
      webSocketFactory: () => new SockJS("http://localhost:8080/ws"),
      reconnectDelay: 3000,
      connectHeaders: { Authorization: `Bearer ${auth.token}` },

      onConnect: () => {
        setConnected(true);

        client.subscribe("/topic/channel1", frame => {
          const body = JSON.parse(frame.body);

          /* ── CHUNK assembly ── */
          if (body.type === "CHUNK") {
            const { chunkId, chunkIndex, chunkTotal, data, sender, senderAvatar, mediaType, fileName, fileSize } = body;
            const isOwn = sentChunkIds.current.has(chunkId);
            if (!chunkBuffer.current[chunkId])
              chunkBuffer.current[chunkId] = { parts: new Array(chunkTotal), receivedCount: 0, total: chunkTotal, sender, senderAvatar, mediaType, fileName, fileSize };
            const buf = chunkBuffer.current[chunkId];
            if (buf.parts[chunkIndex] === undefined) { buf.parts[chunkIndex] = data; buf.receivedCount++; }
            if (buf.receivedCount === buf.total) {
              const full = buf.parts.join("");
              const mt   = buf.mediaType === "image" ? "IMAGE" : buf.mediaType === "video" ? "VIDEO" : "FILE";
              setMessages(prev => {
                const pi = prev.findIndex(m => m._chunkId === chunkId);
                const lr = pi >= 0 ? prev[pi]._localRef : `chunk-${chunkId}`;
                const a  = { _id: pi >= 0 ? prev[pi]._id : ++msgIdRef.current, _chunkId: chunkId, _localRef: lr, sender: buf.sender, senderAvatar: buf.senderAvatar, type: mt, mediaUrl: full, fileName: buf.fileName, fileSize: buf.fileSize, timestamp: nowTime(), deliveryStatus: buf.sender === me?.username ? "sent" : undefined };
                if (pi >= 0) { const u = [...prev]; u[pi] = a; return u; }
                if (!isOwn) return [...prev, a];
                return prev;
              });
              delete chunkBuffer.current[chunkId]; sentChunkIds.current.delete(chunkId);
            }
            return;
          }

          /* ── Skip own chat echo ── */
          if (body.type === "CHAT" && body.sender === me?.username) return;

          const nm = { ...body, _id: ++msgIdRef.current, _localRef: `in-${Date.now()}-${Math.random()}`, timestamp: body.timestamp || nowTime() };
          setMessages(prev => [...prev, nm]);

          if (body.type === "JOIN")  setMembers(prev => prev.find(m => m.name === body.sender) ? prev : [...prev, { name: body.sender, avatar: body.senderAvatar, online: true }]);
          if (body.type === "LEAVE") setMembers(prev => prev.map(m => m.name === body.sender ? { ...m, online: false } : m));
        });

        /* Announce join */
        client.publish({ destination: "/app/chat", body: JSON.stringify({ senderAvatar: me.avatar, content: "joined the chat", type: "JOIN" }) });
        setMembers(prev => prev.find(m => m.name === me.username) ? prev : [...prev, { name: me.username, avatar: me.avatar, online: true }]);
      },

      onDisconnect: () => {
        setConnected(false);
        setMembers(prev => prev.map(m => ({ ...m, online: false })));
      },

      onStompError: frame => {
        const msg = frame.headers?.["message"] || "";
        if (msg.toLowerCase().includes("jwt") || msg.toLowerCase().includes("expired")) logout();
      },
    });

    client.activate();
    clientRef.current = client;

    return () => {
      try { client.publish({ destination: "/app/chat", body: JSON.stringify({ type: "LEAVE" }) }); } catch (_) {}
      client.deactivate();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.token]);

  /* Mark delivered when others come online */
  useEffect(() => {
    if (members.filter(m => m.online && m.name !== me?.username).length > 0)
      setMessages(prev => prev.map(m => m.sender === me?.username && m.deliveryStatus === "sent" ? { ...m, deliveryStatus: "delivered" } : m));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  /* ── Send text ── */
  const sendMsg = () => {
    if (!clientRef.current?.connected || !input.trim()) return;
    const id = ++msgIdRef.current;
    const lr = `msg-${id}-${Date.now()}`;
    const ts = nowTime();
    clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify({ senderAvatar: me.avatar, content: input, type: "CHAT", timestamp: ts }) });
    setMessages(prev => [...prev, { sender: me.username, senderAvatar: me.avatar, content: input, type: "CHAT", timestamp: ts, _id: id, _localRef: lr, deliveryStatus: "sent" }]);
    setInput("");
  };

  /* ── Send file / media ── */
  const handleFileInput = (e, kind) => {
    const file = e.target.files[0]; if (!file) return;
    const isImg = file.type.startsWith("image/");
    const isVid = file.type.startsWith("video/");
    if (kind === "media" && !isImg && !isVid) return;
    if (kind === "file"  && (isImg || isVid)) return;
    const mt = isImg ? "image" : isVid ? "video" : "file";
    const id = ++msgIdRef.current;
    const lr = `media-${id}-${Date.now()}`;
    const ts = nowTime();
    const reader = new FileReader();
    reader.onload = ev => {
      const du  = ev.target.result;
      const cid = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sentChunkIds.current.add(cid);
      setMessages(prev => [...prev, { _id: id, _chunkId: cid, _localRef: lr, sender: me.username, senderAvatar: me.avatar, type: isImg ? "IMAGE" : isVid ? "VIDEO" : "FILE", mediaUrl: du, fileName: file.name, fileSize: fmtSize(file.size), timestamp: ts, deliveryStatus: "sending" }]);
      (async () => {
        const total = Math.ceil(du.length / CHUNK_SIZE);
        for (let i = 0; i < total; i++) {
          await new Promise(r => setTimeout(r, 30));
          clientRef.current.publish({ destination: "/app/chat", body: JSON.stringify({ type: "CHUNK", chunkId: cid, chunkIndex: i, chunkTotal: total, mediaType: mt, data: du.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE), senderAvatar: me.avatar, fileName: file.name, fileSize: fmtSize(file.size) }) });
        }
        setTimeout(() => setMessages(prev => prev.map(m => m._id === id && m.deliveryStatus === "sending" ? { ...m, deliveryStatus: "sent" } : m)), 300);
      })();
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleNav = id => {
    setActiveNav(id);
    if (id === "Profile")  setShowProfile(true);
    if (id === "Settings") setShowSettings(true);
  };

  /* ── NOT AUTHENTICATED ── */
  if (!auth) {
    return (
      <>
        <ThemeBackground theme={settings.theme} />
        <AuthScreen onLogin={login} onRegister={register} authLoading={authLoading} authError={authError} />
      </>
    );
  }

  const sp = settings.compact ? 6 : 14;

  /* ── MAIN UI ── */
  return (
    <div className={`app-root${themeFlash ? " theme-flash" : ""}`} data-theme={settings.theme} style={{ background: T.appBg }}>
      <ThemeBackground theme={settings.theme} />

      {/* SIDEBAR */}
      <div className="sidebar" style={{ background: T.nav, borderRightColor: T.border }}>
        <div className="sidebar-logo">
          <svg width="19" height="19" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
        </div>
        <div className="sidebar-nav">
          {NAV_ITEMS.map(nav => {
            const active = activeNav === nav.id;
            return (
              <button key={nav.id} onClick={() => handleNav(nav.id)} className={`nav-btn${active ? " active" : ""}`} style={{ background: active ? T.navActiveBg : "transparent", borderLeft: `3px solid ${active ? T.activeBorder : "transparent"}` }}>
                <span style={{ color: active ? T.navActive : T.navIcon }}>{nav.icon}</span>
                <span className="nav-btn-label" style={{ color: active ? T.navActive : T.navIcon }}>{nav.label}</span>
              </button>
            );
          })}
        </div>
        <div className="sidebar-spacer" />
        <div className="theme-dots">
          {Object.entries(THEME_META).map(([key, meta]) => (
            <button key={key} onClick={() => changeSetting("theme", key)} className={`theme-dot${settings.theme === key ? " active" : ""}`} style={{ background: meta.dot }} />
          ))}
        </div>
        <button className="sidebar-icon-btn sidebar-icon-btn--logout" title="Sign out"
          onClick={() => { logout(); setMessages([]); setMembers([]); setConnected(false); }}>
          <svg width="19" height="19" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
        </button>
      </div>

      {/* MEMBERS LIST */}
      <div className="members-list" style={{ background: T.list, borderRightColor: T.border }}>
        <div className="members-header" style={{ borderBottomColor: T.border }}>
          <h3 style={{ color: T.textPrimary }}>Messages</h3>
        </div>
        {members.filter(m => m.online).length > 0 && (
          <div className="online-strip" style={{ borderBottomColor: T.border }}>
            <p className="online-strip-label" style={{ color: T.textSecondary }}>Online — {members.filter(m => m.online).length}</p>
            <div className="online-avatars">
              {members.filter(m => m.online).map((m, i) => (
                <div key={i} className="online-avatar-item">
                  <Avatar name={m.name} src={m.avatar} size={32} online />
                  <span className="online-avatar-name" style={{ color: T.textSecondary }}>{m.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="members-scroll">
          <div className="channel-item" style={{ background: T.activeItem, borderLeftColor: T.activeBorder }}>
            <div className="channel-icon">
              <svg width="22" height="22" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </div>
            <div className="channel-meta">
              <div className="channel-meta-row">
                <span className="channel-name" style={{ color: T.textPrimary }}>Public Channel</span>
                <span className="channel-time" style={{ color: T.textSecondary }}>{messages.length > 0 ? messages[messages.length - 1].timestamp || "" : ""}</span>
              </div>
              <p className="channel-preview" style={{ color: T.textSecondary }}>
                {messages.length > 0
                  ? `${messages[messages.length - 1].sender}: ${messages[messages.length - 1].type === "IMAGE" ? "📷 photo" : messages[messages.length - 1].type === "VIDEO" ? "🎥 video" : messages[messages.length - 1].type === "FILE" ? "📎 file" : messages[messages.length - 1].content?.substring(0, 24) || ""}`
                  : "No messages yet"}
              </p>
            </div>
          </div>
          {members.map((m, i) => (
            <div key={i} className="member-item"
              onMouseEnter={e => e.currentTarget.style.background = T.hover}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <Avatar name={m.name} src={m.avatar} size={46} online={m.online} />
              <div className="member-meta">
                <div className="member-name-row">
                  <span className="member-name" style={{ color: T.textPrimary }}>{m.name}{m.name === me?.username ? " (you)" : ""}</span>
                  {m.online && <span className="member-online-badge">now</span>}
                </div>
                <p className="member-status" style={{ color: m.online ? "#22C55E" : T.textSecondary }}>{m.online ? "Active now" : "Offline"}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CHAT AREA */}
      <div className="chat-area" style={{ background: T.chat }}>
        {/* Topbar */}
        <div className="chat-topbar" style={{ background: T.header, borderBottomColor: T.border }}>
          <div className="topbar-channel-icon">
            <svg width="18" height="18" fill="none" stroke="#fff" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </div>
          <div>
            <p className="topbar-channel-name" style={{ color: T.textPrimary }}>Public Channel</p>
            <p className="topbar-channel-status" style={{ color: T.textSecondary }}>
              <span className={`status-dot status-dot--${connected ? "online" : "offline"}`} />
              {connected ? `${members.filter(m => m.online).length} online` : "Disconnected"}
            </p>
          </div>
          <div className="topbar-spacer" />
          <button className="topbar-icon-btn" title="Shared Media" onClick={() => setShowMedia(true)} style={{ color: T.textSecondary }}>
            <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          </button>
          <div className={`connection-badge connection-badge--${connected ? "online" : "offline"}`}>
            <span className={`status-dot status-dot--${connected ? "online" : "error"}`} />
            {connected ? "Online" : "Offline"}
          </div>
          <div className="topbar-avatar" onClick={() => setShowProfile(true)}>
            {me?.avatar
              ? <img src={me.avatar} alt="me" />
              : <div className="topbar-avatar-initial">{me?.username?.charAt(0).toUpperCase()}</div>}
          </div>
        </div>

        <div className="chat-tab-bar" style={{ background: T.header, borderBottomColor: T.border }}>
          <button className="tab-btn active" style={{ color: T.tabActive }}>All Messages</button>
        </div>

        {/* MESSAGES */}
        <div className="messages-scroll">
          {messages.length === 0 && (
            <div className="empty-chat" style={{ color: T.textSecondary }}>
              <svg width="56" height="56" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
              <p>No messages yet — say hi! 👋</p>
            </div>
          )}

          {messages.map((msg, idx) => {
            const isOwn = msg.sender === me?.username;

            if (msg.type === "JOIN" || msg.type === "LEAVE") return (
              <div key={idx} className="sys-msg">
                <span className="sys-msg-pill" style={{ background: T.sys, color: T.sysText }}>
                  {msg.sender} {msg.type === "JOIN" ? "joined the chat 👋" : "left the chat"}
                </span>
              </div>
            );

            return (
              <div key={msg._id || idx} className={`msg-row msg-row--${isOwn ? "own" : "other"}`} style={{ marginBottom: sp, alignItems: "flex-start" }}>
                {!isOwn && settings.showAvatars && (
                  <Avatar name={msg.sender} src={msg.senderAvatar} size={36} online={members.find(m => m.name === msg.sender)?.online} />
                )}

                <div className={`msg-col msg-col--${isOwn ? "own" : "other"}`}>
                  {!isOwn && <span className="msg-sender-name" style={{ color: T.textSecondary }}>{msg.sender}</span>}

                  <div className={["msg-bubble", `msg-bubble--${isOwn ? "own" : "other"}`, (msg.type === "IMAGE" || msg.type === "VIDEO" || msg.type === "FILE") ? "msg-bubble--media" : "", msg.deliveryStatus === "sending" ? "msg-bubble--sending" : ""].filter(Boolean).join(" ")}
                    style={{ fontSize: settings.fontSize, ...(isOwn ? { background: T.msgOwn } : { background: T.msgOther, color: T.textPrimary, border: `1px solid ${T.border}` }) }}>

                    {msg.type === "IMAGE" && msg.mediaUrl && (
                      <img src={msg.mediaUrl} alt="shared" onClick={() => window.open(msg.mediaUrl, "_blank")} style={{ cursor: "pointer" }} />
                    )}
                    {msg.type === "VIDEO" && msg.mediaUrl && (
                      <video src={msg.mediaUrl} controls />
                    )}
                    {msg.type === "FILE" && msg.mediaUrl && (
                      <a href={msg.mediaUrl} download={msg.fileName} className={`file-attachment file-attachment--${isOwn ? "own" : "other"}`}>
                        <FileIcon name={msg.fileName} isOwn={isOwn} />
                        <div className="file-info">
                          <div className="file-name" style={{ color: isOwn ? "#fff" : T.textPrimary }}>{msg.fileName}</div>
                          <div className="file-size">{msg.fileSize}</div>
                        </div>
                      </a>
                    )}
                    {msg.content && (
                      <span style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", display: (msg.type !== "CHAT") ? "block" : "inline", padding: msg.type !== "CHAT" ? "4px 6px 2px" : 0 }}>
                        {msg.content}
                      </span>
                    )}
                  </div>

                  {settings.showTimestamps && (
                    <div className="msg-meta">
                      <span className="msg-timestamp" style={{ color: T.textSecondary }}>{msg.timestamp}</span>
                      {isOwn && <DeliveryIcon status={msg.deliveryStatus} color={T.textSecondary} />}
                    </div>
                  )}
                </div>

                {isOwn && settings.showAvatars && (
                  <Avatar name={msg.sender} src={msg.senderAvatar || me?.avatar} size={36} online={true} />
                )}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* INPUT BAR */}
        <div className="input-bar" style={{ background: T.inputArea, borderTopColor: T.border }}>
          <div className="input-inner" style={{ background: T.inputBg, borderColor: T.border }}>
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

            <input className="input-text" placeholder="Write a message…" value={input}
              style={{ color: T.textPrimary, fontSize: settings.fontSize }}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (settings.enterToSend && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMsg(); } }} />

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

            <button className="send-btn" onClick={sendMsg} disabled={!input.trim()}>
              Send
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
            </button>
          </div>
        </div>

        {showMedia && <MediaGallery messages={messages} onClose={() => setShowMedia(false)} />}
      </div>

      {showProfile && (
        <ProfileModal me={me} members={members} messages={messages} connected={connected}
          onUpdateAvatar={av => setLocalAvatar(av)}
          onClose={() => { setShowProfile(false); setActiveNav("Chat"); }} />
      )}
      {showSettings && (
        <SettingsPanel settings={settings} onChange={changeSetting} onClearHistory={() => setMessages([])}
          onClose={() => { setShowSettings(false); setActiveNav("Chat"); }} />
      )}
    </div>
  );
}