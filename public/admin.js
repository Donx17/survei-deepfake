let INS, rows = [], cfg = { open: true, quota: 0 }, pw = "", sample = false, tab = "ringkas", q = "", pg = 0, sel = new Set();
const PER = 15;
/* pustaka ekspor (±1 MB) dimuat hanya saat tombol unduh Excel/PDF diklik, bukan saat halaman dibuka */
const LIBS = { xl: ["https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"], pd: ["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"] }, loaded = {};
const loadJs = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Pustaka ekspor gagal dimuat. Periksa koneksi lalu coba lagi.")); document.head.appendChild(s); });
const needLib = k => loaded[k] || (loaded[k] = (async () => { for (const u of LIBS[k]) await loadJs(u); })().catch(e => { delete loaded[k]; throw e; }));
const run = async f => { try { await f(); } catch (e) { toast(e.message || "Unduhan gagal.", true); } };
const getB = k => INS.blok.find(b => b.k === k);
const pct = (rs, f) => rs.length ? Math.round(100 * rs.filter(f).length / rs.length) : 0;
const hbar = (l, v, max, txt, col) => `<div class="br"><span>${esc(l)}</span><div class="tr"><i style="left:0;width:${Math.max(0, v / max * 100)}%;${col ? "background:" + col : ""}"></i></div><b>${txt}</b></div>`;
const choice = () => INS.demografi.filter(d => d.o);
const fmtT = ts => ts ? new Date(ts).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }) : "–";
const stamp = () => new Date().toISOString().slice(0, 10);
function counts(d) { const m = {}; d.o.forEach(o => m[o] = 0); rows.forEach(r => { if (r[d.k] in m) m[r[d.k]]++; }); return Object.entries(m); }
function toast(t, bad) {
  let e = $("#toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.className = "toast"; document.body.appendChild(e); }
  e.textContent = t; e.style.background = bad ? "var(--c)" : "var(--p)"; e.style.opacity = 1;
  clearTimeout(toast.t); toast.t = setTimeout(() => e.style.opacity = 0, 3200);
}
async function api(method, body) {
  const r = await fetch("/api/responses", { method, headers: { "x-admin-password": pw, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) throw { auth: true };
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Operasi gagal.");
  return r.json();
}
function fail(e) { if (e.auth) { try { sessionStorage.removeItem("pw"); } catch {} return login("Sesi berakhir. Masuk lagi."); } toast(e.message || "Operasi gagal.", true); }

async function init() {
  try { INS = await (await fetch("/instrument.json")).json(); } catch { return $("#app").innerHTML = head() + `<div class="card empty"><h2>Instrumen tidak dapat dimuat</h2></div>`; }
  try { pw = sessionStorage.getItem("pw") || ""; } catch {}
  pw ? load() : login();
}
function login(msg) {
  $("#app").innerHTML = head() + `<div class="card login"><h2>Masuk peneliti</h2><p class="mu sm">Masukkan kata sandi yang Anda atur sebagai ADMIN_PASSWORD di Vercel.</p><div class="f"><label class="t" for="pw">Kata sandi</label><input type="password" id="pw" autocomplete="current-password"></div><div class="err" id="err">${esc(msg || "")}</div><div class="nav"><span></span><button id="go">Masuk</button></div></div>`;
  const go = () => { pw = $("#pw").value; try { sessionStorage.setItem("pw", pw); } catch {} load(); };
  $("#go").onclick = go; $("#pw").onkeydown = e => { if (e.key === "Enter") go(); };
}
async function load() {
  if (sample) { rows = makeSample(); cfg = { open: true, quota: 0 }; sel = new Set(); return draw(); }
  $("#app").innerHTML = head() + `<p class="mu">Memuat data…</p>`;
  try { const d = await api("GET"); rows = d.rows || []; cfg = d.cfg || cfg; }
  catch (e) {
    if (e.auth) { try { sessionStorage.removeItem("pw"); } catch {} return login("Kata sandi salah atau ADMIN_PASSWORD belum diatur."); }
    $("#app").innerHTML = head() + `<div class="card empty"><h2>Data belum bisa dimuat</h2><p class="mu">${esc(e.message || "")} Periksa Upstash Redis di Vercel.</p><button id="rl2">Coba lagi</button></div>`;
    return $("#rl2").onclick = load;
  }
  sel = new Set(); draw();
}
function makeSample() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return Array.from({ length: 60 }, (_, i) => {
    const z = Math.random(), r = { id: "s" + i, ts: Date.now() - Math.random() * 10 * 864e5, usia: INS.usia[0] + Math.floor(Math.random() * (INS.usia[1] - INS.usia[0] + 1)) };
    choice().forEach(d => r[d.k] = pick(d.o));
    INS.blok.forEach(b => b.q.forEach((_, j) => { const w = ["KR", "PI", "PU"].includes(b.k) ? .65 : b.k === "EF" ? -.4 : .1; r[b.k + (j + 1)] = Math.max(1, Math.min(5, Math.round(1 + 4 * (Math.abs(w) * (w < 0 ? 1 - z : z) + (1 - Math.abs(w)) * Math.random())))); }));
    return r;
  }).sort((a, b) => b.ts - a.ts);
}
function analyze() {
  const dv = getB(INS.dv), y = rows.map(r => score(r, dv));
  const vars = INS.blok.map(b => {
    const s = rows.map(r => score(r, b));
    return { b, mean: rows.length ? mean(s) : null, sd: rows.length > 1 ? Math.sqrt(vr(s)) : null, alpha: alpha(rows, b), r: b.k === dv.k || rows.length < 5 ? null : pearson(s, y) };
  });
  return { n: rows.length, y, vars };
}

/* ---------- Tampilan ---------- */
function draw() {
  const n = rows.length;
  let h = head(`<div style="display:flex;gap:8px"><button class="g sm" id="rl">Muat ulang</button><button class="g sm" id="smp">${sample ? "Data asli" : "Contoh data"}</button><button class="g sm" id="out">Keluar</button></div>`);
  h += `<h1 style="font-size:1.7rem;margin:0 0 4px">Dasbor peneliti</h1><p class="mu sm" style="margin:0 0 14px">${n} responden${sample ? " (data simulasi)" : ""}${!sample && !cfg.open ? " · survei sedang ditutup" : ""}</p>`;
  if (sample) h += `<div class="warn">Ini data simulasi untuk pratinjau. Tidak disimpan, dan penghapusan dinonaktifkan.</div>`;
  h += `<div class="row"><div class="tabs">${[["ringkas", "Ringkasan"], ["data", "Data responden"], ["atur", "Pengaturan"]].map(([k, t]) => `<button data-t="${k}" class="${tab === k ? "on" : ""}">${t}</button>`).join("")}</div><div class="dls"><span class="mu sm">Unduh:</span>${[["xl", "Excel"], ["cs", "CSV"], ["pd", "PDF"], ["js", "JSON"]].map(([i, t]) => `<button class="g sm" id="${i}"${n ? "" : " disabled"}>${t}</button>`).join("")}</div></div>`;
  h += tab === "ringkas" ? viewRingkas() : tab === "data" ? viewData() : viewAtur();
  $("#app").innerHTML = h;
  $("#rl").onclick = load; $("#smp").onclick = () => { sample = !sample; load(); };
  $("#out").onclick = () => { try { sessionStorage.removeItem("pw"); } catch {} pw = ""; sample = false; login(); };
  document.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tab = b.dataset.t; draw(); });
  if (n) { $("#xl").onclick = () => run(toExcel); $("#cs").onclick = () => run(toCsv); $("#pd").onclick = () => run(toPdf); $("#js").onclick = () => run(toJson); }
  if (tab === "data") bindData(); if (tab === "atur") bindAtur();
}

