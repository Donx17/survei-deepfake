/* font dimuat tanpa memblokir tampilan awal; jika gagal/lambat, font sistem dipakai */
(() => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); })();
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const f2 = v => (v == null || isNaN(v)) ? "–" : v.toFixed(2).replace(".", ",");
const LOGO = `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 11V6a2 2 0 0 1 2-2h5M21 4h5a2 2 0 0 1 2 2v5M28 21v5a2 2 0 0 1-2 2h-5M11 28H6a2 2 0 0 1-2-2v-5"/><circle cx="16" cy="13" r="3.5"/><path d="M9.5 23c1-3.5 3.6-5 6.5-5s5.5 1.5 6.5 5"/></svg>`;
const head = extra => `<header><div class="lg">${LOGO}Survei Privasi Deepfake</div>${extra || ""}</header>`;

/* statistik */
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const vr = a => { const m = mean(a); return a.reduce((t, v) => t + (v - m) ** 2, 0) / (a.length - 1); };
const score = (r, b) => b.q.reduce((t, _, i) => t + (+r[b.k + (i + 1)] || 0), 0) / b.q.length;
function pearson(x, y) {
  const n = x.length, mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { a += (x[i] - mx) * (y[i] - my); b += (x[i] - mx) ** 2; c += (y[i] - my) ** 2; }
  return b && c ? a / Math.sqrt(b * c) : 0;
}
function alpha(rs, b) {
  const k = b.q.length; if (rs.length < 3 || k < 2) return null;
  const items = b.q.map((_, i) => rs.map(r => +r[b.k + (i + 1)] || 0));
  const tot = rs.map((_, j) => items.reduce((t, it) => t + it[j], 0)), vt = vr(tot);
  return vt ? k / (k - 1) * (1 - items.reduce((t, it) => t + vr(it), 0) / vt) : null;
}
