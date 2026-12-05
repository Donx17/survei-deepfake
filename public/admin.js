let INS, rows = [], pw = "", sample = false;
const getB = k => INS.blok.find(b => b.k === k);
const pct = (rs, f) => rs.length ? Math.round(100 * rs.filter(f).length / rs.length) : 0;
const hbar = (l, v, max, txt, col) => `<div class="br"><span>${esc(l)}</span><div class="tr"><i style="left:0;width:${Math.max(0, v / max * 100)}%;${col ? "background:" + col : ""}"></i></div><b>${txt}</b></div>`;
const choice = () => INS.demografi.filter(d => d.o);
function counts(d) { const m = {}; d.o.forEach(o => m[o] = 0); rows.forEach(r => { if (r[d.k] in m) m[r[d.k]]++; }); return Object.entries(m); }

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
  if (!sample) {
    $("#app").innerHTML = head() + `<p class="mu">Memuat data…</p>`;
    try {
      const r = await fetch("/api/responses", { headers: { "x-admin-password": pw } });
      if (r.status === 401) { try { sessionStorage.removeItem("pw"); } catch {} return login("Kata sandi salah atau ADMIN_PASSWORD belum diatur."); }
      if (!r.ok) throw 0;
      rows = (await r.json()).rows || [];
    } catch { return $("#app").innerHTML = head() + `<div class="card empty"><h2>Data belum bisa dimuat</h2><p class="mu">Periksa koneksi dan konfigurasi Upstash Redis di Vercel, lalu muat ulang.</p></div>`; }
  } else rows = makeSample();
  dash();
}

function makeSample() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return Array.from({ length: 60 }, () => {
    const z = Math.random(), r = { usia: INS.usia[0] + Math.floor(Math.random() * (INS.usia[1] - INS.usia[0] + 1)) };
    choice().forEach(d => r[d.k] = pick(d.o));
    INS.blok.forEach(b => b.q.forEach((_, i) => { const w = ["KR", "PI", "PU"].includes(b.k) ? .65 : b.k === "EF" ? -.4 : .1; r[b.k + (i + 1)] = Math.max(1, Math.min(5, Math.round(1 + 4 * (Math.abs(w) * (w < 0 ? 1 - z : z) + (1 - Math.abs(w)) * Math.random())))); }));
    return r;
  });
}

function analyze() {
  const dv = getB(INS.dv), y = rows.map(r => score(r, dv));
  const vars = INS.blok.map(b => {
    const s = rows.map(r => score(r, b));
    return { b, mean: rows.length ? mean(s) : null, sd: rows.length > 1 ? Math.sqrt(vr(s)) : null, alpha: alpha(rows, b), r: b.k === dv.k || rows.length < 5 ? null : pearson(s, y) };
  });
  return { n: rows.length, y, vars };
}

function dash() {
  const A = analyze(), n = A.n, dvb = getB(INS.dv), kr = n ? mean(A.y) : 0;
  const luar = pct(rows, r => INS.luar_jawa.includes(r.daerah)), korban = pct(rows, r => String(r.penyalahgunaan || "").startsWith("Ya"));
  const lv = [["Rendah", A.y.filter(v => v < 2.5).length, "var(--t)"], ["Sedang", A.y.filter(v => v >= 2.5 && v < 3.5).length, "var(--w)"], ["Tinggi", A.y.filter(v => v >= 3.5).length, "var(--c)"]];
  const prog = Math.min(1, n / INS.target), C = 2 * Math.PI * 42;
  let h = head() + `<div class="row"><div><h1 style="font-size:1.7rem;margin:0">Dasbor peneliti</h1><span class="mu sm">Ringkasan jawaban yang masuk${sample ? " (data simulasi)" : ""}</span></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="g" id="smp">${sample ? "Kembali ke data asli" : "Lihat contoh data"}</button><button class="g" id="rl">Muat ulang</button><button id="xl"${n ? "" : " disabled"}>Unduh Excel</button><button id="pd"${n ? "" : " disabled"}>Unduh PDF</button><button class="g" id="out">Keluar</button></div></div>`;
  if (sample) h += `<div class="warn">Ini data simulasi untuk pratinjau tampilan dan ekspor. Tidak disimpan dan bukan hasil penelitian.</div>`;
  h += `<div class="kp"><div class="card ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--s2)" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="var(--p)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C * prog} ${C}"/></svg><div><div class="big">${n}</div><div class="mu sm">dari target ${INS.target} responden</div></div></div>
  <div class="card"><div class="mu sm">Rata-rata persepsi kerentanan</div><div class="big">${n ? f2(kr) : "–"}<span class="mu sm"> / 5</span></div></div>
  <div class="card"><div class="mu sm">Tinggal di luar Pulau Jawa (target 25%)</div><div class="big" style="color:${luar >= 25 ? "var(--t)" : "var(--w)"}">${luar}%</div></div>
  <div class="card"><div class="mu sm">Pernah mengalami atau mengenal korban</div><div class="big">${korban}%</div></div></div>`;
  if (!n) { $("#app").innerHTML = h + `<div class="card empty" style="margin-top:14px"><h2>Belum ada responden</h2><p class="mu">Bagikan tautan survei, lalu grafik akan muncul di sini. Klik Lihat contoh data untuk pratinjau.</p></div>`; return bind(); }
  const cors = A.vars.filter(v => v.r != null).sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
  h += `<div class="g2"><div class="card"><h3>Hubungan tiap faktor dengan kerentanan</h3><p class="mu sm" style="margin-top:-6px">Korelasi Pearson (r), diurutkan dari yang terkuat.</p>${n < 5 ? `<p class="mu sm">Butuh minimal 5 responden.</p>` : cors.map(c => `<div class="br"><span>${esc(c.b.t)}</span><div class="tr dv"><i style="left:${c.r >= 0 ? 50 : 50 + c.r * 50}%;width:${Math.abs(c.r) * 50}%;background:${c.r >= 0 ? "var(--p)" : "var(--c)"}"></i></div><b>${f2(c.r)}</b></div>`).join("")}<p class="mu sm" style="margin-bottom:0">Gambaran awal. Uji akhir (regresi atau SEM) dijalankan pada data unduhan.</p></div>
  <div class="card"><h3>Tingkat persepsi kerentanan</h3><div class="stk">${lv.map(l => l[1] ? `<div style="flex:${l[1]};background:${l[2]}">${Math.round(100 * l[1] / n)}%</div>` : "").join("")}</div><div class="lg2">${lv.map(l => `<span><em style="background:${l[2]}"></em>${l[0]} (${l[1]})</span>`).join("")}</div></div></div>
  <div class="card" style="margin-top:14px"><h3>Ringkasan variabel</h3><div class="tbl"><table><tr><th>Variabel</th><th class="n">Butir</th><th class="n">Rata-rata</th><th class="n">SD</th><th class="n">Cronbach α</th></tr>${A.vars.map(v => `<tr><td>${esc(v.b.t)}${v.b.k === dvb.k ? " (variabel terikat)" : ""}</td><td class="n">${v.b.q.length}</td><td class="n">${f2(v.mean)}</td><td class="n">${f2(v.sd)}</td><td class="n ${v.alpha == null ? "" : v.alpha >= .7 ? "ok" : "bad"}">${f2(v.alpha)}</td></tr>`).join("")}</table></div><p class="mu sm" style="margin-bottom:0">α di atas 0,70 umumnya dianggap reliabel. Nilainya stabil jika responden sudah cukup banyak.</p></div>
  <div class="g2">${choice().map(d => `<div class="card"><h3>${esc(d.t)}</h3>${counts(d).map(([l, c]) => hbar(l, c, n, Math.round(100 * c / n) + "%")).join("")}</div>`).join("")}</div>`;
  $("#app").innerHTML = h; bind();
}
function bind() {
  $("#smp").onclick = () => { sample = !sample; load(); };
  $("#rl").onclick = () => load();
  $("#out").onclick = () => { try { sessionStorage.removeItem("pw"); } catch {} pw = ""; sample = false; login(); };
  if ($("#xl")) { $("#xl").onclick = toExcel; $("#pd").onclick = toPdf; }
}