function viewRingkas() {
  const A = analyze(), n = A.n, dvb = getB(INS.dv), kr = n ? mean(A.y) : 0;
  const luar = pct(rows, r => INS.luar_jawa.includes(r.daerah)), korban = pct(rows, r => String(r.penyalahgunaan || "").startsWith("Ya"));
  const lv = [["Rendah", A.y.filter(v => v < 2.5).length, "var(--t)"], ["Sedang", A.y.filter(v => v >= 2.5 && v < 3.5).length, "var(--w)"], ["Tinggi", A.y.filter(v => v >= 3.5).length, "var(--c)"]];
  const prog = Math.min(1, n / INS.target), C = 2 * Math.PI * 42;
  let h = `<div class="kp"><div class="card ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--s2)" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="var(--p)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C * prog} ${C}"/></svg><div><div class="big">${n}</div><div class="mu sm">dari target ${INS.target} responden</div></div></div>
  <div class="card"><div class="mu sm">Rata-rata persepsi kerentanan</div><div class="big">${n ? f2(kr) : "–"}<span class="mu sm"> / 5</span></div></div>
  <div class="card"><div class="mu sm">Tinggal di luar Pulau Jawa (target 25%)</div><div class="big" style="color:${luar >= 25 ? "var(--t)" : "var(--w)"}">${luar}%</div></div>
  <div class="card"><div class="mu sm">Pernah mengalami atau mengenal korban</div><div class="big">${korban}%</div></div></div>`;
  if (!n) return h + `<div class="card empty" style="margin-top:14px"><h2>Belum ada responden</h2><p class="mu">Bagikan tautan survei, lalu grafik akan muncul di sini. Klik Contoh data untuk pratinjau.</p></div>`;
  const cors = A.vars.filter(v => v.r != null).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  const days = {}; rows.forEach(r => { if (r.ts) { const k = new Date(r.ts).toISOString().slice(0, 10); days[k] = (days[k] || 0) + 1; } });
  const dk = Object.keys(days).sort().slice(-14), dmax = Math.max(1, ...dk.map(k => days[k]));
  return h + `<div class="g2"><div class="card"><h3>Hubungan tiap faktor dengan kerentanan</h3><p class="mu sm" style="margin-top:-6px">Korelasi Pearson (r), diurutkan dari yang terkuat.</p>${n < 5 ? `<p class="mu sm">Butuh minimal 5 responden.</p>` : cors.map(c => `<div class="br"><span>${esc(c.b.t)}</span><div class="tr dv"><i style="left:${c.r >= 0 ? 50 : 50 + c.r * 50}%;width:${Math.abs(c.r) * 50}%;background:${c.r >= 0 ? "var(--p)" : "var(--c)"}"></i></div><b>${f2(c.r)}</b></div>`).join("")}<p class="mu sm" style="margin-bottom:0">Gambaran awal. Uji akhir (regresi atau SEM) dijalankan pada data unduhan.</p></div>
  <div class="card"><h3>Tingkat persepsi kerentanan</h3><div class="stk">${lv.map(l => l[1] ? `<div style="flex:${l[1]};background:${l[2]}">${Math.round(100 * l[1] / n)}%</div>` : "").join("")}</div><div class="lg2">${lv.map(l => `<span><em style="background:${l[2]}"></em>${l[0]} (${l[1]})</span>`).join("")}</div><h3 style="margin-top:22px">Responden per hari</h3>${dk.map(k => hbar(k, days[k], dmax, days[k])).join("") || `<p class="mu sm">Belum ada data waktu.</p>`}</div></div>
  <div class="card" style="margin-top:14px"><h3>Ringkasan variabel</h3><div class="tbl"><table><tr><th>Variabel</th><th class="n">Butir</th><th class="n">Rata-rata</th><th class="n">SD</th><th class="n">Cronbach α</th></tr>${A.vars.map(v => `<tr><td>${esc(v.b.t)}${v.b.k === dvb.k ? " (variabel terikat)" : ""}</td><td class="n">${v.b.q.length}</td><td class="n">${f2(v.mean)}</td><td class="n">${f2(v.sd)}</td><td class="n ${v.alpha == null ? "" : v.alpha >= .7 ? "ok" : "bad"}">${f2(v.alpha)}</td></tr>`).join("")}</table></div><p class="mu sm" style="margin-bottom:0">α di atas 0,70 umumnya dianggap reliabel. Nilainya stabil jika responden sudah cukup banyak.</p></div>
  <div class="g2">${choice().map(d => `<div class="card"><h3>${esc(d.t)}</h3>${counts(d).map(([l, c]) => hbar(l, c, n, Math.round(100 * c / n) + "%")).join("")}</div>`).join("")}</div>`;
}

