let INS, STEPS, step = 0, ans = {};
const frame = h => { $("#app").innerHTML = head() + h; };
const bar = () => `<div class="stp">${STEPS.slice(0, -1).map((_, i) => `<i class="${i < step ? "d" : i === step ? "a" : ""}"></i>`).join("")}</div>`;
const doneView = () => `<div class="sv">${bar()}<div class="card empty"><h2 style="color:var(--t)">Terima kasih, jawaban Anda sudah terkirim</h2><p class="mu">Partisipasi Anda membantu penelitian ini. Anda boleh menutup halaman ini.</p></div></div>`;

const closedView = st => frame(`<div class="sv"><div class="card empty"><h2>Survei sedang ditutup</h2><p class="mu">${st.full ? "Jumlah responden yang dibutuhkan sudah terpenuhi." : "Pengumpulan data belum atau sudah tidak dibuka."} Terima kasih atas minat Anda.</p></div></div>`);

async function init() {
  // kedua permintaan berjalan paralel; halaman TIDAK menunggu API/Redis (cold start) untuk tampil
  const insP = fetch("/instrument.json").then(r => { if (!r.ok) throw 0; return r.json(); });
  const stP = fetch("/api/status").then(r => r.json()).catch(() => null);
  try { INS = await insP; }
  catch { return frame(`<div class="card empty"><h2>Survei tidak dapat dimuat</h2><p class="mu">Muat ulang halaman ini.</p></div>`); }
  STEPS = ["intro", "demo", ...INS.blok.map(b => b.k), "done"];
  try { if (localStorage.getItem("survei-terkirim")) step = STEPS.length - 1; } catch {}
  // beri status maksimal 700 ms agar tidak ada kilatan "ditutup"; jika lebih lambat, tampil dulu lalu dikoreksi
  const quick = await Promise.race([stP, new Promise(r => setTimeout(r, 700, undefined))]);
  if (quick && (!quick.open || quick.full) && STEPS[step] !== "done") return closedView(quick);
  render();
  if (quick === undefined) { const st = await stP; if (st && (!st.open || st.full) && STEPS[step] === "intro") closedView(st); }
}

async function submit() {
  const r = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ans, hp: ($("#hp") || {}).value || "" }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Gagal mengirim jawaban.");
  try { localStorage.setItem("survei-terkirim", "1"); } catch {}
}

function render() {
  const s = STEPS[step]; let h;
  if (s === "intro") {
    h = `<div class="sv"><h1>Seberapa rentan privasi Anda di Instagram terhadap deepfake?</h1><p class="mu">Survei skripsi tentang faktor-faktor yang berhubungan dengan persepsi kerentanan privasi pengguna Instagram. Sekitar 5–7 menit, tanpa nama, email, atau akun Instagram. Tidak ada jawaban benar atau salah, dan data hanya dipakai untuk keperluan akademik.</p>
    <div class="card" style="margin-top:20px"><div class="f" style="margin-top:0"><label class="t" for="aktif">Apakah Anda pengguna aktif Instagram?</label><select id="aktif"><option value="">Pilih jawaban</option><option>Ya</option><option>Tidak</option></select></div>
    <label class="opt"><input type="checkbox" id="cons"><span>Saya bersedia menjadi responden dan menyetujui data saya digunakan untuk penelitian.</span></label>
    <div class="err" id="err"></div><div class="nav"><span></span><button id="nx">Mulai mengisi</button></div></div></div>`;
  } else if (s === "demo") {
    h = `<div class="sv">${bar()}<div class="card"><h2>Tentang Anda</h2><p class="mu sm">Tanpa identitas pribadi.</p>` +
      INS.demografi.map(d => `<div class="f"><label class="t" for="d_${d.k}">${esc(d.t)}</label>` + (d.o
        ? `<select id="d_${d.k}"><option value="">Pilih jawaban</option>${d.o.map(o => `<option${ans[d.k] === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`
        : `<input type="text" inputmode="numeric" id="d_${d.k}" value="${esc(ans[d.k] || "")}">`) + `</div>`).join("") +
      `<div class="err" id="err"></div><div class="nav"><button class="g" id="bk">Kembali</button><button id="nx">Lanjut</button></div></div></div>`;
  } else if (s === "done") {
    h = doneView();
  } else {
    const b = INS.blok.find(x => x.k === s), last = step === STEPS.length - 2;
    h = `<div class="sv">${bar()}<div class="card"><p class="mu sm" style="margin:0">Bagian ${step - 1} dari ${INS.blok.length}</p><h2>${esc(b.t)}</h2><p class="mu sm">${esc(b.d)} Pilih 1 (sangat tidak setuju) sampai 5 (sangat setuju).</p>` +
      b.q.map((q, i) => { const id = b.k + (i + 1); return `<div class="q"><div>${esc(q)}</div><div class="lk">${[1, 2, 3, 4, 5].map(v => `<label title="${INS.skala.label[v - 1]}"><input type="radio" name="${id}" value="${v}"${ans[id] === v ? " checked" : ""}><b>${v}</b>${INS.skala.singkat[v - 1]}</label>`).join("")}</div></div>`; }).join("") +
      (last ? `<input id="hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">` : "") +
      `<div class="err" id="err"></div><div class="nav"><button class="g" id="bk">Kembali</button><button id="nx">${last ? "Kirim jawaban" : "Lanjut"}</button></div></div></div>`;
  }
  frame(h);
  if ($("#bk")) $("#bk").onclick = () => { step--; render(); };
  const nx = $("#nx"); if (!nx) return;
  nx.onclick = async () => {
    const e = $("#err");
    if (s === "intro") {
      if ($("#aktif").value !== "Ya") return e.textContent = "Survei ini khusus pengguna aktif Instagram.";
      if (!$("#cons").checked) return e.textContent = "Centang persetujuan untuk melanjutkan.";
    } else if (s === "demo") {
      for (const d of INS.demografi) {
        const v = $("#d_" + d.k).value.trim();
        if (!v) return e.textContent = "Lengkapi semua isian untuk melanjutkan.";
        if (d.type === "num" && !(+v >= INS.usia[0] && +v <= INS.usia[1])) return e.textContent = `Masukkan usia yang valid (${INS.usia[0]}–${INS.usia[1]} tahun).`;
        ans[d.k] = d.type === "num" ? +v : v;
      }
    } else {
      const b = INS.blok.find(x => x.k === s);
      for (let i = 1; i <= b.q.length; i++) {
        const c = document.querySelector(`input[name="${b.k + i}"]:checked`);
        if (!c) return e.textContent = `Jawab pernyataan nomor ${i} untuk melanjutkan.`;
        ans[b.k + i] = +c.value;
      }
      if (step === STEPS.length - 2) {
        nx.disabled = true; nx.textContent = "Mengirim…";
        try { await submit(); } catch (x) { e.textContent = x.message + " Coba kirim lagi."; nx.disabled = false; nx.textContent = "Kirim jawaban"; return; }
      }
    }
    step++; render(); scrollTo(0, 0);
  };
}
init();