/* ---------- Ekspor ---------- */
const stamp = () => new Date().toISOString().slice(0, 10);
function toExcel() {
  const A = analyze(), wb = XLSX.utils.book_new(), dv = getB(INS.dv);
  const cols = [...INS.demografi.map(d => d.k), ...INS.blok.flatMap(b => b.q.map((_, i) => b.k + (i + 1)))];
  const data = rows.map(r => { const o = {}; cols.forEach(c => o[c] = r[c] ?? ""); INS.blok.forEach(b => o["Skor_" + b.k] = +score(r, b).toFixed(3)); o.waktu = r.ts ? new Date(r.ts).toISOString() : ""; return o; });
  const add = (rowsArr, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rowsArr), name);
  add(data, "Data");
  add(A.vars.map(v => ({ Kode: v.b.k, Variabel: v.b.t, "Jumlah butir": v.b.q.length, "Rata-rata": v.mean == null ? "" : +v.mean.toFixed(3), SD: v.sd == null ? "" : +v.sd.toFixed(3), "Cronbach alpha": v.alpha == null ? "" : +v.alpha.toFixed(3), ["r dengan " + dv.k]: v.r == null ? "" : +v.r.toFixed(3) })), "Ringkasan");
  add(choice().flatMap(d => counts(d).map(([l, c]) => ({ Variabel: d.t, Kategori: l, n: c, Persen: +(100 * c / A.n).toFixed(1) }))), "Demografi");
  add(INS.blok.flatMap(b => b.q.map((q, i) => ({ Kode: b.k + (i + 1), Variabel: b.t, Pernyataan: q }))), "Kamus variabel");
  XLSX.writeFile(wb, `data_survei_deepfake_${stamp()}.xlsx`);
}
function toPdf() {
  const { jsPDF } = window.jspdf, d = new jsPDF(), A = analyze(), dv = getB(INS.dv);
  d.setFontSize(15); d.text("Laporan Survei: " + INS.judul, 14, 16, { maxWidth: 182 });
  d.setFontSize(10); d.text(`Dibuat ${new Date().toLocaleString("id-ID")}  |  Responden: ${A.n} dari target ${INS.target}  |  Rata-rata ${dv.k}: ${f2(mean(A.y))}`, 14, 34, { maxWidth: 182 });
  d.autoTable({ startY: 40, head: [["Variabel", "Butir", "Rata-rata", "SD", "Alpha", "r dengan " + dv.k]], body: A.vars.map(v => [v.b.t, v.b.q.length, f2(v.mean), f2(v.sd), f2(v.alpha), f2(v.r)]), styles: { fontSize: 8.5 }, headStyles: { fillColor: [67, 56, 202] } });
  choice().forEach(f => d.autoTable({ startY: d.lastAutoTable.finalY + 8, head: [[f.t, "n", "%"]], body: counts(f).map(([l, c]) => [l, c, (100 * c / A.n).toFixed(1).replace(".", ",") + "%"]), styles: { fontSize: 8.5 }, headStyles: { fillColor: [67, 56, 202] } }));
  d.save(`laporan_survei_deepfake_${stamp()}.pdf`);
}
init();