function filtered() { const t = q.trim().toLowerCase(); return t ? rows.filter(r => [r.usia, r.gender, r.daerah, r.status, r.durasi, r.kanal, r.penyalahgunaan].join(" ").toLowerCase().includes(t)) : rows; }
function viewData() {
  return `<div class="card"><div class="row" style="margin:0 0 10px"><input type="text" id="q" placeholder="Cari gender, daerah, status…" value="${esc(q)}" style="max-width:320px;margin:0" aria-label="Cari"><button class="dg sm" id="dsel">Hapus terpilih (<span id="nsel">${sel.size}</span>)</button></div><div class="tbl" id="tb"></div></div>`;
}
function bindData() {
  $("#q").oninput = e => { q = e.target.value; pg = 0; tbl(); };
  $("#dsel").onclick = () => del([...sel]);
  tbl();
}
function tbl() {
  const f = filtered(), pages = Math.max(1, Math.ceil(f.length / PER)); pg = Math.min(pg, pages - 1);
  const s = f.slice(pg * PER, pg * PER + PER), dvb = getB(INS.dv);
  $("#tb").innerHTML = `<table><tr><th><input type="checkbox" id="all" aria-label="Pilih halaman ini"></th><th>Waktu</th><th class="n">Usia</th><th>Gender</th><th>Daerah</th><th class="n">${esc(dvb.k)}</th><th></th></tr>` +
    (s.length ? s.map(r => `<tr><td><input type="checkbox" class="ck" data-id="${esc(r.id)}"${sel.has(r.id) ? " checked" : ""}></td><td>${fmtT(r.ts)}</td><td class="n">${esc(r.usia ?? "")}</td><td>${esc(r.gender ?? "")}</td><td>${esc(r.daerah ?? "")}</td><td class="n">${f2(score(r, dvb))}</td><td><button class="dg sm" data-del="${esc(r.id)}">Hapus</button></td></tr>`).join("") : `<tr><td colspan="7" class="mu">Tidak ada data.</td></tr>`) +
    `</table><div class="row" style="margin:12px 0 0"><span class="mu sm">${f.length} data · halaman ${pg + 1} dari ${pages}</span><div style="display:flex;gap:8px"><button class="g sm" id="pv"${pg ? "" : " disabled"}>Sebelumnya</button><button class="g sm" id="nxp"${pg < pages - 1 ? "" : " disabled"}>Berikutnya</button></div></div>`;
  const cnt = () => { $("#nsel").textContent = sel.size; $("#all").checked = s.length > 0 && s.every(r => sel.has(r.id)); };
  cnt();
  $("#all").onchange = e => { s.forEach(r => e.target.checked ? sel.add(r.id) : sel.delete(r.id)); tbl(); };
  document.querySelectorAll(".ck").forEach(c => c.onchange = () => { c.checked ? sel.add(c.dataset.id) : sel.delete(c.dataset.id); cnt(); });
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => del([b.dataset.del]));
  $("#pv").onclick = () => { pg--; tbl(); }; $("#nxp").onclick = () => { pg++; tbl(); };
}
async function del(ids) {
  if (!ids.length) return toast("Pilih data yang ingin dihapus.", true);
  if (sample) return toast("Mode contoh: data tidak dihapus.", true);
  if (!confirm(`Hapus ${ids.length} responden secara permanen? Tindakan ini tidak dapat dibatalkan.`)) return;
  try { await api("POST", { action: "delete", ids }); toast("Data dihapus."); await load(); } catch (e) { fail(e); }
}

function viewAtur() {
  const n = rows.length;
  return `<div class="g2"><div class="card"><h3>Status survei</h3><label class="opt" style="margin-top:0"><input type="checkbox" id="open"${cfg.open ? " checked" : ""}><span>Survei dibuka untuk responden</span></label><div class="f"><label class="t" for="quota">Batas jumlah responden (0 = tanpa batas)</label><input type="text" inputmode="numeric" id="quota" value="${cfg.quota || 0}"></div><p class="mu sm">Saat ditutup atau kuota penuh, responden melihat pesan bahwa survei sudah ditutup.</p><div class="nav"><span></span><button id="svc">Simpan pengaturan</button></div></div>
  <div class="card"><h3>Tautan survei</h3><p class="sm" style="overflow-wrap:anywhere">${esc(location.origin)}</p><button class="g" id="cp">Salin tautan</button><h3 style="margin-top:22px">Kata sandi admin</h3><p class="mu sm" style="margin-bottom:0">Diatur di Vercel (Settings > Environment Variables > ADMIN_PASSWORD). Setelah mengubahnya, lakukan Redeploy.</p></div>
  <div class="card" style="border-color:var(--c)"><h3 style="color:var(--c)">Zona berbahaya</h3><p class="mu sm">Menghapus semua data bersifat permanen. Unduh cadangan (Excel atau JSON) lebih dulu.</p><button class="dg" id="dall"${n ? "" : " disabled"}>Hapus semua data (${n})</button></div></div>`;
}
function bindAtur() {
  $("#cp").onclick = async () => { try { await navigator.clipboard.writeText(location.origin); toast("Tautan disalin."); } catch { toast("Salin manual dari kotak di atas.", true); } };
  $("#svc").onclick = async () => {
    if (sample) return toast("Mode contoh: pengaturan tidak disimpan.", true);
    try { const d = await api("POST", { action: "config", open: $("#open").checked, quota: $("#quota").value }); cfg = d.cfg; toast("Pengaturan disimpan."); draw(); } catch (e) { fail(e); }
  };
  $("#dall").onclick = async () => {
    if (sample) return toast("Mode contoh: data tidak dihapus.", true);
    if (prompt(`Ini akan menghapus ${rows.length} responden secara permanen.\nKetik HAPUS untuk melanjutkan.`) !== "HAPUS") return;
    try { await api("POST", { action: "deleteAll" }); toast("Semua data dihapus."); await load(); } catch (e) { fail(e); }
  };
}

/* ---------- Ekspor ---------- */
const cols = () => [...INS.demografi.map(d => d.k), ...INS.blok.flatMap(b => b.q.map((_, i) => b.k + (i + 1)))];
function dl(name, content, type) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function dataRows() {
  return rows.map(r => { const o = {}; cols().forEach(c => o[c] = r[c] ?? ""); INS.blok.forEach(b => o["Skor_" + b.k] = +score(r, b).toFixed(3)); o.waktu = r.ts ? new Date(r.ts).toISOString() : ""; return o; });
}
function toCsv() {
  const d = dataRows(), keys = Object.keys(d[0]);
  dl(`data_survei_deepfake_${stamp()}.csv`, "\ufeff" + [keys.join(","), ...d.map(o => keys.map(k => JSON.stringify(o[k] ?? "")).join(","))].join("\r\n"), "text/csv;charset=utf-8");
}
function toJson() { dl(`cadangan_survei_deepfake_${stamp()}.json`, JSON.stringify({ dibuat: new Date().toISOString(), jumlah: rows.length, data: rows }, null, 2), "application/json"); }
async function toExcel() {
  toast("Menyiapkan Excel…"); await needLib("xl");
  const A = analyze(), wb = XLSX.utils.book_new(), dv = getB(INS.dv);
  const add = (a, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(a), name);
  add(dataRows(), "Data");
  add(A.vars.map(v => ({ Kode: v.b.k, Variabel: v.b.t, "Jumlah butir": v.b.q.length, "Rata-rata": v.mean == null ? "" : +v.mean.toFixed(3), SD: v.sd == null ? "" : +v.sd.toFixed(3), "Cronbach alpha": v.alpha == null ? "" : +v.alpha.toFixed(3), ["r dengan " + dv.k]: v.r == null ? "" : +v.r.toFixed(3) })), "Ringkasan");
  add(choice().flatMap(d => counts(d).map(([l, c]) => ({ Variabel: d.t, Kategori: l, n: c, Persen: +(100 * c / A.n).toFixed(1) }))), "Demografi");
  add(INS.blok.flatMap(b => b.q.map((t, i) => ({ Kode: b.k + (i + 1), Variabel: b.t, Pernyataan: t }))), "Kamus variabel");
  XLSX.writeFile(wb, `data_survei_deepfake_${stamp()}.xlsx`);
}
async function toPdf() {
  toast("Menyiapkan PDF…"); await needLib("pd");
  const { jsPDF } = window.jspdf, d = new jsPDF(), A = analyze(), dv = getB(INS.dv);
  d.setFontSize(15); d.text("Laporan Survei: " + INS.judul, 14, 16, { maxWidth: 182 });
  d.setFontSize(10); d.text(`Dibuat ${new Date().toLocaleString("id-ID")}  |  Responden: ${A.n} dari target ${INS.target}  |  Rata-rata ${dv.k}: ${f2(mean(A.y))}`, 14, 34, { maxWidth: 182 });
  d.autoTable({ startY: 40, head: [["Variabel", "Butir", "Rata-rata", "SD", "Alpha", "r dengan " + dv.k]], body: A.vars.map(v => [v.b.t, v.b.q.length, f2(v.mean), f2(v.sd), f2(v.alpha), f2(v.r)]), styles: { fontSize: 8.5 }, headStyles: { fillColor: [67, 56, 202] } });
  choice().forEach(f => d.autoTable({ startY: d.lastAutoTable.finalY + 8, head: [[f.t, "n", "%"]], body: counts(f).map(([l, c]) => [l, c, (100 * c / A.n).toFixed(1).replace(".", ",") + "%"]), styles: { fontSize: 8.5 }, headStyles: { fillColor: [67, 56, 202] } }));
  d.save(`laporan_survei_deepfake_${stamp()}.pdf`);
}
init();
