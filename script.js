/* =========================================================
   Ael Portfolio: interaksi (vanilla JS, tanpa library)
   ========================================================= */

const CONFIG = {
  email: 'fakhri3d891@gmail.com',
  whatsapp: '6289529026711',          // format internasional tanpa + (62...)
  telegram: 'Ririiah',                // username Telegram tanpa @
  phoneLabel: '+62 895-2902-6711 / @Ririiah',
  location: 'Boyolali, Jawa Tengah',
  commentsApi: ['api/comments', 'comments.php'],   // buku tamu: versi Vercel, lalu versi PHP; dipakai yang pertama menjawab
  github: {
    user: 'fkhri96',                  // semua repo publik akun ini tampil di bagian Work (fork dan repo kosong dilewati)
    collabs: [],                      // repo publik milik orang lain yang kamu ikut kerjakan
    hide: ['fkhri96/fkhri96', 'fkhri96/portofolio', 'fkhri96/fortofolio', 'fkhri96/portofilio3d'], // repo yang tidak perlu tampil
  },
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(hover: none)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const onReady = fn => document.addEventListener('portfolio:ready', fn, { once: true });
const make = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
async function copyText(val) {
  try { await navigator.clipboard.writeText(val); }
  catch {
    const t = document.createElement('textarea'); t.value = val; (document.activeElement.closest('[role="dialog"]') || document.body).appendChild(t); t.select();
    try { document.execCommand('copy'); } catch {} t.remove();
  }
}
let lbOpen = null;   // diisi oleh modul pratinjau gambar

/* ---------- Toast ---------- */
const toastEl = $('#toast');
let toastT;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

/* ---------- Foto: fallback kalau gagal dimuat ---------- */
$$('.profile-reveal__img--base').forEach(img => {
  const fail = () => { const f = document.createElement('div'); f.className = 'avatar-fallback'; f.textContent = 'AF'; img.replaceWith(f); };
  if (img.complete && img.naturalWidth === 0) fail(); else img.addEventListener('error', fail);
});

/* ---------- Sisi "pensil" foto: sketsa graphite dari foto asli ----------
   Dihitung di kanvas (color dodge + bayangan lembut + goresan pensil miring), lalu dibuka oleh asap di ujung kursor. */
(function graphite() {
  const boxes = $$('.profile-reveal');
  boxes.forEach(b => b.classList.add('is-single'));   // belum bisa dibuka sampai sketsa siap

  // blur gaussian cepat: 3x box blur terpisah (horizontal lalu vertikal)
  function boxPass(src, dst, w, h, r, horiz) {
    const len = horiz ? w : h, lines = horiz ? h : w, step = horiz ? 1 : w, lineStep = horiz ? w : 1, inv = 1 / (2 * r + 1);
    for (let l = 0; l < lines; l++) {
      const base = l * lineStep;
      let acc = src[base] * (r + 1);
      for (let k = 1; k <= r; k++) acc += src[base + Math.min(k, len - 1) * step];
      for (let k = 0; k < len; k++) {
        dst[base + k * step] = acc * inv;
        acc += src[base + Math.min(k + r + 1, len - 1) * step] - src[base + Math.max(k - r, 0) * step];
      }
    }
  }
  function gauss(src, w, h, sigma) {
    const r = Math.max(1, Math.round((Math.sqrt(1 + 4 * sigma * sigma) - 1) / 2));
    const a = Float32Array.from(src), b = new Float32Array(src.length);
    for (let p = 0; p < 3; p++) { boxPass(a, b, w, h, r, true); boxPass(b, a, w, h, r, false); }
    return a;
  }

  function render(box) {
    const img = $('.profile-reveal__img--base', box);
    if (!img || !img.naturalWidth) return;
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, Math.max(1.5, devicePixelRatio || 1));
    const w = Math.round(W * dpr), h = Math.round(H * dpr), n = w * h, k = w / 480;   // k: skala terhadap resolusi acuan
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const cx = c.getContext('2d', { willReadFrequently: true });
    // potongan sama seperti object-fit: cover
    const ir = img.naturalWidth / img.naturalHeight, br = W / H;
    let cw = img.naturalWidth, ch = img.naturalHeight, ox = 0, oy = 0;
    if (ir > br) { cw = ch * br; ox = (img.naturalWidth - cw) / 2; } else { ch = cw / br; oy = (img.naturalHeight - ch) / 2; }
    cx.drawImage(img, ox, oy, cw, ch, 0, 0, w, h);
    const done = () => {
      // simpan sketsanya; kanvas yang terlihat diisi oleh efek asap (hanya bagian yang "tersentuh")
      box._graphite = c;
      let cv = $('canvas.profile-reveal__img--alter', box);
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'profile-reveal__img profile-reveal__img--alter'; cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv); }
      cv.width = w; cv.height = h;
      box.dataset.gw = W;
      box.classList.remove('is-single');
      box.dispatchEvent(new Event('graphite:ready'));
    };
    let id;
    try { id = cx.getImageData(0, 0, w, h); }
    catch (err) {
      // halaman dibuka langsung sebagai file:// → browser melarang membaca piksel foto.
      // Pakai sketsa sederhana dari filter (hitam-putih terang), supaya efek asapnya tetap jalan.
      cx.clearRect(0, 0, w, h);
      cx.filter = 'grayscale(1) contrast(1.5) brightness(1.2)';
      cx.drawImage(img, ox, oy, cw, ch, 0, 0, w, h);
      cx.filter = 'none';
      done();
      return;
    }
    const px = id.data;
    // abu-abu + rentangkan kontras (persentil 1% - 99.6%)
    const gray = new Float32Array(n), hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const v = .299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2]; gray[i] = v; hist[v | 0]++; }
    const pct = q => { let s = 0; const t = n * q; for (let v = 0; v < 256; v++) { s += hist[v]; if (s >= t) return v; } return 255; };
    const lo = pct(.01), hi = Math.max(lo + 1, pct(.996));
    for (let i = 0; i < n; i++) gray[i] = clamp((gray[i] - lo) / (hi - lo) * 255, 0, 255);
    const g1 = gauss(gray, w, h, Math.max(.5, .7 * k));
    const inv = new Float32Array(n);
    for (let i = 0; i < n; i++) inv[i] = 255 - g1[i];
    const bl = gauss(inv, w, h, Math.max(3, 9 * k));        // color dodge: dasar efek pensil
    const sh = gauss(g1, w, h, Math.max(1.2, 3 * k));       // bayangan lembut supaya rambut & baju tetap bervolume
    // goresan pensil: noise yang diratakan miring (diagonal), paling terlihat di area gelap
    const nz = new Float32Array(n);
    for (let i = 0; i < n; i++) nz[i] = (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.732;
    const L = Math.max(5, Math.round(9 * k)), half = L >> 1, sl = Math.sqrt(L) / L;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x, gv = g1[i];
        const dodge = Math.min(255, gv * 255 / (255 - bl[i] + 1)) / 255;
        let o = Math.pow(dodge, 1.35) * (.45 + .55 * Math.pow(sh[i] / 255, .55));
        let st = 0;
        for (let t = -half; t <= half; t++) {
          const yy = y + t, xx = x - t;
          if (yy >= 0 && yy < h && xx >= 0 && xx < w) st += nz[yy * w + xx];
        }
        st *= sl;
        const dark = Math.pow(1 - o, .8);
        o *= 1 - .3 * dark * (.5 + .5 * Math.tanh(st));
        o = clamp(o + (Math.random() + Math.random() + Math.random() - 1.5) * .024, 0, 1) * 255;   // butiran kertas
        px[i * 4] = o * .985; px[i * 4 + 1] = o * .99; px[i * 4 + 2] = o; px[i * 4 + 3] = 255;
      }
    }
    cx.putImageData(id, 0, 0);
    done();
  }

  // satu per satu dengan jeda, supaya animasi tidak tersendat; tiap foto dihitung begitu gambarnya selesai dimuat
  const q = [];
  let busy = false;
  let go = false;   // tunggu preloader selesai, supaya hitungannya tidak tersendat
  onReady(() => { go = true; setTimeout(pump, 250); });
  const pump = () => {
    if (!go || busy || !q.length) return;
    busy = true;
    setTimeout(() => { const b = q.shift(); try { render(b); } catch (e) { /* biarkan foto biasa saja */ } busy = false; pump(); }, 40);
  };
  const queue = list => { list.forEach(b => { if (!q.includes(b)) q.push(b); }); pump(); };
  boxes.forEach(b => {
    const img = $('.profile-reveal__img--base', b);
    if (!img) return;
    if (img.complete && img.naturalWidth) queue([b]);
    else img.addEventListener('load', () => queue([b]), { once: true });
  });
  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => queue(boxes.filter(b => Math.abs(b.clientWidth - (+b.dataset.gw || 0)) > b.clientWidth * .08)), 300);
  });
})();

/* ---------- Preloader: huruf "Portfolio" berdatangan, tiap huruf menekan satu tombol logo, garis progres ditahan di 90%
   sampai halaman selesai dimuat, lalu kamera masuk lewat lubang huruf "o" ke halaman utama ---------- */
(function preloader() {
  const pre = $('#preloader'), bar = $('#preBar'), word = $('#preWord');
  const letters = $$('.pre__l', word), caps = $$('.cap', pre);
  const MIN = reduceMotion ? 250 : 2700;
  let t0 = 0, loaded = document.readyState === 'complete', loadedAt = 0, ended = false, armed = false;
  const markLoaded = () => { if (!loaded) { loaded = true; loadedAt = performance.now(); } };
  window.addEventListener('load', markLoaded);
  setTimeout(markLoaded, 6000);   // jangan menunggu selamanya kalau ada gambar yang lambat

  // tombol logo bergeser sedikit mengikuti kursor
  const tilt = e => {
    pre.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(3));
    pre.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(3));
  };
  if (!reduceMotion && !isTouch) window.addEventListener('pointermove', tilt, { passive: true });

  // berbasis waktu (bukan per frame), jadi tetap selesai tepat waktu walau browser sedang sibuk
  const step = () => {
    if (ended) return;
    if (!t0 && !(t0 = window.introAt || 0)) return;   // introAt diisi script kecil di index.html saat font siap
    const now = performance.now(), t = Math.min(1, (now - t0) / MIN);
    // semua huruf sudah mendarat: pasang potongan yang lubangnya masih di luar layar, supaya GPU siap sebelum lubang "o" dibuka
    if (!armed && !reduceMotion && t >= .72) { armed = true; pre.style.clipPath = 'path(evenodd, "M0 0H9999V9999H0ZM-90 -90a20 24 0 1 0 40 0a20 24 0 1 0 -40 0Z")'; }
    let p = 1 - Math.pow(1 - t, 2.2);
    if (!loaded) p = Math.min(p, .9);
    else if (loadedAt > t0 + MIN * .9) p = Math.min(1, .9 + (now - loadedAt) / 400 * .1);
    bar.style.transform = `scaleX(${p.toFixed(4)})`;
    if (p >= .999) {
      ended = true;
      if (!reduceMotion) $$('.cap__key', pre).forEach(k => k.animate([{ transform: 'none' }, { transform: 'translateY(10%)', offset: .4 }, { transform: 'none' }], { duration: 280, easing: 'ease-out' }));
      setTimeout(finish, reduceMotion ? 0 : 200);
    }
  };
  (function frame() { step(); if (!ended) requestAnimationFrame(frame); })();
  const backup = setInterval(() => { if (ended) clearInterval(backup); else step(); }, 120);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('pointermove', tilt);
    pre.remove();
    document.dispatchEvent(new Event('portfolio:ready'));
  };
  function finish() {
    document.body.classList.remove('is-loading');
    pre.classList.add('done');
    $$('.hero .reveal').forEach((el, i) => { el.style.setProperty('--d', `${(reduceMotion ? .1 : .5) + i * .07}s`); el.classList.add('in'); });
    if (reduceMotion) { setTimeout(close, 220); return; }
    try { enter(); } catch (e) { close(); }
    setTimeout(close, 2200);   // cadangan kalau tab sedang tidak terlihat (requestAnimationFrame berhenti)
  }

  // letak dan ukuran lubang huruf "o" pertama, dibaca dari bentuk fontnya
  function hole() {
    const o = letters[1], cs = getComputedStyle(o), k = parseFloat(cs.fontSize) / 200;
    const mark = document.createElement('i'); mark.style.cssText = 'display:inline-block;width:0;height:0';
    o.append(mark);
    const base = mark.getBoundingClientRect().bottom, left = o.getBoundingClientRect().left;
    mark.remove();
    const c = document.createElement('canvas'); c.width = c.height = 320;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.font = `${cs.fontWeight} 200px ${cs.fontFamily}`;
    x.fillText('o', 80, 250);
    const m = x.measureText('o'), px = x.getImageData(0, 0, 320, 320).data;
    const cx = Math.round(80 + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2);
    const cy = Math.round(250 - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const run = (dx, dy) => { let n = 0; while (n < 90 && px[((cy + dy * n) * 320 + cx + dx * n) * 4 + 3] < 128) n++; return n; };
    const rx = (run(1, 0) + run(-1, 0)) / 2, ry = (run(0, 1) + run(0, -1)) / 2, ok = rx > 4 && ry > 4 && rx < 80 && ry < 80;
    return { x: left + (cx - 80) * k, y: base - (250 - cy) * k, rx: (ok ? rx : 26) * k, ry: (ok ? ry : 26) * k };
  }

  function enter() {
    const W = innerWidth, H = innerHeight, h = hole(), w = word.getBoundingClientRect(), D = 1150;
    const end = Math.hypot(Math.max(h.x, W - h.x), Math.max(h.y, H - h.y)) / Math.min(h.rx, h.ry) * 1.06;
    word.style.transformOrigin = `${h.x - w.left}px ${h.y - w.top}px`;
    $$('.pre__welcome, .pre__year, .pre__bar', pre).forEach(el => el.animate({ opacity: 0 }, { duration: 260, fill: 'forwards' }));
    // tombol logo melesat keluar melewati kamera
    caps.forEach(c => {
      const r = c.getBoundingClientRect(), dx = r.left + r.width / 2 - h.x, dy = r.top + r.height / 2 - h.y;
      c.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .55 }, { transform: `rotate(calc(var(--rot) * -1)) translate(${dx * .9}px, ${dy * .9}px) rotate(var(--rot)) scale(2.6)`, opacity: 0 }],
        { duration: 720, easing: 'cubic-bezier(.6, 0, .85, .35)', fill: 'forwards' });
    });
    const s = performance.now();
    (function frame() {
      if (closed) return;
      const t = Math.min(1, (performance.now() - s) / D), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
      const z = Math.pow(end, e), open = Math.min(1, t / .14), a = h.rx * z * open * 1.02, b = h.ry * z * open * 1.02, fade = clamp(1 - (z - 3) / 8, 0, 1);
      word.style.transform = `scale(${z})`; word.style.opacity = fade;
      if (!fade) word.style.visibility = 'hidden';
      pre.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0ZM${h.x - a} ${h.y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z")`;
      if (t < 1) requestAnimationFrame(frame); else close();
    })();
  }
})();

/* ---------- Navbar: status scroll + menu aktif mengikuti bagian yang terlihat ---------- */
const nav = $('#nav'), toTop = $('#toTop');
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  nav.classList.toggle('scrolled', y > 30);
  toTop.classList.toggle('show', y > 700);
}, { passive: true });

const navLinks = $$('.nav__link');
let navLock = false, lockT;
function setActive(id) {
  navLinks.forEach(l => {
    const on = l.getAttribute('href') === `#${id}`;
    l.classList.toggle('active', on);
    if (on) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current');
  });
  placeBubble(false);
}

/* Gelembung kaca di navbar: meluncur ke menu aktif, sedikit memipih saat bergerak seperti cairan */
const bubble = $('#navBubble');
let bubbleOn = null;
function placeBubble(instant) {
  const a = $('.nav__link.active');
  if (!bubble || !a) return;
  const pad = innerWidth <= 820 ? 4 : 8;
  const moved = bubbleOn && bubbleOn !== a;
  if (instant || !bubbleOn) bubble.classList.add('is-instant');
  bubble.style.setProperty('--bx', `${a.offsetLeft - pad / 2}px`);
  bubble.style.setProperty('--bw', `${a.offsetWidth + pad}px`);
  bubble.style.setProperty('--bh', `${a.offsetHeight + pad}px`);
  bubble.classList.add('is-set');
  if (bubble.classList.contains('is-instant')) { void bubble.offsetWidth; bubble.classList.remove('is-instant'); }
  else if (moved && !reduceMotion) { bubble.classList.remove('is-moving'); void bubble.offsetWidth; bubble.classList.add('is-moving'); }
  bubbleOn = a;
}
if (bubble) {
  placeBubble(true);
  new ResizeObserver(() => placeBubble(true)).observe($('#navMenu'));
  if (document.fonts) document.fonts.ready.then(() => placeBubble(true));
  bubble.addEventListener('animationend', e => { if (e.animationName === 'bubSquash') bubble.classList.remove('is-moving'); }, true);
}
navLinks.forEach(a => a.addEventListener('click', () => {
  setActive(a.getAttribute('href').slice(1));
  navLock = true; clearTimeout(lockT); lockT = setTimeout(() => { navLock = false; }, 1200);
}));
window.addEventListener('scrollend', () => { navLock = false; });
const spy = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting && !navLock) setActive(e.target.id); });
}, { rootMargin: '-45% 0px -50% 0px' });
['home', 'projects', 'skills', 'services', 'about', 'certs', 'contact'].forEach(id => { const s = document.getElementById(id); if (s) spy.observe(s); });

/* ---------- Reveal saat scroll (bertahap) ---------- */
const revealIO = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
}, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
$$('.reveal').forEach(el => {
  if (el.closest('.hero')) return;
  const sibs = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
  el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 5) * .08}s`);
  revealIO.observe(el);
});

/* ---------- Angka statistik ---------- */
const countIO = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, target = +el.dataset.count, from = target > 999 ? target - 30 : 0, t0 = performance.now();
    const step = now => {
      const p = Math.min((now - t0) / 1400, 1);
      el.textContent = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    countIO.unobserve(el);
  });
}, { threshold: .6 });
$$('[data-count]').forEach(el => countIO.observe(el));

/* ---------- Peran di hero: kata berganti dengan efek blur ---------- */
(function roleSwap() {
  const box = $('#roleSwap');
  const words = ['Full-Stack Developer', 'Back-End Developer', 'Frontend Developer', 'Roblox Game Dev'];
  if (!box || reduceMotion || !Element.prototype.animate) return;
  let i = 0;
  const tick = () => {
    i = (i + 1) % words.length;
    const old = box.firstElementChild, el = document.createElement('span');
    el.textContent = words[i]; box.appendChild(el);
    if (old) old.animate([{ opacity: 1, filter: 'blur(0px)', transform: 'none' }, { opacity: 0, filter: 'blur(10px)', transform: 'translateY(-45%)' }],
      { duration: 450, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' }).onfinish = () => old.remove();
    el.animate([{ opacity: 0, filter: 'blur(10px)', transform: 'translateY(45%)' }, { opacity: 1, filter: 'blur(0px)', transform: 'none' }],
      { duration: 650, delay: 220, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
  };
  onReady(() => setInterval(() => { if (!document.hidden) tick(); }, 2600));
})();

/* ---------- Kata besar di latar tiap bagian: "malu-malu" saat didekati kursor ----------
   Huruf terisi warna teks dari kiri sampai posisi kursor, lalu kembali kosong saat kursor pergi. */
(function shyWords() {
  if (isTouch) return;
  const words = $$('.bgword').map(el => {
    const text = el.textContent.trim();
    el.textContent = '';
    const letters = [...text].map(ch => {
      const s = document.createElement('span');
      s.className = 'bgword__ch'; s.dataset.ch = ch; s.textContent = ch;
      el.appendChild(s);
      return { el: s, f: 0, k: 0 };
    });
    return { el, letters, visible: false };
  });
  const io = new IntersectionObserver(es => es.forEach(e => { const w = words.find(x => x.el === e.target); if (w) w.visible = e.isIntersecting; }));
  words.forEach(w => io.observe(w.el));
  let mx = -1e4, my = -1e4, raf = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; kick(); }, { passive: true });
  addEventListener('scroll', kick, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mx = my = -1e4; kick(); });
  function frame() {
    raf = 0;
    let busy = false;
    words.forEach(w => {
      if (!w.visible) return;
      const r = w.el.getBoundingClientRect();
      const near = my > r.top - 70 && my < r.bottom + 70 && mx > r.left - 120 && mx < r.right + 120;
      w.letters.forEach(L => {
        const left = r.left + L.el.offsetLeft, width = L.el.offsetWidth || 1, cx = left + width / 2, cy = r.top + r.height / 2;
        const tf = near ? clamp((mx - left) / width, 0, 1) : 0;
        const tk = near && !reduceMotion ? Math.max(0, 1 - Math.hypot(mx - cx, (my - cy) * 1.4) / 230) : 0;
        L.f += (tf - L.f) * .16; L.k += (tk - L.k) * .14;
        if (Math.abs(tf - L.f) > .003 || Math.abs(tk - L.k) > .003) busy = true;
        L.el.style.setProperty('--f', (L.f * 100).toFixed(1) + '%');
        L.el.style.setProperty('--k', L.k.toFixed(3));
        L.el.style.setProperty('--dir', mx < cx ? -1 : 1);
      });
    });
    if (busy) kick();
  }
})();

/* ---------- Judul: tiap kata naik dari balik masker saat terlihat ---------- */
(function splitTitles() {
  $$('.section__title, .hero__title').forEach(h => {
    let wi = 0;
    const wrap = text => {
      const frag = document.createDocumentFragment();
      text.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(' '); return; }
        const w = document.createElement('span'), s = document.createElement('span');
        w.className = 'w'; s.textContent = part; s.style.setProperty('--wi', wi++);
        w.append(s); frag.append(w);
      });
      return frag;
    };
    [...h.childNodes].forEach(node => {
      if (node.nodeType === 3) node.replaceWith(wrap(node.textContent));
      else if (node.nodeType === 1 && !node.children.length) { const t = node.textContent; node.textContent = ''; node.append(wrap(t)); }
    });
  });
})();

/* grid kartu muncul berurutan + garis cahaya pembatas bagian */
$$('.stagger').forEach(g => { [...g.children].forEach((c, i) => c.style.setProperty('--i', i % 6)); revealIO.observe(g); });
$$('.beam').forEach(b => revealIO.observe(b));

/* ---------- Latar asap: simulasi fluida (WebGL2) ----------
   Asap naik dari bawah layar; gerakan kursor mendorong udaranya sehingga asap ikut teraduk.
   Langkah tiap frame: gaya apung → vortisitas → tekanan (fluida tak termampatkan) → adveksi.
   Kalau WebGL2/tekstur float tidak ada, kanvas dihapus dan gradien CSS (.smoke-fallback) yang tampil. */
const smoke = (function () {
  const cv = $('#smoke');
  const none = { redraw() {}, push() {} };
  if (!cv) return none;
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { cv.remove(); return none; }

  const VS = `#version 300 es
in vec2 aPos; uniform vec2 uTx;
out vec2 vUv, vL, vR, vT, vB;
void main(){ vUv = aPos*.5+.5; vL = vUv-vec2(uTx.x,0.); vR = vUv+vec2(uTx.x,0.); vT = vUv+vec2(0.,uTx.y); vB = vUv-vec2(0.,uTx.y); gl_Position = vec4(aPos,0.,1.); }`;
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv, vL, vR, vT, vB; uniform vec2 uTx; out vec4 o;
`;
  const NOISE = `
float hash(vec2 p){ p = fract(p*vec2(234.34,435.35)); p += dot(p, p+34.23); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), u.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 r = mat2(1.6,1.2,-1.2,1.6); for (int i = 0; i < 4; i++){ v += a*noise(p); p = r*p; a *= .5; } return v; }
`;
  const SRC = {
    // tambahkan gumpalan gaussian (untuk kecepatan maupun asap)
    splat: `uniform sampler2D uSrc; uniform vec2 uPt; uniform vec3 uVal; uniform float uR, uAsp;
void main(){ vec2 d = vUv-uPt; d.x *= uAsp; o = vec4(texture(uSrc,vUv).xyz + uVal*exp(-dot(d,d)/uR), 1.); }`,
    // gaya apung: asap yang padat naik, ditambah angin samping yang pelan berubah
    force: `uniform sampler2D uVel, uDye; uniform float uDt, uTime, uRise, uWind;
void main(){ vec2 v = texture(uVel,vUv).xy; float d = min(texture(uDye,vUv).r, 1.6);
  v.y += uDt*d*uRise;
  v.x += uDt*d*uWind*sin(uTime*.45 + vUv.y*6.5 + vUv.x*2.7);
  o = vec4(v,0.,1.); }`,
    curl: `uniform sampler2D uVel;
void main(){ float L = texture(uVel,vL).y, R = texture(uVel,vR).y, T = texture(uVel,vT).x, B = texture(uVel,vB).x; o = vec4(.5*(R-L-T+B),0.,0.,1.); }`,
    // vortisitas: mengembalikan pusaran kecil yang hilang karena grid kasar (asap jadi bergulung)
    vort: `uniform sampler2D uVel, uCurl; uniform float uDt, uK;
void main(){ float L = texture(uCurl,vL).x, R = texture(uCurl,vR).x, T = texture(uCurl,vT).x, B = texture(uCurl,vB).x, C = texture(uCurl,vUv).x;
  vec2 f = .5*vec2(abs(T)-abs(B), abs(R)-abs(L)); f /= length(f)+1e-4; f *= uK*C; f.y = -f.y;
  o = vec4(clamp(texture(uVel,vUv).xy + f*uDt, -1000., 1000.), 0., 1.); }`,
    div: `uniform sampler2D uVel;
void main(){ vec2 C = texture(uVel,vUv).xy; float L = texture(uVel,vL).x, R = texture(uVel,vR).x, T = texture(uVel,vT).y, B = texture(uVel,vB).y;
  if (vL.x < 0.) L = -C.x; if (vR.x > 1.) R = -C.x; if (vT.y > 1.) T = -C.y; if (vB.y < 0.) B = -C.y;
  o = vec4(.5*(R-L+T-B),0.,0.,1.); }`,
    scale: `uniform sampler2D uSrc; uniform float uK; void main(){ o = uK*texture(uSrc,vUv); }`,
    jacobi: `uniform sampler2D uP, uDiv;
void main(){ float L = texture(uP,vL).x, R = texture(uP,vR).x, T = texture(uP,vT).x, B = texture(uP,vB).x;
  o = vec4((L+R+T+B-texture(uDiv,vUv).x)*.25,0.,0.,1.); }`,
    grad: `uniform sampler2D uP, uVel;
void main(){ float L = texture(uP,vL).x, R = texture(uP,vR).x, T = texture(uP,vT).x, B = texture(uP,vB).x;
  o = vec4(texture(uVel,vUv).xy - vec2(R-L,T-B), 0., 1.); }`,
    advect: `uniform sampler2D uVel, uSrc; uniform vec2 uVtx; uniform float uDt, uDiss;
void main(){ vec2 p = vUv - uDt*texture(uVel,vUv).xy*uVtx; o = texture(uSrc,p)/(1.+uDiss*uDt); }`,
    // sumber asap: pola noise yang bergerak di bagian bawah layar
    emit: `uniform sampler2D uSrc; uniform float uAsp, uTime, uDt, uAmt;
${NOISE}
void main(){ vec2 p = vec2(vUv.x*uAsp*2.6, vUv.y*2.);
  float a = fbm(p + vec2(uTime*.11, -uTime*.07));
  float b = fbm(p*2.2 + vec2(-uTime*.09, uTime*.13) + a*2.1);
  float pat = smoothstep(.38, .8, a*.62 + b*.5);
  float band = 1. - smoothstep(0., .42, vUv.y);
  o = vec4(texture(uSrc,vUv).r + pat*band*uAmt*uDt, 0., 0., 1.); }`,
    // tampilan: kepadatan asap → warna (mengikuti tema), plus garis kecepatan yang memancar
    // dari belakang kartu ID dan melesat keluar (hanya terasa di hero, memudar saat digulir)
    show: `uniform sampler2D uDye; uniform vec3 uBg, uLo, uLo2, uHi, uLn; uniform float uAmt, uMix, uLines, uAdd, uTime, uAsp; uniform vec2 uC;
void main(){ float a = 1. - exp(-texture(uDye,vUv).r*uAmt);
  vec3 lo = mix(uLo, uLo2, smoothstep(.1, 1., vUv.x*.75 + a*.35));
  vec3 c = mix(uBg, lo, smoothstep(0., .5, a));
  c = mix(c, uHi, smoothstep(.42, 1., a)*uMix);
  vec2 q = vUv-.5; c = mix(c, uBg, clamp(dot(q,q)*.45, 0., .28));
  if (uLines > .001) {
    vec2 d = (vUv-uC)*vec2(uAsp, 1.);
    float r = length(d), an = atan(d.y, d.x)/6.28318 + .5, n = 84.;
    float id = floor(an*n), f = fract(an*n);
    float h = hash2(vec2(id, 7.31)), h2 = hash2(vec2(id, 1.7));
    float w = mix(.08, .3, h*h);
    float ray = 1. - smoothstep(w*.45, w, abs(f-.5)*2.);
    float s = fract(r*(.6+h2*.9) - uTime*(.3+h*.55) + h*9.);
    float seg = smoothstep(0., .05, s)*(1. - smoothstep(.2+.3*h2, .5+.35*h2, s));
    float L = ray*seg*step(.38, h2)*smoothstep(.08, .5, r)*(.6 + .4*smoothstep(0., .3, a))*uLines;
    L += exp(-r*r*14.)*.16*uLines;
    c = mix(c, uLn, L*(1.-uAdd)) + uLn*L*uAdd;
  }
  c += (hash2(gl_FragCoord.xy)-.5)/255.;
  o = vec4(c, 1.); }`,
  };
  SRC.show = 'float hash2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }\n' + SRC.show;

  let progs;
  try {
    const compile = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VS);
    progs = {};
    for (const k in SRC) {
      const p = gl.createProgram();
      gl.attachShader(p, vs); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD + SRC[k]));
      gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      p.u = {}; progs[k] = p;
    }
  } catch (err) { console.warn('Asap fluida dimatikan:', err); cv.remove(); return none; }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  let cur;
  const use = p => { cur = p; gl.useProgram(p); };
  const U = n => (n in cur.u ? cur.u[n] : (cur.u[n] = gl.getUniformLocation(cur, n)));
  const f1 = (n, a) => gl.uniform1f(U(n), a);
  const f2 = (n, a, b) => gl.uniform2f(U(n), a, b);
  const f3 = (n, a) => gl.uniform3f(U(n), a[0], a[1], a[2]);
  const tex = (n, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform1i(U(n), i); };

  const target = (w, h) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo');
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  };
  const pair = (w, h) => {
    const d = { r: target(w, h), w: target(w, h), swap() { const t = d.r; d.r = d.w; d.w = t; } };
    return d;
  };
  const free = t => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
  const draw = t => {
    if (t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // warna per tema: latar, asap tipis, asap pekat, garis kecepatan (add 1 = cahaya ditambahkan, 0 = tinta dicampur)
  const PALETTE = {
    // ungu: asap tipis violet → magenta (kiri ke kanan), asap pekat lavender terang
    dark:  { bg: [.027, .016, .051], lo: [.34, .08, .62], lo2: [.62, .08, .55], hi: [.97, .62, 1], amt: 1.2, mix: .72, emit: 2.15, ln: [.85, .3, 1], lines: .34, add: 1 },
    light: { bg: [1, .961, .953], lo: [1, .76, .76], lo2: [1, .76, .76], hi: [.76, .04, .14], amt: 1.05, mix: .78, emit: 1.8, ln: [.86, .1, .2], lines: .24, add: 0 },  // merah
  };
  let pal = PALETTE[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
  let t = 0;

  // pusat garis kecepatan mengikuti kartu ID (dibaca tiap beberapa frame saja)
  const card = $('#idcard');
  let cX = .78, cY = .55, cTick = 0;
  function trackCard() {
    if (!card || (cTick++ % 4)) return;
    const b = card.getBoundingClientRect();
    if (!b.width) return;
    cX += ((b.left + b.width / 2) / innerWidth - cX) * .5;
    cY += ((1 - (b.top + b.height * .35) / innerHeight) - cY) * .5;
  }

  let vel, dye, prs, divT, curlT, aspect = 0, quality = 1;
  const dims = s => { const a = innerWidth / innerHeight; return a >= 1 ? [Math.round(s * a), s] : [s, Math.round(s / a)]; };
  function build(force) {
    const a = innerWidth / innerHeight;
    if (!force && vel && Math.abs(a / aspect - 1) < .15) return;
    aspect = a;
    if (vel) [vel.r, vel.w, dye.r, dye.w, prs.r, prs.w, divT, curlT].forEach(free);
    const small = Math.min(innerWidth, innerHeight) < 600;
    const [sw, sh] = dims(Math.round((small ? 96 : 128) * quality));
    const [dw, dh] = dims(Math.round((small ? 288 : 400) * quality));
    vel = pair(sw, sh); prs = pair(sw, sh); divT = target(sw, sh); curlT = target(sw, sh);
    dye = pair(dw, dh);
    for (let i = 0; i < 90; i++) step(1 / 60, i / 60);   // isi asap dulu supaya tidak mulai dari layar kosong
  }
  function sizeCanvas() {
    const s = innerWidth > 1600 ? .5 : innerWidth > 900 ? .6 : .7;
    cv.width = Math.max(1, Math.round(innerWidth * s));
    cv.height = Math.max(1, Math.round(innerHeight * s));
  }

  function splat(t, x, y, val, r) {
    use(progs.splat); f2('uTx', 1 / t.r.w, 1 / t.r.h);
    tex('uSrc', t.r, 0); f2('uPt', x, y); f3('uVal', val); f1('uR', r); f1('uAsp', innerWidth / innerHeight);
    draw(t.w); t.swap();
  }

  function step(dt, time) {
    const tx = 1 / vel.r.w, ty = 1 / vel.r.h;
    use(progs.force); f2('uTx', tx, ty); tex('uVel', vel.r, 0); tex('uDye', dye.r, 1);
    f1('uDt', dt); f1('uTime', time); f1('uRise', 15); f1('uWind', 8); draw(vel.w); vel.swap();

    use(progs.curl); f2('uTx', tx, ty); tex('uVel', vel.r, 0); draw(curlT);
    use(progs.vort); f2('uTx', tx, ty); tex('uVel', vel.r, 0); tex('uCurl', curlT, 1); f1('uDt', dt); f1('uK', 24); draw(vel.w); vel.swap();

    use(progs.div); f2('uTx', tx, ty); tex('uVel', vel.r, 0); draw(divT);
    use(progs.scale); f2('uTx', tx, ty); tex('uSrc', prs.r, 0); f1('uK', .8); draw(prs.w); prs.swap();
    use(progs.jacobi); f2('uTx', tx, ty); tex('uDiv', divT, 1);
    for (let i = 0; i < 20; i++) { tex('uP', prs.r, 0); draw(prs.w); prs.swap(); }
    use(progs.grad); f2('uTx', tx, ty); tex('uP', prs.r, 0); tex('uVel', vel.r, 1); draw(vel.w); vel.swap();

    use(progs.advect); f2('uTx', tx, ty); f2('uVtx', tx, ty); f1('uDt', dt);
    tex('uVel', vel.r, 0); tex('uSrc', vel.r, 1); f1('uDiss', .5); draw(vel.w); vel.swap();
    f2('uTx', 1 / dye.r.w, 1 / dye.r.h); tex('uVel', vel.r, 0); tex('uSrc', dye.r, 1); f1('uDiss', .62); draw(dye.w); dye.swap();

    use(progs.emit); f2('uTx', 1 / dye.r.w, 1 / dye.r.h); tex('uSrc', dye.r, 0);
    f1('uAsp', innerWidth / innerHeight); f1('uTime', time); f1('uDt', dt); f1('uAmt', pal.emit); draw(dye.w); dye.swap();
  }
  function show() {
    use(progs.show); f2('uTx', 1 / cv.width, 1 / cv.height); tex('uDye', dye.r, 0);
    f3('uBg', pal.bg); f3('uLo', pal.lo); f3('uLo2', pal.lo2); f3('uHi', pal.hi); f1('uAmt', pal.amt); f1('uMix', pal.mix);
    trackCard();
    f3('uLn', pal.ln); f1('uAdd', pal.add); f1('uLines', pal.lines * Math.max(0, 1 - scrollY / (innerHeight * 1.1)));
    f1('uTime', t); f1('uAsp', innerWidth / innerHeight); f2('uC', cX, cY);
    draw(null);
  }

  try { sizeCanvas(); build(true); show(); }
  catch (err) { console.warn('Asap fluida dimatikan:', err); cv.remove(); return none; }

  // kursor / jari: dorongan kecepatan + sedikit asap di jejaknya
  const moves = [], impulses = [];
  let px = null, py = null;
  window.addEventListener('pointermove', e => {
    const x = e.clientX / innerWidth, y = 1 - e.clientY / innerHeight;
    if (px !== null) moves.push([x, y, x - px, y - py]);
    if (moves.length > 12) moves.shift();
    px = x; py = y;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { px = py = null; });

  let running = !document.hidden, last = performance.now(), avg = 1 / 60, frames = 0;
  function frame(now) {
    if (!running) return;
    const raw = (now - last) / 1000; last = now;
    const dt = Math.min(raw, 1 / 30);
    t += dt;
    // rata-rata frame lambat (GPU lemah)? turunkan resolusi sekali saja
    if (quality === 1 && raw < .25) {
      avg = avg * .95 + raw * .05;
      if (++frames > 150 && avg > .036) { quality = .6; build(true); }
    }
    while (moves.length) {
      const [x, y, dx, dy] = moves.shift();
      const vx = clamp(dx * 6000, -900, 900), vy = clamp(dy * 6000, -900, 900);
      splat(vel, x, y, [vx, vy, 0], .0016);
      splat(dye, x, y, [Math.min(.35, Math.hypot(dx, dy) * 9), 0, 0], .0011);
    }
    while (impulses.length) {   // benda lain yang bergerak (kartu ID) juga mendorong udara
      const [x, y, dx, dy, r] = impulses.shift();
      splat(vel, x, y, [clamp(dx * 6000, -700, 700), clamp(dy * 6000, -700, 700), 0], r);
    }
    step(dt, t);
    show();
    requestAnimationFrame(frame);
  }

  if (reduceMotion) return { redraw: show, push() {} };   // gerak dikurangi: tampilkan satu bingkai asap diam saja
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => {
    const was = running; running = !document.hidden;
    if (running && !was) { last = performance.now(); requestAnimationFrame(frame); }
  });
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { sizeCanvas(); build(false); show(); }, 150); });
  window.addEventListener('scroll', () => {
    cv.style.opacity = (1 - Math.min(scrollY / innerHeight, 1) * .45).toFixed(3);
  }, { passive: true });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; cv.remove(); });

  return {
    redraw() {
      pal = PALETTE[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'];
      show();
    },
    // dorong asap dari posisi layar (px) dengan kecepatan px per frame; r = jari-jari (satuan tinggi layar²)
    push(x, y, dx, dy, r) {
      if (impulses.length < 12) impulses.push([x / innerWidth, 1 - y / innerHeight, dx / innerWidth, -dy / innerHeight, r]);
    },
  };
})();

/* ---------- Tema ungu (gelap) / merah (terang) ----------
   Ganti tema seperti layar ganti skin di game: cat putih meledak dari tombol, layar jadi putih,
   lalu catnya pecah berkeping-keping dan memperlihatkan tema baru (shader WebGL2 di kanvas sementara).
   Tanpa WebGL2: cipratan cair lewat View Transitions API, atau tirai biasa. */
(function theme() {
  const root = document.documentElement, btn = $('#themeBtn'), meta = $('meta[name="theme-color"]');
  if (!btn) return;
  const BG = { dark: '#07040d', light: '#fff5f3' };
  const current = () => (root.dataset.theme === 'light' ? 'light' : 'dark');
  const label = () => {
    const light = current() === 'light';
    btn.setAttribute('aria-label', light ? 'Ganti ke tema ungu (gelap)' : 'Ganti ke tema merah (terang)');
    btn.setAttribute('aria-pressed', String(light));
  };

  // efek cat: 1) ledakan cat bertepi bergerigi + tetesan + garis yang terlempar, 2) layar putih penuh
  // (tema diganti di sini, tak terlihat), 3) cat pecah jadi kepingan (ambang noise) dari titik klik ke tepi
  const paint = (function () {
    let cv = null, gl = null, failed = false;
    const U = {};
    const VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0., 1.); }`;
    const FS = `#version 300 es
precision highp float;
uniform vec2 uRes, uO; uniform float uS, uGrow, uMelt, uFar, uSeed, uShade; uniform vec3 uShadeCol;
out vec4 o;
float hash(vec2 p){ p = fract(p*vec2(234.34,435.35)); p += dot(p, p+34.23); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), u.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6,1.2,-1.2,1.6); for (int i = 0; i < 5; i++){ v += a*noise(p); p = m*p; a *= .5; } return v; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y)/uS;
  vec2 d = px - uO; float r = length(d); vec2 dir = d/max(r, 1e-3);
  float H = uRes.y/uS, a, sh;
  if (uMelt <= 0.) {
    float g = uGrow;
    float R = uFar*1.32*g;
    float Re = R*(1. + .16*(fbm(dir*2.3 + uSeed) - .5) + .11*(fbm(dir*9. + uSeed*2.) - .5) + .07*(noise(dir*42. + uSeed*3.) - .5));
    a = 1. - smoothstep(Re - 1.2, Re + 1.2, r);
    float cs = max(H*.05, 18.);
    vec2 gp = px/cs, ci = floor(gp), cf = fract(gp);
    float h = hash(ci + uSeed);
    vec2 cp = vec2(hash(ci + 3.1), hash(ci + 7.7))*.6 + .2;
    float cr = length((ci + cp)*cs - uO), rad = .1 + .22*hash(ci + 1.3);
    float band = step(Re, cr)*step(cr, Re*(1.04 + .2*h) + 8.);
    float dd = length(cf - cp) + .09*(noise(cf*5. + ci*1.7) - .5);
    float drop = (1. - smoothstep(rad - 1.5/cs, rad + 1.5/cs, dd))*band*step(.64, h)*step(.06, g);
    a = max(a, drop);
    float an = atan(d.y, d.x)/6.28318 + .5, n = 150.;
    float sid = floor(an*n), sf = fract(an*n), s1 = hash(vec2(sid, uSeed + 2.));
    float len = Re*(1. + (.06 + .42*fract(s1*7.))*mix(.35, 1., smoothstep(.2, .8, g)));
    float tl = clamp((r - Re*.96)/max(len - Re*.96, 1.), 0., 1.);
    float wd = max((.18 + .3*fract(s1*13.))*(1. - tl), 1e-3);
    float stk = step(.72, s1)*step(Re*.95, r)*step(r, len)*(1. - smoothstep(wd*.55, wd, abs(sf - .5)*2.));
    a = max(a, stk);
    sh = (1. - smoothstep(Re, Re + 22., r))*(1. - a);
  } else {
    vec2 q = px/H;
    float F = .5*fbm(q*2.6 + uSeed*1.7) + .26*fbm(q*8. + uSeed) + .1*noise(q*38. + uSeed*2.) + .34*clamp(r/uFar, 0., 1.);
    float th = mix(.16, .93, uMelt), w = max(fwidth(F), 1e-4)*1.1;
    a = smoothstep(th - w, th + w, F);
    sh = smoothstep(th - .035, th, F)*(1. - a);
  }
  float sa = sh*uShade;
  o = vec4(vec3(a) + uShadeCol*sa, a + sa);   // alpha premultiplied: cat putih + bayangan tipis warna tema
}`;
    function init() {
      if (gl) return true;
      if (failed) return false;
      try {
        cv = document.createElement('canvas');
        cv.className = 'paint-fx'; cv.setAttribute('aria-hidden', 'true');
        gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
        if (!gl) throw new Error('WebGL2 tidak tersedia');
        const sh = (type, src) => {
          const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
          return s;
        };
        const p = gl.createProgram();
        gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
        gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
        gl.useProgram(p);
        for (const n of ['uRes', 'uO', 'uS', 'uGrow', 'uMelt', 'uFar', 'uSeed', 'uShade', 'uShadeCol']) U[n] = gl.getUniformLocation(p, n);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; gl = null; });
        return true;
      } catch (err) { console.warn('Efek cat dimatikan:', err); failed = true; gl = null; return false; }
    }
    const GROW = 340, HOLD = 160, MELT = 600;
    // bayangan di tepi cat mengikuti latar di bawahnya, supaya cat putih tetap terlihat di tema terang
    const SHADE = { dark: [[.06, 0, .12], .32], light: [[.5, .03, .1], .17] };
    const shade = t => { gl.uniform3f(U.uShadeCol, ...SHADE[t][0]); gl.uniform1f(U.uShade, SHADE[t][1]); };
    // jalankan efek dari (cx, cy); onCovered dipanggil saat layar tertutup penuh. Mengembalikan Promise, atau null bila tidak bisa.
    const run = function (cx, cy, from, to, onCovered) {
      if (!init()) return null;
      const W = innerWidth, H = innerHeight;
      const s = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2.4e6 / (W * H)));
      cv.width = Math.max(1, Math.round(W * s)); cv.height = Math.max(1, Math.round(H * s));
      document.body.appendChild(cv);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uS, cv.width / W);
      gl.uniform2f(U.uO, cx, cy);
      gl.uniform1f(U.uFar, Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)));
      gl.uniform1f(U.uSeed, Math.random() * 50);
      shade(from);
      return new Promise(resolve => {
        const t0 = performance.now();
        let covered = false;
        (function frame(now) {
          const el = Math.max(0, now - t0);
          const g = Math.min(el / GROW, 1), m = clamp((el - GROW - HOLD) / MELT, 0, 1);
          if (g >= 1 && !covered) { covered = true; shade(to); try { onCovered(); } catch (err) { console.error(err); } }
          if (gl) {
            gl.uniform1f(U.uGrow, g);
            gl.uniform1f(U.uMelt, m > 0 ? 1 - Math.pow(1 - m, 1.3) : 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          if (m < 1 && gl) requestAnimationFrame(frame);
          else { if (!covered) onCovered(); cv.remove(); resolve(); }
        })(t0);
      });
    };
    run.warm = init;   // kompilasi shader lebih awal supaya klik pertama tidak tersendat
    return run;
  })();
  if (!reduceMotion) onReady(() => (window.requestIdleCallback || setTimeout)(() => paint.warm(), { timeout: 3000 }));
  function apply(t, save) {
    root.dataset.theme = t;
    if (meta) meta.setAttribute('content', BG[t]);
    if (save) { try { localStorage.setItem('theme', t); } catch (e) {} }
    label();
    smoke.redraw();
  }
  label();

  // ikuti setelan sistem selama pengunjung belum memilih sendiri
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', e => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) {}
    if (!saved) apply(e.matches ? 'light' : 'dark', false);
  });

  // bentuk cipratan cair: gumpalan bertepi bergelombang halus (kurva Catmull-Rom) + tetesan bulat
  // di depan tepinya yang ikut tertelan saat gumpalan membesar dari (cx, cy)
  function splashFrames(cx, cy) {
    const W = innerWidth, H = innerHeight, TAU = Math.PI * 2;
    const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
    const N = 28, STEPS = 20;
    const waves = [3, 5, 8].map((k, i) => ({ k, a: [.09, .06, .035][i] * (.7 + Math.random() * .6), ph: Math.random() * TAU, sp: (Math.random() - .5) * 5 }));
    const drops = [];
    for (let i = 0; i < 11; i++) drops.push({ a: Math.random() * TAU, d: 1.04 + Math.random() * .32, s: .035 + Math.random() * .075 });
    const f = v => v.toFixed(1);
    const out = [];
    for (let st = 0; st <= STEPS; st++) {
      const t = st / STEPS;
      const R = far * 1.18 * (1 - Math.pow(1 - t, 2.6));
      const wob = 1 - t * .8;                 // tepi paling bergelombang di awal, lalu membulat
      const pts = [];
      for (let i = 0; i < N; i++) {
        const th = (i / N) * TAU;
        let m = 1;
        for (const w of waves) m += w.a * wob * Math.sin(w.k * th + w.ph + w.sp * t);
        pts.push([cx + Math.cos(th) * R * m, cy + Math.sin(th) * R * m]);
      }
      let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
      for (let i = 0; i < N; i++) {           // Catmull-Rom tertutup → kurva Bezier
        const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
        d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
      }
      d += 'Z';
      for (const p of drops) {                 // tetesan: lingkaran dari 4 busur Bezier
        const r = R * p.s, k = r * .5523, ox = cx + Math.cos(p.a) * R * p.d, oy = cy + Math.sin(p.a) * R * p.d;
        d += `M${f(ox + r)} ${f(oy)}C${f(ox + r)} ${f(oy + k)} ${f(ox + k)} ${f(oy + r)} ${f(ox)} ${f(oy + r)}` +
          `C${f(ox - k)} ${f(oy + r)} ${f(ox - r)} ${f(oy + k)} ${f(ox - r)} ${f(oy)}` +
          `C${f(ox - r)} ${f(oy - k)} ${f(ox - k)} ${f(oy - r)} ${f(ox)} ${f(oy - r)}` +
          `C${f(ox + k)} ${f(oy - r)} ${f(ox + r)} ${f(oy - k)} ${f(ox + r)} ${f(oy)}Z`;
      }
      out.push(`path('${d}')`);
    }
    return out;
  }

  let busy = false;
  btn.addEventListener('click', e => {
    if (busy) return;
    const next = current() === 'light' ? 'dark' : 'light';
    const r = btn.getBoundingClientRect();
    const cx = e.detail > 0 && e.clientX ? e.clientX : r.left + r.width / 2;
    const cy = e.detail > 0 && e.clientY ? e.clientY : r.top + r.height / 2;
    if (reduceMotion) { apply(next, true); return; }
    busy = true;
    const fx = paint(cx, cy, current(), next, () => apply(next, true));
    if (fx) { fx.then(() => { busy = false; }); return; }
    const frames = splashFrames(cx, cy), opts = { duration: 720, easing: 'linear' };
    if (document.startViewTransition) {
      const vt = document.startViewTransition(() => apply(next, true));
      vt.ready.then(() => root.animate({ clipPath: frames }, { ...opts, pseudoElement: '::view-transition-new(root)' })).catch(() => {});
      vt.finished.finally(() => { busy = false; });
      return;
    }
    const wipe = document.createElement('div');
    wipe.className = 'theme-wipe';
    wipe.style.background = BG[next];
    document.body.appendChild(wipe);
    const anim = wipe.animate({ clipPath: frames }, opts);
    anim.onfinish = () => {
      apply(next, true);
      wipe.animate({ opacity: [1, 0] }, { duration: 220, easing: 'ease-out' }).onfinish = () => { wipe.remove(); busy = false; };
    };
  });
})();

/* ---------- Kartu ID bertali: simulasi fisika (tali Verlet + kartu kaku) ----------
   Tali tergantung dari atas, kartu bisa ditarik, dilempar, berayun, dan berputar 3D. */
(function lanyard() {
  const stage = $('#stage'), card = $('#idcard'), band = $('#strapPath'), edge = $('#strapEdge'), hook = $('#stageHook');
  if (!stage || !card || !band) return;
  const front = $('.idcard__face--front', card);
  const N = 14;           // jumlah titik tali (termasuk jangkar)
  const CLIP = 22;        // jarak ujung tali (cincin klip) ke tepi atas kartu
  const G = 2400;         // gravitasi (px/detik²)
  const STEP = 1 / 120;   // langkah simulasi tetap
  const ITER = 14;
  const P = [];
  let B = null, cardW = 0, cardH = 0, H = 0, seg = 0, ropeLen = 0;
  const anchor = { x: 0, y: 0 };
  let grab = null, visible = true, active = false, acc = 0, last = performance.now();
  let spin = 0, spinV = 0, tiltX = 0, tiltY = 0, mouseX = .5, mouseY = .5, prevCx = null;
  let flip = 0, flipV = 0, flipTo = 0, down = null;   // balik kartu (0° depan, 180° QR Instagram)
  let sRect = null, prevPush = null;                   // untuk mendorong asap saat kartu bergerak
  const updRect = () => { sRect = stage.getBoundingClientRect(); };
  window.addEventListener('scroll', updRect, { passive: true });
  const back = $('.idcard__face--back', card), igLink = $('.idcard__iglink', card);

  const pt = (x, y, im) => ({ x, y, ox: x, oy: y, im });

  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight, mobile = innerWidth <= 960;
    cardW = card.offsetWidth; cardH = front.offsetHeight; H = CLIP + cardH;
    anchor.x = w / 2; anchor.y = 6;
    const restTop = mobile ? 96 : Math.max(110, (h - cardH) / 2 - 24);
    ropeLen = restTop - CLIP - anchor.y;
    seg = ropeLen / (N - 1);
    // posisi awal: tali miring ke kanan, jadi kartu langsung berayun masuk saat halaman siap
    const ang = (reduceMotion ? 0 : 38) * Math.PI / 180;
    P.length = 0;
    for (let i = 0; i < N; i++) {
      const d = seg * i;
      P.push(pt(anchor.x + Math.sin(ang) * d, anchor.y + Math.cos(ang) * d, i === 0 ? 0 : i === N - 1 ? .25 : 1));
    }
    const T = P[N - 1];
    B = pt(T.x + Math.sin(ang) * H, T.y + Math.cos(ang) * H, .25);
    hook.style.left = anchor.x + 'px'; hook.style.top = anchor.y + 'px';
    updRect(); prevPush = null;
    if (reduceMotion) { for (let k = 0; k < 400; k++) step(); }
    render(true);
  }

  function solve(a, b, len, rope) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
    if (rope && d <= len) return;          // tali boleh kendur, tidak mendorong
    const w = a.im + b.im; if (!w) return;
    const k = (d - len) / d / w;
    a.x += dx * k * a.im; a.y += dy * k * a.im;
    b.x -= dx * k * b.im; b.y -= dy * k * b.im;
  }

  function pin() {   // titik yang dipegang mengikuti pointer, kartu tetap bebas berputar di sekitarnya
    const T = P[N - 1], t = grab.t;
    const dx = B.x - T.x, dy = B.y - T.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, nx = uy, ny = -ux;
    let tx = grab.x - nx * grab.lx, ty = grab.y - ny * grab.lx;
    const ax = tx - anchor.x, ay = ty - anchor.y, reach = (ropeLen + t * H) * 1.3, dist = Math.hypot(ax, ay);
    if (dist > reach) { tx = anchor.x + ax / dist * reach; ty = anchor.y + ay / dist * reach; }
    const gx = T.x * (1 - t) + B.x * t, gy = T.y * (1 - t) + B.y * t;
    const cx = tx - gx, cy = ty - gy, den = (1 - t) * (1 - t) * T.im + t * t * B.im;
    T.x += cx * (1 - t) * T.im / den; T.y += cy * (1 - t) * T.im / den;
    B.x += cx * t * B.im / den; B.y += cy * t * B.im / den;
  }

  function step() {
    const g = G * STEP * STEP;
    const all = [...P, B];
    for (const p of all) {
      if (!p.im) continue;
      let vx = (p.x - p.ox) * .993, vy = (p.y - p.oy) * .993;
      const sp = Math.hypot(vx, vy);
      if (sp > 38) { vx *= 38 / sp; vy *= 38 / sp; }   // lemparan terlalu kencang dibatasi
      p.ox = p.x; p.oy = p.y; p.x += vx; p.y += vy + g;
    }
    flipV += (flipTo - flip) * .0176; flipV *= .883; flip += flipV;   // pegas balik kartu (per langkah tetap, jadi sama cepat di layar 60/120 Hz)
    for (let k = 0; k < ITER; k++) {
      for (let i = 0; i < N - 1; i++) solve(P[i], P[i + 1], seg, true);
      solve(P[N - 1], B, H, false);
      if (grab) pin();
      P[0].x = anchor.x; P[0].y = anchor.y;
    }
  }

  function render(snap) {
    // tali: kurva halus lewat titik-titik
    let d = `M${P[0].x.toFixed(1)} ${P[0].y.toFixed(1)}`;
    for (let i = 1; i < N - 1; i++) {
      const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2;
      d += ` Q${P[i].x.toFixed(1)} ${P[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    d += ` L${P[N - 1].x.toFixed(1)} ${P[N - 1].y.toFixed(1)}`;
    band.setAttribute('d', d); edge.setAttribute('d', d);

    const T = P[N - 1], dx = B.x - T.x, dy = B.y - T.y;
    const phi = Math.atan2(-dx, dy) * 180 / Math.PI;
    // kartu yang berayun / diseret mendorong asap di belakangnya (seperti kursor)
    const mx = (T.x + B.x) / 2, my = (T.y + B.y) / 2;
    if (!snap && prevPush && sRect) {
      const ux = mx - prevPush[0], uy = my - prevPush[1], bx = B.x - prevPush[2], by = B.y - prevPush[3];
      if (ux * ux + uy * uy > .2) smoke.push(sRect.left + mx, sRect.top + my, ux, uy, .006);
      if (bx * bx + by * by > .2) smoke.push(sRect.left + B.x, sRect.top + B.y, bx, by, .004);
    }
    prevPush = [mx, my, B.x, B.y];
    // putaran 3D dari kecepatan horizontal kartu: ayunan pelan = goyang, lemparan kencang = kartu terbalik
    const cx = (T.x + B.x) / 2;
    const vx = prevCx === null || snap ? 0 : cx - prevCx; prevCx = cx;
    if (!reduceMotion) {
      spinV += vx * .11 - spin * .018; spinV *= .92; spin += spinV;
      const tx = grab ? 0 : (mouseY - .5) * -10, ty = grab ? 0 : (mouseX - .5) * 14;
      tiltX += (tx - tiltX) * .08; tiltY += (ty - tiltY) * .08;
    } else flip = flipTo;
    card.style.transform =
      `translate(${T.x.toFixed(1)}px, ${T.y.toFixed(1)}px) rotate(${phi.toFixed(2)}deg) translateY(${(CLIP + cardH / 2).toFixed(1)}px) ` +
      `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(spin + tiltY + flip).toFixed(2)}deg) translate(${(-cardW / 2).toFixed(1)}px, ${(-cardH / 2).toFixed(1)}px)`;
    card.style.setProperty('--shine', `${clamp(20 + spin * .5 + phi * 1.4 + tiltY * 2, -40, 90).toFixed(1)}%`);
  }

  const toLocal = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function toggleFlip() {
    const show = flipTo === 0;
    flipTo = show ? 180 : 0;
    card.classList.toggle('is-flipped', show);
    front.setAttribute('aria-hidden', String(show));
    back.setAttribute('aria-hidden', String(!show));
    if (igLink) igLink.tabIndex = show ? 0 : -1;
    active = true;
    if (reduceMotion) render(true);
  }
  card.addEventListener('keydown', e => {
    if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleFlip(); }
  });
  // tahan lama di sisi depan = foto jadi graphite penuh (tahan lagi untuk kembali); klik singkat = balik kartu
  const photoBox = $('.profile-reveal', front);
  let holdT = 0, held = false;
  const holdStop = () => { clearTimeout(holdT); };
  const holdStart = e => {
    held = false; holdStop();
    if (flipTo !== 0 || !photoBox || !photoBox._smoke) return;
    const onPhoto = e.target === photoBox || e.target.parentNode === photoBox, x = onPhoto ? e.offsetX : null, y = onPhoto ? e.offsetY : null;
    holdT = setTimeout(() => {
      if (!down) return;
      held = true;
      photoBox.dispatchEvent(new CustomEvent('graphite:toggle', { detail: { x, y } }));
      if (navigator.vibrate) navigator.vibrate(15);
    }, 560);
  };
  card.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('a')) return;            // link "Buka Instagram" tetap bisa diklik
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    holdStart(e);
    e.preventDefault();
    card.setPointerCapture(e.pointerId);
    const p = toLocal(e), T = P[N - 1];
    const dx = B.x - T.x, dy = B.y - T.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const rx = p.x - T.x, ry = p.y - T.y;
    grab = { id: e.pointerId, x: p.x, y: p.y, t: clamp((rx * ux + ry * uy) / H, .06, 1), lx: rx * uy - ry * ux };
    card.classList.add('is-drag');
    active = true;
  });
  card.addEventListener('pointermove', e => {
    if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) holdStop();
    if (grab && e.pointerId === grab.id) { const p = toLocal(e); grab.x = p.x; grab.y = p.y; }
  });
  const release = e => { if (grab && e.pointerId === grab.id) { grab = null; card.classList.remove('is-drag'); } };
  card.addEventListener('pointerup', e => {
    // klik singkat tanpa menyeret = balik kartu
    holdStop();
    if (!held && down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.t < 450) toggleFlip();
    down = null; held = false;
    release(e);
  });
  card.addEventListener('pointercancel', e => { holdStop(); down = null; release(e); });
  card.addEventListener('dragstart', e => e.preventDefault());
  (stage.closest('section') || document).addEventListener('pointermove', e => { mouseX = e.clientX / innerWidth; mouseY = e.clientY / innerHeight; }, { passive: true });

  const loop = now => {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible || !active || reduceMotion) return;
    acc += dt;
    while (acc >= STEP) { step(); acc -= STEP; }
    render(false);
  };

  layout();
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(stage);
  let rT, lastW = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth === lastW) return;   // abaikan resize karena bilah alamat HP muncul/hilang
    lastW = innerWidth; clearTimeout(rT); rT = setTimeout(layout, 150);
  });
  document.fonts && document.fonts.ready.then(() => { if (!grab) layout(); });
  onReady(() => { active = true; last = performance.now(); });
  requestAnimationFrame(loop);
})();

/* ---------- Foto profil di layar sentuh: ketuk untuk berganti penuh ---------- */
(function photoSwap() {
  if (!isTouch) return;
  $$('.profile-reveal').forEach(box => {
    if (box.closest('#idcard') || box.closest('#pcard')) return;   // kartu ID: ketuk = balik; kartu potret: ketuk = kunci
    box.addEventListener('click', () => { if (!box.classList.contains('is-single')) box.classList.toggle('is-swapped'); });
  });
})();

/* ---------- Foto: mode graphite terbuka seperti asap yang mengikuti kursor ----------
   Tiap gerakan kursor melepas kepulan asap (sprite noise) yang membesar, naik, lalu memudar.
   Kepulan itu jadi topeng: di bawahnya foto berubah jadi sketsa pensil. Kunci = asap memenuhi seluruh foto. */
const smokeFx = (function () {
  const SPR = 128;
  const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function makeSprite(seed) {
    const c = document.createElement('canvas'); c.width = c.height = SPR;
    const g = c.getContext('2d'), id = g.createImageData(SPR, SPR), d = id.data, rnd = seeded(seed * 7919 + 13);
    const octs = [[3, .5], [6, .27], [12, .15], [24, .08]].map(([n, wt]) => { const N = n + 1, a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = rnd(); return { n, wt, a, N }; });
    const sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < SPR; y++) for (let x = 0; x < SPR; x++) {
      let v = 0;
      for (const o of octs) {
        const fx = x / SPR * o.n, fy = y / SPR * o.n, ix = fx | 0, iy = fy | 0, tx = sm(fx - ix), ty = sm(fy - iy);
        const p = o.a[iy * o.N + ix], q = o.a[iy * o.N + ix + 1], r = o.a[(iy + 1) * o.N + ix], s = o.a[(iy + 1) * o.N + ix + 1];
        v += o.wt * (p + (q - p) * tx + (r - p) * ty + (p - q - r + s) * tx * ty);
      }
      const dx = x / SPR * 2 - 1, dy = y / SPR * 2 - 1, fall = clamp(1 - Math.sqrt(dx * dx + dy * dy), 0, 1);
      let a = clamp(fall * 1.45 - (1 - v) * .6, 0, 1);   // tepi lebih lembut, tidak bergerigi
      a = a * a * (3 - 2 * a);
      const i = (y * SPR + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a * 255;
    }
    g.putImageData(id, 0, 0);
    // haluskan sekali lagi dengan blur (sekali saja saat dibuat, jadi tidak membebani tiap frame)
    const b = document.createElement('canvas'); b.width = b.height = SPR;
    const bg = b.getContext('2d');
    if ('filter' in bg) { bg.filter = 'blur(3px)'; bg.drawImage(c, 0, 0); return b; }
    return c;
  }
  let sprites = null;
  const getSprites = () => sprites || (sprites = [1, 2, 3, 4].map(makeSprite));


  function attach(box) {
    if (box._smoke) { box._smoke.resize(); return box._smoke; }
    const view = $('canvas.profile-reveal__img--alter', box), vctx = view.getContext('2d');
    const mask = document.createElement('canvas'), mctx = mask.getContext('2d');
    const MS = .5;                                   // topeng di setengah resolusi: cukup halus, jauh lebih ringan
    let W = 0, H = 0, lens = 40, puffs = [], hover = false, lx = 0, ly = 0, lt = 0, lastSpawn = 0;
    let lockOn = false, lockP = 0, lockX = 0, lockY = 0, raf = 0, last = 0;
    const resize = () => {
      W = box.clientWidth; H = box.clientHeight;
      mask.width = Math.max(1, Math.round(W * MS)); mask.height = Math.max(1, Math.round(H * MS));
      lens = Math.max(26, Math.min(W, H) * .2);
      kick();
    };
    function spawn(x, y, vx, vy, big) {
      if (puffs.length > 170) puffs.shift();
      const r0 = lens * (big ? 1.05 : .62 + Math.random() * .18), life = 1.3 + Math.random() * .5;
      puffs.push({ x: x + (Math.random() - .5) * lens * .1, y: y + (Math.random() - .5) * lens * .1, r0, gr: .8 + Math.random() * .35, life, age: 0,
        vx: clamp(vx, -260, 260) * .05 + (Math.random() - .5) * 10, vy: clamp(vy, -260, 260) * .05 + (Math.random() - .5) * 10 - 8,
        rot: Math.random() * 6.28, vr: (Math.random() - .5) * .8, s: Math.random() * 4 | 0 });
    }
    function draw(dt) {
      const spr = getSprites(), g = box._graphite;
      if (!g) return;
      for (const p of puffs) {
        p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 14 * dt; p.vx *= .985; p.rot += p.vr * dt;
      }
      puffs = puffs.filter(p => p.age < p.life);
      if (lockOn) lockP = Math.min(1, lockP + dt / 1.15);
      else lockP = Math.max(0, lockP - dt / .85);
      mctx.setTransform(1, 0, 0, 1, 0, 0);
      mctx.clearRect(0, 0, mask.width, mask.height);
      mctx.globalCompositeOperation = 'source-over';
      if (lockP > 0) {
        if (lockOn) {
          // asap menyebar dari titik klik sampai menutupi seluruh foto
          const e = 1 - Math.pow(1 - lockP, 3), R = e * Math.hypot(W, H) * 1.35, t = performance.now() / 1000;
          if (lockP >= 1) { mctx.globalAlpha = 1; mctx.fillStyle = '#fff'; mctx.fillRect(0, 0, mask.width, mask.height); }
          else for (let k = 0; k < 4; k++) {
            const a = k * 1.7 + t * .3, rr = R * (1 - k * .12);
            mctx.save();
            mctx.globalAlpha = 1;
            mctx.translate((lockX + Math.cos(a) * R * .08 * k) * MS, (lockY + Math.sin(a) * R * .08 * k) * MS);
            mctx.rotate(a);
            mctx.drawImage(spr[k], -rr * MS, -rr * MS, rr * 2 * MS, rr * 2 * MS);
            mctx.restore();
          }
        } else {
          // lepas kunci: sketsa memudar seperti asap yang menipis
          mctx.globalAlpha = lockP * lockP; mctx.fillStyle = '#fff'; mctx.fillRect(0, 0, mask.width, mask.height);
        }
      }
      for (const p of puffs) {
        const u = p.age / p.life, a = u < .12 ? u / .12 : 1 - Math.pow((u - .12) / .88, 1.5), r = p.r0 * (1 + p.gr * (1 - Math.pow(1 - u, 2)));
        mctx.save();
        mctx.globalAlpha = clamp(a, 0, 1);
        mctx.translate(p.x * MS, p.y * MS); mctx.rotate(p.rot);
        mctx.drawImage(spr[p.s], -r * MS, -r * MS, r * 2 * MS, r * 2 * MS);
        mctx.restore();
      }
      mctx.globalAlpha = 1;
      // sketsa graphite hanya terlihat di bawah asap
      vctx.globalCompositeOperation = 'source-over';
      vctx.clearRect(0, 0, view.width, view.height);
      vctx.drawImage(g, 0, 0, view.width, view.height);
      vctx.globalCompositeOperation = 'destination-in';
      vctx.drawImage(mask, 0, 0, view.width, view.height);
      // kabut putih tipis di sisa asap, supaya kepulannya terasa
      vctx.globalCompositeOperation = 'source-over';
      const sx = view.width / W;
      for (const p of puffs) {
        const u = p.age / p.life, ha = .11 * Math.sin(Math.PI * u) * (lockOn && lockP >= 1 ? 0 : 1), r = p.r0 * (1.2 + p.gr * u * 1.3);
        if (ha < .01) continue;
        vctx.save();
        vctx.globalAlpha = ha;
        vctx.translate(p.x * sx, p.y * sx); vctx.rotate(-p.rot);
        vctx.drawImage(spr[(p.s + 1) % 4], -r * sx, -r * sx, r * 2 * sx, r * 2 * sx);
        vctx.restore();
      }
      vctx.globalAlpha = 1;
    }
    // Jejak halus: titik asap tidak langsung loncat ke kursor, tapi mengejarnya dengan lembut,
    // lalu kepulan dilepas berjarak rata di sepanjang jalur itu (tidak putus-putus walau kursor cepat).
    let tx = 0, ty = 0, carry = 0;
    const loop = now => {
      raf = 0;
      const real = last ? Math.min(.12, (now - last) / 1000) : .016, dt = Math.min(.05, real); last = now;
      if (hover) {
        const f = 1 - Math.exp(-real * 13);   // waktu nyata: tetap mengejar kursor dengan kecepatan sama walau frame turun
        const nx = lx + (tx - lx) * f, ny = ly + (ty - ly) * f, dx = nx - lx, dy = ny - ly, d = Math.hypot(dx, dy), step = lens * .13;
        if (d > .01) {
          let s = step - carry, n = 0;
          for (; s <= d && n < 10; s += step, n++) spawn(lx + dx * s / d, ly + dy * s / d, dx / dt, dy / dt);
          carry = (carry + d) % step;
          lastSpawn = now;
        }
        lx = nx; ly = ny;
        if (now - lastSpawn > 110) { spawn(lx, ly, 0, 0); lastSpawn = now; }   // diam di tempat: asap tetap mengepul pelan
      }
      draw(dt);
      const busy = puffs.length || hover || (lockOn ? lockP < 1 : lockP > 0);
      if (busy) raf = requestAnimationFrame(loop); else last = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

    // posisi relatif ke foto (bukan ke elemen anak yang kebetulan disentuh)
    // (offsetX bisa meleset jauh di beberapa browser saat kartu sedang miring 3D, jadi dihitung dari kotak foto)
    const pos = e => {
      const r = box.getBoundingClientRect();
      return [(e.clientX - r.left) * W / (r.width || 1), (e.clientY - r.top) * H / (r.height || 1)];
    };
    // ID card: tanpa jejak asap saat digeser; graphite-nya lewat tahan lama saja
    const trail = !box.closest('#idcard');
    const begin = e => {
      if (!trail) return;
      hover = true; [lx, ly] = pos(e); tx = lx; ty = ly; carry = 0;
      box.classList.add('is-hover');
      spawn(lx, ly, 0, 0, true);
      kick();
    };
    const end = () => {
      if (!trail) return;
      hover = false; box.classList.remove('is-hover');
      kick();
    };
    // asap selalu mengikuti kursor, juga kalau Windows diatur "kurangi animasi" (ini digerakkan pengunjung sendiri).
    // mouse & pena: cukup diarahkan; jari (HP/tablet): asap mengikuti selama jari menempel dan digeser
    box.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') begin(e); });
    box.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') begin(e); });
    box.addEventListener('pointerup', e => { if (e.pointerType === 'touch') end(); });
    box.addEventListener('pointercancel', end);
    box.addEventListener('pointermove', e => {
      if (!hover) return;
      [tx, ty] = pos(e);
      kick();
    });
    box.addEventListener('pointerleave', end);
    const ctl = {
      resize,
      get locked() { return lockOn; },
      setLock(on, x, y) {
        lockOn = on; lockX = x == null ? W / 2 : x; lockY = y == null ? H / 2 : y;
        box.classList.toggle('is-locked', on);
        if (on) for (let k = 0; k < 6; k++) spawn(lockX, lockY, (Math.random() - .5) * 900, (Math.random() - .5) * 900, true);
        kick();
      },
    };
    box._smoke = ctl;
    resize();
    return ctl;
  }
  $$('.profile-reveal').forEach(box => {
    box.addEventListener('graphite:ready', () => attach(box));
    if (box._graphite) attach(box);
    // ID card: tahan lama = graphite penuh (dikirim oleh modul lanyard)
    box.addEventListener('graphite:toggle', e => { const c = box._smoke; if (c) c.setLock(!c.locked, e.detail && e.detail.x, e.detail && e.detail.y); });
  });
  return { attach };
})();

/* ---------- Kartu potret: klik untuk mengunci mode sketsa pensil ---------- */
(function portraitCard() {
  const card = $('#pcard'), photo = $('#pcardPhoto');
  if (!card || !photo) return;
  const set = () => {
    const locked = photo.classList.contains('is-locked'), hover = photo.classList.contains('is-hover');
    card.dataset.mode = locked ? 'locked' : hover ? 'hover' : 'idle';
    photo.setAttribute('aria-pressed', String(locked));
  };
  const toggle = (x, y) => {
    const c = photo._smoke;
    if (!c) return;   // sketsa belum siap
    c.setLock(!c.locked, x, y);
    set();
  };
  photo.addEventListener('click', e => toggle(e.detail ? e.offsetX : null, e.detail ? e.offsetY : null));
  photo.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  photo.addEventListener('pointerenter', () => setTimeout(set));
  photo.addEventListener('pointerleave', () => setTimeout(set));
  set();
})();

/* ---------- Hujan karakter kode yang samar di belakang hero ---------- */
(function glyphs() {
  const cv = $('#glyphs');
  if (!cv) return;
  if (reduceMotion) { cv.remove(); return; }
  const g = cv.getContext('2d'), CH = '01{}[]<>/$;=:#*+-_?!&|~^%λ→'.split(''), FS = 14, COL = 22;
  let W = 0, H = 0, dpr = 1, cols = [], visible = true, raf = 0, lastDraw = 0;
  const tint = () => document.documentElement.dataset.theme === 'light' ? '179, 17, 44' : '220, 180, 255';
  const rnd = a => a[Math.random() * a.length | 0];
  const mk = (x, init) => ({ x, y: init ? Math.random() * H : -Math.random() * H * .6, v: 26 + Math.random() * 70, n: 8 + (Math.random() * 14 | 0), ch: Array.from({ length: 22 }, () => rnd(CH)) });
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cols = [];
    for (let x = COL / 2; x < W; x += COL) if (Math.random() < .5) cols.push(mk(x, true));
  }
  function draw(dt) {
    const c = tint();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.font = `500 ${FS}px 'JetBrains Mono', monospace`; g.textAlign = 'center';
    for (const s of cols) {
      s.y += s.v * dt;
      if (s.y - s.n * FS > H) Object.assign(s, mk(s.x, false));
      if (Math.random() < .05) s.ch[Math.random() * s.ch.length | 0] = rnd(CH);
      for (let k = 0; k < s.n; k++) {
        const y = s.y - k * FS;
        if (y < -FS || y > H + FS) continue;
        g.fillStyle = `rgba(${c}, ${(k === 0 ? .6 : .34 * (1 - k / s.n)).toFixed(3)})`;
        g.fillText(s.ch[k % s.ch.length], s.x, y);
      }
    }
  }
  const loop = t => {
    raf = 0;
    if (!visible || document.hidden) return;
    if (t - lastDraw >= 33) { draw(lastDraw ? Math.min(.06, (t - lastDraw) / 1000) : 0); lastDraw = t; }   // ±30 fps sudah cukup
    raf = requestAnimationFrame(loop);
  };
  const start = () => { if (!raf) { lastDraw = 0; raf = requestAnimationFrame(loop); } };
  size();
  new ResizeObserver(() => size()).observe(cv);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(cv);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) start(); });
})();

/* ---------- Alur request: diagram arsitektur yang "hidup" ----------
   Paket hijau = request, paket biru = response. Rute diambil dari proyek-proyek di portfolio ini.
   Layar lebar: susunan kiri→kanan; layar sempit: atas→bawah. */
(function flow() {
  const box = $('#flow'), cap = $('#flowCap'), log = $('#flowLog');
  if (!box) return;
  const DEV = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/';
  const ICON = {
    client: '<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="13" rx="2.2"/><path d="M8.5 20.5h7M12 17v3.5"/></svg>',
    auth: '<svg viewBox="0 0 24 24"><path d="M12 2.8 4.5 5.6v5.6c0 4.6 3.1 8.6 7.5 10 4.4-1.4 7.5-5.4 7.5-10V5.6L12 2.8Z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/></svg>',
    queue: '<svg viewBox="0 0 24 24"><path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/></svg>',
    pay: '<svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/></svg>',
    ai: '<svg viewBox="0 0 24 24"><path d="M12 3c.5 4.4 4.1 8 8.5 8.5-4.4.5-8 4.1-8.5 8.5-.5-4.4-4.1-8-8.5-8.5C7.9 11 11.5 7.4 12 3Z"/></svg>',
    wa: '<svg viewBox="0 0 24 24"><path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.1-4.2A8.5 8.5 0 1 1 20.5 12Z"/><path d="M8.8 9.2c.4 2.6 2.4 4.6 5 5.1"/></svg>',
  };
  // w = posisi di layar lebar (kanvas 1000×600), t = layar sempit (600×860)
  const NODES = [
    { id: 'client', label: 'Client', sub: 'Web · Mobile', desc: 'Browser atau aplikasi yang mengirim request HTTP berisi JSON.', w: [115, 300], t: [300, 70] },
    { id: 'api', label: 'Laravel API', sub: 'REST · JSON', img: 'laravel/laravel-original', big: true, desc: 'Pusat semua alur: routing, validasi, Eloquent, lalu response JSON.', w: [470, 300], t: [300, 300] },
    { id: 'auth', label: 'Auth', sub: 'Sanctum · OTP', desc: 'Cek token dan kode OTP sebelum data boleh diakses.', w: [470, 85], t: [92, 470] },
    { id: 'queue', label: 'Queue', sub: 'Jobs · Cron', desc: 'Pekerjaan berat jalan di belakang: kirim notifikasi, rekap laporan.', w: [470, 515], t: [508, 470] },
    { id: 'db', label: 'MySQL', sub: 'Eloquent', img: 'mysql/mysql-original', desc: 'Data utama: user, presensi, transaksi, catatan, laporan warga.', w: [865, 85], t: [80, 770] },
    { id: 'pay', label: 'Midtrans', sub: 'Payment', desc: 'Pembayaran otomatis dan webhook status transaksi (AelSTR).', w: [865, 228], t: [227, 770] },
    { id: 'ai', label: 'Gemini AI', sub: 'LLM API', desc: 'Merangkum PDF dan membuat kuis (Asisten Belajar AI).', w: [865, 372], t: [373, 770] },
    { id: 'wa', label: 'WhatsApp', sub: 'Baileys bot', desc: 'Kirim OTP dan notifikasi otomatis lewat bot WhatsApp.', w: [865, 515], t: [520, 770] },
  ];
  const EDGES = [['client', 'api'], ['api', 'auth'], ['api', 'queue'], ['api', 'db'], ['api', 'pay'], ['api', 'ai'], ['api', 'wa'], ['queue', 'wa']];
  const ROUTES = [
    { m: 'GET', p: '/api/presensi', path: ['client', 'api', 'auth', 'api', 'db', 'api', 'client'], code: 200, ms: 38 },
    { m: 'POST', p: '/api/topup', path: ['client', 'api', 'pay', 'api', 'db', 'api', 'client'], code: 201, ms: 84 },
    { m: 'POST', p: '/api/quiz/generate', path: ['client', 'api', 'ai', 'api', 'client'], code: 200, ms: 910 },
    { m: 'POST', p: '/api/auth/otp', path: ['client', 'api', 'queue', 'wa'], code: 202, ms: 21 },
    { m: 'POST', p: '/api/laporan', path: ['client', 'api', 'db', 'api', 'queue', 'wa'], code: 201, ms: 57 },
    { m: 'GET', p: '/api/catatan', path: ['client', 'api', 'auth', 'api', 'db', 'api', 'client'], code: 200, ms: 29 },
  ];
  const NAME = Object.fromEntries(NODES.map(n => [n.id, n.label]));
  const DEPTH = { client: 0, api: 1, auth: 2, queue: 2, db: 2, pay: 2, ai: 2, wa: 3 };
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'flow__svg'); svg.setAttribute('aria-hidden', 'true');
  box.appendChild(svg);

  const nodeEl = {};
  NODES.forEach((n, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'flow__node' + (n.big ? ' flow__node--big' : '');
    b.style.setProperty('--i', i);
    const ico = document.createElement('span'); ico.className = 'flow__ico';
    if (n.img) { const im = new Image(); im.src = DEV + n.img + '.svg'; im.alt = ''; im.width = 24; im.height = 24; im.draggable = false; ico.appendChild(im); }
    else ico.innerHTML = ICON[n.id];
    const txt = document.createElement('span'); txt.className = 'flow__txt';
    const bl = document.createElement('b'); bl.textContent = n.label;
    const sm = document.createElement('small'); sm.textContent = n.sub;
    txt.append(bl, sm); b.append(ico, txt);
    box.appendChild(b); nodeEl[n.id] = b;
  });

  let tall = false, VW = 1000, VH = 600;
  const edgeEl = [];   // { a, b, base, dash, len }
  function build() {
    tall = box.clientWidth < 540;
    VW = tall ? 600 : 1000; VH = tall ? 860 : 600;
    box.classList.toggle('is-tall', tall);
    box.style.aspectRatio = `${VW} / ${VH}`;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
    svg.replaceChildren(); edgeEl.length = 0;
    const pos = id => NODES.find(n => n.id === id)[tall ? 't' : 'w'];
    NODES.forEach(n => {
      const [x, y] = n[tall ? 't' : 'w'];
      nodeEl[n.id].style.left = (x / VW * 100) + '%';
      nodeEl[n.id].style.top = (y / VH * 100) + '%';
    });
    for (const [a, b] of EDGES) {
      const [ax, ay] = pos(a), [bx, by] = pos(b), dx = bx - ax, dy = by - ay;
      const d = Math.abs(dx) >= Math.abs(dy)
        ? `M${ax} ${ay}C${ax + dx * .5} ${ay} ${bx - dx * .5} ${by} ${bx} ${by}`
        : `M${ax} ${ay}C${ax} ${ay + dy * .5} ${bx} ${by - dy * .5} ${bx} ${by}`;
      const base = document.createElementNS(NS, 'path'); base.setAttribute('d', d); base.setAttribute('class', 'flow__edge');
      const dash = document.createElementNS(NS, 'path'); dash.setAttribute('d', d); dash.setAttribute('class', 'flow__dash');
      svg.append(base, dash);
      edgeEl.push({ a, b, base, dash, len: base.getTotalLength() });
    }
    packets.forEach(p => p.el.remove()); packets.length = 0;
  }

  // hover / fokus: tampilkan peran komponen dan sorot jalurnya
  const baseCap = cap.textContent;
  function focusNode(id) {
    box.classList.toggle('is-focus', !!id);
    NODES.forEach(n => nodeEl[n.id].classList.toggle('on', n.id === id || (id && EDGES.some(([a, b]) => (a === id && b === n.id) || (b === id && a === n.id)))));
    edgeEl.forEach(e => { const on = !!id && (e.a === id || e.b === id); e.base.classList.toggle('on', on); e.dash.classList.toggle('on', on); });
    cap.replaceChildren();
    if (!id) { cap.textContent = baseCap; return; }
    const n = NODES.find(x => x.id === id), b = document.createElement('b');
    b.textContent = n.label; cap.append(b, ' · ' + n.desc);
  }
  NODES.forEach(n => {
    const el = nodeEl[n.id];
    el.addEventListener('pointerenter', () => focusNode(n.id));
    el.addEventListener('focus', () => focusNode(n.id));
    el.addEventListener('click', () => focusNode(n.id));
    el.addEventListener('blur', () => focusNode(null));
  });
  box.addEventListener('pointerleave', () => focusNode(null));

  // paket berjalan di sepanjang garis
  const packets = [];
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function spawn() {
    const r = ROUTES[Math.floor(Math.random() * ROUTES.length)];
    const el = document.createElementNS(NS, 'circle');
    el.setAttribute('r', tall ? 9 : 7); el.setAttribute('class', 'flow__pkt');
    svg.appendChild(el);
    packets.push({ r, el, seg: 0, t: 0, back: false, edge: null });
  }
  function segment(p) {
    const a = p.r.path[p.seg], b = p.r.path[p.seg + 1];
    const e = edgeEl.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    p.edge = e; p.rev = e.a !== a; p.t = 0;
    p.back = DEPTH[b] < DEPTH[a];   // bergerak kembali ke arah client = response
    p.el.classList.toggle('res', p.back);
    p.dur = 260 + e.len * (tall ? .95 : 1.05);
    e.base.classList.add('hot');
  }
  function hit(id) {
    const el = nodeEl[id];
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  }
  function addLog(r) {
    const li = document.createElement('li');
    const ms = Math.max(8, Math.round(r.ms * (.8 + Math.random() * .4)));
    const via = [...new Set(r.path.filter(id => id !== 'client' && id !== 'api'))].map(id => NAME[id]).join(' → ') || 'Laravel';
    li.innerHTML = '<span class="m"></span><span class="p"></span><span class="via"></span><span class="code"></span><span class="ms"></span>';
    const [m, p, v, c, t] = li.children;
    m.textContent = r.m; if (r.m === 'POST') m.classList.add('post');
    p.textContent = r.p; v.textContent = via; c.textContent = r.code; t.textContent = ms + ' ms';
    log.appendChild(li);
    while (log.children.length > 3) log.firstElementChild.remove();
  }
  function stepPackets(dt) {
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      if (!p.edge) segment(p);
      p.t += dt / p.dur;
      const k = ease(Math.min(1, p.t)), L = p.edge.len, pt = p.edge.base.getPointAtLength((p.rev ? 1 - k : k) * L);
      p.el.setAttribute('cx', pt.x.toFixed(1)); p.el.setAttribute('cy', pt.y.toFixed(1));
      if (p.t >= 1) {
        const e = p.edge; setTimeout(() => e.base.classList.remove('hot'), 160);
        p.seg++; hit(p.r.path[p.seg]); p.edge = null;
        if (p.seg >= p.r.path.length - 1) { addLog(p.r); p.el.remove(); packets.splice(i, 1); }
      }
    }
  }

  build();
  let rz;
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if ((box.clientWidth < 540) !== tall || !edgeEl.length) build(); }, 120); }).observe(box);
  // log awal supaya tidak kosong
  [ROUTES[0], ROUTES[1], ROUTES[3]].forEach(addLog);
  if (reduceMotion) return;

  let visible = false, last = 0, nextSpawn = 0;
  new IntersectionObserver(([en]) => {
    const was = visible; visible = en.isIntersecting;
    if (visible && !was) { last = performance.now(); requestAnimationFrame(loop); }
  }).observe(box);
  function loop(now) {
    if (!visible || document.hidden) { visible = visible && !document.hidden; return; }
    const dt = Math.min(64, now - last); last = now;
    nextSpawn -= dt;
    if (nextSpawn <= 0 && packets.length < 3) { spawn(); nextSpawn = 1300 + Math.random() * 900; }
    stepPackets(dt);
    requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && box.getBoundingClientRect().top < innerHeight && box.getBoundingClientRect().bottom > 0) {
      visible = true; last = performance.now(); requestAnimationFrame(loop);
    }
  });
})();

/* ---------- Tech orbit: bola logo 3D (canvas 2D) ----------
   Logo tersebar rata di permukaan bola (spiral Fibonacci), berputar sendiri, bisa diseret dan dilempar. */
(function orbit() {
  const wrap = $('#orbit'), cv = $('#orbitCv'), tip = $('#orbitTip');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const DEV = 'https://cdn.jsdelivr.net/gh/devicons/devicon@v2.16.0/icons/';
  const svgUrl = s => 'data:image/svg+xml,' + encodeURIComponent(s);
  const LIST = [
    ['PHP', DEV + 'php/php-original.svg'], ['Laravel', DEV + 'laravel/laravel-original.svg'], ['MySQL', DEV + 'mysql/mysql-original.svg'],
    ['Node.js', DEV + 'nodejs/nodejs-original.svg'], ['JavaScript', DEV + 'javascript/javascript-original.svg'], ['HTML5', DEV + 'html5/html5-original.svg'],
    ['CSS3', DEV + 'css3/css3-original.svg'], ['React', DEV + 'react/react-original.svg'], ['Bootstrap', DEV + 'bootstrap/bootstrap-original.svg'],
    ['Git', DEV + 'git/git-original.svg'], ['Composer', DEV + 'composer/composer-original.svg'], ['Python', DEV + 'python/python-original.svg'],
    ['REST API', DEV + 'openapi/openapi-original.svg'],
    ['Midtrans', svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="3" fill="#dbeafe" stroke="#2f8fff" stroke-width="1.6"/><path d="M2.5 9.5h19" stroke="#2f8fff" stroke-width="2.2"/><path d="M6 15h4" stroke="#2f8fff" stroke-width="1.8" stroke-linecap="round"/></svg>')],
    ['Gemini / OpenAI', svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset=".55" stop-color="#a78bfa"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs><path d="M12 2.5c.6 4.9 4.6 8.9 9.5 9.5-4.9.6-8.9 4.6-9.5 9.5-.6-4.9-4.6-8.9-9.5-9.5 4.9-.6 8.9-4.6 9.5-9.5Z" fill="url(#g)"/></svg>')],
  ];
  const n = LIST.length, golden = Math.PI * (3 - Math.sqrt(5));
  const items = LIST.map(([name, src], i) => {
    const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), th = i * golden;
    const img = new Image(); img.decoding = 'async'; img.src = src;
    img.onload = () => { if (!running) draw(); };
    return { name, img, x: Math.cos(th) * r, y, z: Math.sin(th) * r, sx: 0, sy: 0, s: 0, depth: 0 };
  });

  let S = 0, dpr = 1, rotX = -.35, rotY = 0, vX = 0, vY = reduceMotion ? 0 : .35, hover = null, drag = null, running = false, last = 0, visible = false;
  let col = {};
  const readColors = () => {
    const cs = getComputedStyle(document.documentElement), light = document.documentElement.dataset.theme === 'light';
    col = { accent: cs.getPropertyValue('--accent').trim() || '#c06bff', rgb: cs.getPropertyValue('--a-rgb').trim() || '192, 107, 255', line: cs.getPropertyValue('--line-2').trim(), disc: light ? '#ffffff' : 'rgba(246,240,255,.95)', shadow: light ? 'rgba(90,14,26,.18)' : 'rgba(0,0,0,.45)', light };
  };
  readColors();
  new MutationObserver(() => { readColors(); if (!running) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function size() {
    S = Math.min(wrap.clientWidth, 420);
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr);
    draw();
  }

  function project() {
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX), R = S * .34, c = S / 2;
    for (const it of items) {
      const x1 = it.x * cy + it.z * sy, z1 = -it.x * sy + it.z * cy;        // putar sumbu Y
      const y2 = it.y * cx - z1 * sx, z2 = it.y * sx + z1 * cx;             // putar sumbu X
      const p = 1 / (1 - z2 * .3);
      it.depth = z2; it.s = p; it.sx = c + x1 * R * p; it.sy = c + y2 * R * p;
    }
  }

  function draw() {
    if (!S) return;
    project();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    const c = S / 2, R = S * .34;
    // cahaya lembut + garis lintang/bujur tipis sebagai "kerangka" bola
    const g = ctx.createRadialGradient(c, c, R * .1, c, c, R * 1.35);
    g.addColorStop(0, `rgba(${col.rgb}, ${col.light ? .1 : .14})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    ctx.save(); ctx.translate(c, c); ctx.strokeStyle = col.line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, R * 1.02, 0, Math.PI * 2); ctx.stroke();
    for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.ellipse(0, k * R * .5, R * Math.sqrt(1 - k * k * .25), R * .28 * Math.abs(Math.cos(rotX)) + .5, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, 0, R * Math.abs(Math.sin(rotY + .8)) + .5, R, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // logo: yang di belakang digambar dulu, lebih kecil dan pudar
    const order = [...items].sort((a, b) => a.depth - b.depth);
    for (const it of order) {
      const sz = S * .095 * it.s, a = .28 + .72 * (it.depth + 1) / 2;
      ctx.globalAlpha = a;
      ctx.shadowColor = col.shadow; ctx.shadowBlur = 10 * it.s; ctx.shadowOffsetY = 3 * it.s;
      ctx.fillStyle = col.disc;
      ctx.beginPath(); ctx.arc(it.sx, it.sy, sz * .78, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = 'transparent';
      if (it === hover) { ctx.strokeStyle = col.accent; ctx.lineWidth = 2.5; ctx.stroke(); }
      if (it.img.complete && it.img.naturalWidth) ctx.drawImage(it.img, it.sx - sz / 2, it.sy - sz / 2, sz, sz);
      else { ctx.fillStyle = col.accent; ctx.font = `700 ${Math.round(sz * .36)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.name.slice(0, 3), it.sx, it.sy); }
    }
    ctx.globalAlpha = 1;
    if (hover) { tip.hidden = false; tip.textContent = hover.name; tip.style.left = (cv.offsetLeft + hover.sx) + 'px'; tip.style.top = (cv.offsetTop + hover.sy - S * .03) + 'px'; }
    else tip.hidden = true;
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!drag) {
      vY += ((reduceMotion ? 0 : .35) - vY) * Math.min(1, dt * 1.5);   // kembali ke putaran pelan
      vX += (0 - vX) * Math.min(1, dt * 2);
      rotX += (-.35 - rotX) * Math.min(1, dt * .8);
    }
    rotY += vY * dt; rotX += vX * dt;
    draw();
    requestAnimationFrame(loop);
  }
  function start() { if (running || reduceMotion) return; running = true; last = performance.now(); requestAnimationFrame(loop); }
  function stop() { running = false; }

  const local = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * S / r.height]; };
  function pick(x, y) {
    let best = null;
    for (const it of items) {
      const rr = S * .095 * it.s * .8;
      if ((x - it.sx) ** 2 + (y - it.sy) ** 2 < rr * rr && it.depth > -.2 && (!best || it.depth > best.depth)) best = it;
    }
    return best;
  }
  cv.addEventListener('pointerdown', e => {
    const [x, y] = local(e);
    drag = { id: e.pointerId, x, y, t: performance.now() };
    cv.setPointerCapture(e.pointerId); cv.classList.add('is-drag');
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = local(e);
    if (drag && e.pointerId === drag.id) {
      const now = performance.now(), dt = Math.max(16, now - drag.t) / 1000;
      const dx = x - drag.x, dy = y - drag.y;
      rotY += dx * .01; rotX = clamp(rotX + dy * .01, -1.3, 1.3);
      vY = clamp(dx * .01 / dt, -6, 6); vX = clamp(dy * .01 / dt, -4, 4);
      drag.x = x; drag.y = y; drag.t = now;
      hover = null;
      if (!running) draw();
    } else {
      const h = pick(x, y);
      if (h !== hover) { hover = h; if (!running) draw(); }
    }
  });
  const end = e => { if (drag && e.pointerId === drag.id) { drag = null; cv.classList.remove('is-drag'); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => { if (hover) { hover = null; if (!running) draw(); } });

  size();
  new ResizeObserver(() => size()).observe(wrap);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible && !document.hidden) start(); else stop(); }).observe(wrap);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (visible) start(); });
})();

/* ---------- Scroll: inersia halus (mouse/trackpad di desktop), garis progres, parallax ringan ---------- */
(function scrollFx() {
  const root = document.documentElement, bar = $('#scrollBar');
  const par = $$('[data-parallax]');
  let ticking = false;
  const maxY = () => Math.max(1, root.scrollHeight - innerHeight);
  function paint() {
    ticking = false;
    if (bar) bar.style.transform = `scaleX(${(scrollY / maxY()).toFixed(4)})`;
    if (!reduceMotion) for (const el of par) {
      const r = el.getBoundingClientRect(), mid = r.top + r.height / 2 - innerHeight / 2;
      el.style.translate = `0 ${(-mid * (+el.dataset.parallax || .1)).toFixed(1)}px`;
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  paint();

  // inersia: roda mouse menggeser target, posisi mengejar dengan halus
  if (reduceMotion || !matchMedia('(pointer: fine)').matches) return;
  let target = scrollY, cur = scrollY, raf = 0, prev = 0;
  const scrollableParent = (el, dy) => {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return true;
    }
    return false;
  };
  function tick(now) {
    const dt = prev ? Math.min(64, now - prev) : 16.7; prev = now;
    cur += (target - cur) * (1 - Math.pow(1 - .11, dt / 16.7));
    if (Math.abs(target - cur) < .4) cur = target;
    window.scrollTo({ top: cur, behavior: 'instant' });
    if (cur !== target) raf = requestAnimationFrame(tick); else { raf = 0; prev = 0; }
  }
  window.addEventListener('wheel', e => {
    if (e.defaultPrevented || e.ctrlKey || /\b(lb-open|modal-open|is-loading)\b/.test(document.body.className)) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1);
    if (scrollableParent(e.target, dy)) return;
    e.preventDefault();
    if (!raf) cur = target = scrollY;
    target = clamp(target + dy, 0, maxY());
    if (!raf) { prev = 0; raf = requestAnimationFrame(tick); }
  }, { passive: false });
  // scroll dari keyboard, scrollbar, atau klik menu: ikuti, jangan dilawan
  window.addEventListener('scroll', () => {
    if (!raf) { cur = target = scrollY; return; }
    if (Math.abs(scrollY - cur) > 3) { cancelAnimationFrame(raf); raf = 0; prev = 0; cur = target = scrollY; }
  }, { passive: true });
})();

/* ---------- Modal (detail proyek, teknologi, form pesan): buka/tutup, Esc, klik latar, fokus terkunci ---------- */
const modal = (function () {
  let current = null, lastFocus = null;
  const focusables = m => $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', m).filter(x => x.offsetParent !== null);
  function show(m, opener) {
    if (current && current !== m) hide(current, true);
    if (!current) lastFocus = opener || document.activeElement;
    m.hidden = false; void m.offsetWidth; m.classList.add('is-open');
    document.body.classList.add('modal-open');
    current = m;
    setTimeout(() => { const f = $('input, textarea', m) || $('[data-close]', m); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function hide(m, quick) {
    m.classList.remove('is-open');
    if (quick) m.hidden = true; else setTimeout(() => { if (!m.classList.contains('is-open')) m.hidden = true; }, 360);
    if (current === m) current = null;
    if (!quick) {
      document.body.classList.remove('modal-open');
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
  }
  $$('.modal').forEach(m => {
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) hide(m); });
    m.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const f = focusables(m), i = f.indexOf(document.activeElement);
      if (!f.length) return;
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && current && $('#lb').hidden) hide(current); });
  return { show, hide, get open() { return current; } };
})();

/* ---------- 01 · Work: carousel 3D, beberapa kartu proyek terlihat sekaligus (saring, geser, detail di modal) ---------- */
let openWork = () => {};
(function works() {
  const stage = $('#works');
  if (!stage) return;
  const cards = $$('.work', stage), pm = $('#projModal');
  const pad = v => String(v).padStart(2, '0');
  const title = c => $('.work__title', c).textContent.trim();
  const prep = c => {
    const demo = $('[data-demo]', c), badge = $('.work__badge', c);
    if (demo && demo.dataset.demo) { badge.textContent = 'Live'; badge.classList.add('is-live'); }
    c.setAttribute('aria-label', `Lihat detail proyek ${title(c)}`);
  };
  cards.forEach(prep);
  const dotsEl = $('#workDots'), counter = $('#workCount');
  let list = cards.slice(), cur = 0, dragX = 0, entered = reduceMotion, dots = [];
  const buildDots = () => {
    dots = list.map((c, i) => {
      const d = document.createElement('button'); d.type = 'button'; d.className = 'cf__dot';
      d.setAttribute('aria-label', `Proyek ${i + 1}: ${title(c)}`);
      d.addEventListener('click', () => go(i));
      return d;
    });
    dotsEl.replaceChildren(...dots);
  };
  const STEP = [0, .64, 1.12, 1.5, 1.82];
  function layout() {
    const w = cards[0].offsetWidth, n = list.length;
    cards.forEach(c => {
      const i = list.indexOf(c);
      if (i < 0) {
        c.style.transform = 'translateX(-50%) translateZ(-760px) scale(.7)';
        c.style.opacity = '0'; c.style.pointerEvents = 'none'; c.style.zIndex = '0';
        c.classList.remove('is-active', 'is-tilt'); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true');
        return;
      }
      let o = i - cur;
      if (n > 2) { if (o > n / 2) o -= n; if (o < -n / 2) o += n; }
      const a = Math.abs(o), s = Math.sign(o), on = o === 0;
      const x = entered ? s * w * (STEP[Math.min(a, 4)] + Math.max(0, a - 4) * .3) + dragX : 0;
      const z = entered ? -a * 170 : -420, ry = entered ? clamp(-o * 16, -34, 34) : 0;
      c.style.transform = `translateX(calc(-50% + ${x.toFixed(1)}px)) translateZ(${z}px) rotateY(${ry}deg)` + (on ? ' rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))' : '');
      c.style.opacity = !entered || a > 3 ? '0' : a > 2 ? '.6' : '1';   // kartu dekat tetap padat (tidak tembus pandang)
      c.style.filter = a ? `brightness(${(1 - a * .13).toFixed(2)}) saturate(${(1 - a * .12).toFixed(2)})` : '';
      c.style.zIndex = String(20 - a);
      c.style.pointerEvents = a > 3 ? 'none' : '';
      c.classList.toggle('is-active', on);
      if (!on) c.classList.remove('is-tilt');
      c.tabIndex = on ? 0 : -1;
      c.setAttribute('aria-hidden', String(!on));
    });
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === cur)));
    if (counter) counter.textContent = `${pad(cur + 1)} / ${pad(n)}`;
  }
  function measure() {
    cards.forEach(c => { c.style.height = ''; });
    const h = Math.max(...cards.map(c => c.offsetHeight));
    cards.forEach(c => { c.style.height = h + 'px'; });
    stage.style.setProperty('--cf-h', (h + 80) + 'px');
    layout();
  }
  const go = i => { const n = list.length; if (!n) return; cur = (i + n) % n; dragX = 0; layout(); };
  $('#workPrev').addEventListener('click', () => go(cur - 1));
  $('#workNext').addEventListener('click', () => go(cur + 1));
  stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
  });

  // saring per kategori
  const btns = $$('#workFilter .filters__btn');
  let filter = 'all';
  const filtered = () => cards.filter(c => filter === 'all' || c.dataset.cat === filter);
  btns.forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.f;
    btns.forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    list = filtered();
    cur = 0; buildDots(); layout();
  }));

  // kartu tengah: miring 3D; kartu samping: klik untuk ke tengah
  const bind = c => {
    c.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || stage.classList.contains('is-drag')) return;
      if (!c.classList.contains('is-active') || reduceMotion) return;
      c.classList.add('is-tilt');
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', ((x - .5) * 9).toFixed(2) + 'deg');
      c.style.setProperty('--rx', ((.5 - y) * 7).toFixed(2) + 'deg');
      c.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      c.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    c.addEventListener('pointerleave', () => {
      c.classList.remove('is-tilt');
      ['--rx', '--ry'].forEach(p => c.style.removeProperty(p));
    });
    c.addEventListener('click', () => {
      if (c.classList.contains('is-active')) openWork(cards.indexOf(c), c);
      else { const i = list.indexOf(c); if (i >= 0) go(i); }
    });
    c.addEventListener('keydown', e => { if (e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openWork(cards.indexOf(c), c); } });
  };
  cards.forEach(bind);

  // geser dengan mouse / jari
  let sx = 0, sy = 0, down = false, moved = false, pid = null;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    down = true; moved = false; sx = e.clientX; sy = e.clientY; pid = e.pointerId;
  });
  stage.addEventListener('pointermove', e => {
    if (!down || e.pointerId !== pid) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      moved = true; stage.setPointerCapture(pid); stage.classList.add('is-drag');
    }
    dragX = dx; layout();
  });
  const end = e => {
    if (!down || (e && e.pointerId !== pid)) return;
    down = false; stage.classList.remove('is-drag');
    if (moved) { const dx = dragX; dragX = 0; if (Math.abs(dx) > 60) go(cur + (dx < 0 ? 1 : -1)); else layout(); }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

  // masuk: kartu menyebar dari tengah saat bagian ini terlihat
  if (!entered) new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); entered = true; layout(); } }, { threshold: .2 }).observe(stage);
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 120); });
  buildDots();
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  addEventListener('load', measure, { once: true });

  // detail proyek di modal: galeri geser, cerita proyek, dan daftar file dari GitHub
  const box = $('#pmBox'), view = $('#pmView'), strip = $('#pmShots'), pips = $('#pmDots'), tabs = $$('.pm__tab', pm);
  const slug = c => title(c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let mcur = 0, shot = 0, slides = [], shots = [], thumbs = [], swiped = false, repoList = [];

  const load = i => {
    const im = $('img[data-src]', slides[(i + slides.length) % slides.length]);
    if (!im) return;
    im.src = im.dataset.src; im.removeAttribute('data-src');
    const ready = () => im.classList.add('is-ready');
    if (im.complete) ready(); else im.addEventListener('load', ready, { once: true });
  };
  // live = ikut jari (tanpa transisi); selain itu bergeser halus ke tempatnya
  const put = (el, pct, px, live) => { el.classList.toggle('is-live', live); el.style.transform = `translate3d(calc(${pct}% + ${px}px), 0, 0)`; };
  function mark() {
    const cap = shots[shot].dataset.cap;
    $('#pmCount').textContent = `${pad(shot + 1)} / ${pad(slides.length)}`;
    $('#pmLabelCap').textContent = $('#pmCap').textContent = cap;
    thumbs.forEach((b, k) => { b.classList.toggle('is-on', k === shot); b.setAttribute('aria-pressed', String(k === shot)); });
    [...pips.children].forEach((d, k) => d.classList.toggle('is-on', k === shot));
    const t = thumbs[shot];
    strip.scrollTo({ left: t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  function showShot(i, dir, dragged) {
    const n = slides.length, to = (i + n) % n;
    if (n < 2 || to === shot) return;
    const from = slides[shot], next = slides[to];
    dir = dir || Math.sign(to - shot);
    load(to);
    if (!dragged) put(next, dir * 100, 0, true);
    void next.offsetWidth;
    put(from, -dir * 100, 0, false); put(next, 0, 0, false);
    from.classList.remove('is-on'); next.classList.add('is-on');
    shot = to; load(to + 1); load(to - 1);
    mark();
  }
  $('#shotPrev').addEventListener('click', () => showShot(shot - 1, -1));
  $('#shotNext').addEventListener('click', () => showShot(shot + 1, 1));

  // geser gambar dengan jari
  let drag = null;
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !e.isPrimary || slides.length < 2 || e.target.closest('button')) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dir: 0, on: false };
  });
  view.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, n = slides.length;
    if (!drag.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.on = true; view.setPointerCapture(drag.id);
    }
    const dir = dx < 0 ? 1 : -1, near = slides[(shot + dir + n) % n];
    if (drag.near && drag.near !== near) put(drag.near, drag.dir * 100, 0, false);
    Object.assign(drag, { dx, dir, near });
    load(shot + dir);
    put(slides[shot], 0, dx, true); put(near, dir * 100, dx, true);
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { on, dx, dir, near } = drag;
    drag = null;
    if (!on) return;
    swiped = true; setTimeout(() => { swiped = false; }, 350);
    if (e.type === 'pointerup' && Math.abs(dx) > Math.min(70, view.clientWidth * .18)) showShot(shot + dir, dir, true);
    else { put(slides[shot], 0, 0, false); put(near, dir * 100, 0, false); }
  };
  view.addEventListener('pointerup', drop);
  view.addEventListener('pointercancel', drop);

  // layar penuh: tombol di pojok, atau klik gambarnya
  const full = () => {
    const el = slides[shot], im = $('img', el), mock = $('.mock', el);
    if (im && im.naturalWidth) { const i = new Image(); i.src = im.currentSrc || im.src; i.alt = im.alt; lbOpen(i, title(cards[mcur]), $('#pmFull')); }
    else if (mock) lbOpen(mock.cloneNode(true), title(cards[mcur]), $('#pmFull'));
  };
  view.addEventListener('click', e => { if (!swiped && (!e.target.closest('button') || e.target.closest('#pmFull'))) full(); });

  function tab(on) {
    box.style.minHeight = on === tabs[1] ? `min(${box.offsetHeight}px, 100%)` : '';   // panel tidak mengecil saat pindah tab
    tabs.forEach(b => {
      b.setAttribute('aria-selected', String(b === on)); b.tabIndex = b === on ? 0 : -1;
      $('#' + b.getAttribute('aria-controls')).hidden = b !== on;
    });
    if (on === tabs[1]) showFiles(cards[mcur]);
  }
  tabs.forEach(b => b.addEventListener('click', () => { tab(b); box.scrollTo({ top: 0 }); }));

  // tab "Kode & file": bahasa dan isi folder utama repo, diambil dari GitHub saat tabnya dibuka
  const repoData = new Map();
  async function showFiles(c) {
    const repo = c.dataset.repo, out = $('#pmCode'), say = (...kids) => out.replaceChildren(make('p', 'pm__note', ...kids));
    if (!repoData.has(repo)) {
      say('Mengambil daftar file dari GitHub…');
      repoData.set(repo, Promise.all(['contents', 'languages'].map(async part => {
        const r = await fetch(`https://api.github.com/repos/${repo}/${part}`);
        if (!r.ok) throw new Error('GitHub ' + r.status);
        return r.json();
      })));
    }
    let data = null;
    try { data = await repoData.get(repo); } catch { repoData.delete(repo); }
    if (cards[mcur] !== c) return;
    const link = (text, url, cls) => { const a = make('a', cls, text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
    if (!data) { say('Daftar file belum bisa diambil dari GitHub. ', link('Buka repositorinya ↗', 'https://github.com/' + repo)); return; }

    const langs = Object.entries(data[1]).sort((x, y) => y[1] - x[1]), total = langs.reduce((n, l) => n + l[1], 0);
    const top = langs.slice(0, 4), rest = total - top.reduce((n, l) => n + l[1], 0);
    if (rest > 0) top.push(['Lainnya', rest]);
    const pct = v => { const n = v / total * 100; return n < 1 ? '<1%' : Math.round(n) + '%'; };
    const bar = make('div', 'pm__langbar', ...top.map(([, v]) => { const i = make('i'); i.style.flexGrow = v; return i; }));
    bar.setAttribute('aria-hidden', 'true');
    const legend = make('ul', 'pm__langs', ...top.map(([k, v]) => make('li', '', k + ' ', make('b', '', pct(v)))));

    const info = repoList.find(r => r.full_name.toLowerCase() === repo.toLowerCase());
    const head = make('div', 'pm__repo', link(repo + ' ↗', 'https://github.com/' + repo));
    if (info) head.append(make('span', '', 'Diperbarui ' + new Date(info.pushed_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })));

    const files = data[0].filter(f => /^[\w.-]+$/.test(f.name) && f.name !== '__pycache__').sort((x, y) => (y.type === 'dir') - (x.type === 'dir') || x.name.localeCompare(y.name));
    const size = b => b < 1024 ? b + ' B' : (b / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' KB';
    const rows = make('ul', 'pm__files', ...files.map(f => {
      const a = link('', f.html_url, f.type === 'dir' ? 'is-dir' : '');
      a.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${f.type === 'dir' ? 'M3 6.5h6l2 2.5h10v10.5H3z' : 'M6 3h8l4 4v14H6zM14 3v4h4'}"/></svg>`;
      a.append(make('span', '', f.name), make('small', '', f.type === 'dir' ? 'Folder' : size(f.size)));
      return make('li', '', a);
    }));
    out.replaceChildren(head, ...(total ? [bar, legend] : []), rows);
  }

  function fill(i) {
    mcur = (i + cards.length) % cards.length;
    const c = cards[mcur], story = $('.work__case', c), img = $('.project__shot', c), demo = $('[data-demo]', c);
    const kind = $('.work__kind', c).textContent;
    $('#pmKind').textContent = kind;
    $('#pmTitle').textContent = title(c);
    $('#pmTag').textContent = story ? story.dataset.tag : '';
    $('#pmPage').textContent = `${pad(mcur + 1)} / ${pad(cards.length)}`;

    shots = $$('.work__shots li', c); shot = 0; drag = null;
    view.style.setProperty('--ar', img && img.getAttribute('width') ? (img.getAttribute('width') / img.getAttribute('height')).toFixed(3) : '1.6');
    if (shots.length) slides = shots.map(li => {
      const im = new Image(); im.alt = li.dataset.cap; im.decoding = 'async'; im.draggable = false; im.dataset.src = li.dataset.src;
      return make('div', 'pm__slide', im);
    });
    else {
      const m = $('.work__media', c).cloneNode(true); m.className = 'pm__slide';
      slides = [m];
    }
    slides[0].classList.add('is-on');
    $('#pmSlides').replaceChildren(...slides);
    thumbs = shots.map((li, k) => {
      const im = new Image(), b = make('button', 'pm__shot', im, make('span', '', `${pad(k + 1)} · ${li.dataset.name}`));
      im.alt = ''; im.decoding = 'async';
      im.onerror = () => { im.onerror = null; im.src = li.dataset.src; };   // versi kecilnya belum ada: pakai gambar aslinya
      im.src = li.dataset.src.replace('assets/projects/', 'assets/projects/kecil/');
      b.type = 'button'; b.setAttribute('aria-label', `Gambar ${k + 1}: ${li.dataset.cap}`);
      b.addEventListener('click', () => showShot(k));
      return b;
    });
    strip.replaceChildren(...thumbs);
    pips.replaceChildren(...shots.map(() => make('i')));
    const many = shots.length > 1;
    [strip, pips, $('#pmLabel'), $('#pmCap')].forEach(n => { n.hidden = !shots.length; });
    [$('#shotPrev'), $('#shotNext')].forEach(n => { n.hidden = !many; });
    if (shots.length) { load(0); if (many) load(1); mark(); strip.scrollLeft = 0; }

    const part = (name, text) => make('div', '', make('p', 'pm__h', name), make('p', 'pm__p', text));
    $('#pmStory').replaceChildren(...(story
      ? [part('Tantangan', story.children[0].textContent), part('Solusi', story.children[1].textContent)]
      : [part('Tentang proyek', $('.work__desc', c).textContent)]));
    $('#pmType').textContent = kind.replace(/^\d+ · /, '');
    $('#pmStatus').textContent = demo && demo.dataset.demo ? 'Online, bisa langsung dicoba' : /kolaborasi/i.test(kind) ? 'Proyek kolaborasi' : c.dataset.repo ? 'Kode terbuka di GitHub' : 'Live demo menyusul';
    $('#pmTech').textContent = $$('.chips li', c).map(li => li.textContent).join(' · ');
    $('#pmLinks').replaceChildren(...$$('.work__links a', c).map(a => {
      const n = a.cloneNode(true);
      if (n.hasAttribute('data-demo') && !n.dataset.demo) n.addEventListener('click', e => { e.preventDefault(); toast('Live demo segera hadir 🚀'); });
      return n;
    }));
    $('#pmAsk').href = waLink(`Halo Ael, saya tertarik dibuatkan proyek seperti ${title(c)}.`);

    tabs[1].hidden = !c.dataset.repo;
    tab(tabs[0]);
    box.scrollTop = 0;
    box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
  }
  openWork = (i, opener) => { fill(i); modal.show(pm, opener); };
  $('#pmPrev').addEventListener('click', () => fill(mcur - 1));
  $('#pmNext').addEventListener('click', () => fill(mcur + 1));
  document.addEventListener('keydown', e => {
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!dir || modal.open !== pm || !$('#lb').hidden) return;
    if (e.target.closest('[role="tablist"]')) { const t = tabs.find(b => b.getAttribute('aria-selected') !== 'true' && !b.hidden); if (t) { tab(t); t.focus(); } }
    else if (!$('#pmCase').hidden) showShot(shot + dir, dir);
  });

  // bagikan: link yang langsung membuka detail proyek ini
  $('#pmShare').addEventListener('click', async () => {
    const c = cards[mcur], url = `${location.href.split('#')[0]}#project-${slug(c)}`;
    if (isTouch && navigator.share) {
      try { await navigator.share({ title: `${title(c)} · Portfolio Ael`, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    await copyText(url);
    toast('Link proyek disalin.');
  });
  const fromLink = () => {
    const m = location.hash.match(/^#project-(.+)$/), c = m && cards.find(x => slug(x) === m[1]);
    if (!c) return !m;
    if (list.includes(c)) go(list.indexOf(c));
    stage.scrollIntoView({ block: 'center', behavior: 'instant' });
    openWork(cards.indexOf(c), c);
    return true;
  };
  onReady(() => { if (!fromLink()) document.addEventListener('works:change', fromLink, { once: true }); });
  addEventListener('hashchange', fromLink);
  $$('[data-open-work]').forEach(b => {
    const c = cards[+b.dataset.openWork];
    b.addEventListener('click', () => { const i = cards.indexOf(c); if (i >= 0) openWork(i, b); else toast('Proyek ini sudah tidak ada di GitHub saya.'); });
  });

  // daftar proyek mengikuti GitHub; kalau GitHub tidak bisa dihubungi, kartu di index.html tetap tampil
  githubRepos(CONFIG.github).then(repos => {
    if (!repos) return;
    repoList = repos;
    const left = new Map(repos.map(r => [r.full_name.toLowerCase(), r])), shown = list[cur];
    cards.slice().forEach(c => {
      const key = (c.dataset.repo || '').toLowerCase(), r = left.get(key);
      if (!key) return;
      left.delete(key);
      if (!r) { cards.splice(cards.indexOf(c), 1); c.remove(); return; }
      if (r.homepage) setDemo(c, r.homepage);
      prep(c);
    });
    const hide = CONFIG.github.hide.map(n => n.toLowerCase());
    [...left].filter(([k, r]) => !r.fork && r.size > 0 && !hide.includes(k)).forEach(([, r]) => {
      const c = repoCard(r, CONFIG.github.user);
      cards.push(c); stage.append(c); prep(c); bind(c);
    });
    cards.forEach((c, i) => { const k = $('.work__kind', c); k.textContent = k.textContent.replace(/^\d+/, pad(i + 1)); });
    list = filtered(); cur = Math.max(0, list.indexOf(shown));
    buildDots(); measure();
    const stat = $('#statWorks');
    if (stat) { if (stat.textContent === stat.dataset.count) stat.textContent = cards.length; stat.dataset.count = cards.length; }
    document.dispatchEvent(new Event('works:change'));
  });
})();

/* ---------- GitHub: ambil daftar repo publik (disimpan 30 menit di browser karena API-nya dibatasi 60 permintaan per jam) ---------- */
async function githubRepos({ user, collabs }) {
  const KEY = 'ael:repos', id = [user, ...collabs].join();
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* penyimpanan diblokir */ }
  if (!old || old.id !== id || !Array.isArray(old.repos)) old = null;
  if (old && Date.now() - old.t < 30 * 60e3) return old.repos;
  const get = async path => {
    const r = await fetch('https://api.github.com' + path, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return r.json();
  };
  const mine = async () => {
    const all = [];
    for (let p = 1; ; p++) {
      const page = await get(`/users/${user}/repos?per_page=100&sort=pushed&page=${p}`);
      if (!page) throw new Error('Akun GitHub tidak ditemukan');
      all.push(...page);
      if (page.length < 100) return all;
    }
  };
  try {
    const [own, ...others] = await Promise.all([mine(), ...collabs.map(n => get('/repos/' + n))]);
    const repos = [...own, ...others.filter(Boolean)].map(r => ({
      full_name: r.full_name, name: r.name, owner: r.owner.login, description: r.description, language: r.language, topics: r.topics || [],
      homepage: /^https?:\/\//i.test(r.homepage || '') ? r.homepage : '', url: r.html_url, fork: r.fork, size: r.size, pushed_at: r.pushed_at,
    }));
    try { localStorage.setItem(KEY, JSON.stringify({ id, t: Date.now(), repos })); } catch { /* penyimpanan diblokir */ }
    return repos;
  } catch { return old && old.repos; }
}

function setDemo(card, url) {
  let a = $('[data-demo]', card);
  if (!a) {
    a = document.createElement('a'); a.className = 'btn btn--sm btn--primary'; a.textContent = 'Live demo ↗';
    $('.work__links', card).prepend(a);
  }
  a.dataset.demo = a.href = url; a.target = '_blank'; a.rel = 'noopener';
}

// kartu otomatis untuk repo yang belum punya kartu di index.html
function repoCard(r, user) {
  const el = make;
  const tags = r.topics.map(t => t.toLowerCase()), has = (...k) => k.some(t => tags.includes(t));
  const cat = has('game', 'roblox') || /^luau?$/i.test(r.language) ? 'game'
    : has('ai', 'machine-learning', 'computer-vision') || /^(python|jupyter notebook)$/i.test(r.language) ? 'ai'
    : has('sistem-informasi', 'information-system') ? 'si' : 'web';
  const label = { game: 'Game', ai: 'AI & eksperimen', si: 'Sistem informasi', web: 'Web app' }[cat];
  const lang = r.language === 'Blade' ? 'Laravel' : r.language, collab = r.owner.toLowerCase() !== user.toLowerCase();
  const name = r.name.replace(/[-_]+/g, ' ').trim().replace(/(^|\s)\S/g, s => s.toUpperCase());

  const img = el('img', 'project__shot');
  img.setAttribute('onerror', 'this.remove()');
  img.loading = 'lazy'; img.draggable = false; img.alt = `Tampilan ${name}`; img.src = `assets/projects/${encodeURIComponent(r.name)}.jpg`;
  const mock = el('div', 'mock mock--repo',
    el('div', 'mock__bar', el('i'), el('i'), el('i'), el('span', '', 'github.com/' + r.full_name)),
    el('div', 'mock__body', el('b', '', name), el('span', '', lang || 'Repositori')));
  mock.setAttribute('aria-hidden', 'true');

  const src = el('a', 'btn btn--sm btn--ghost', 'Source code ↗');
  src.href = r.url; src.target = '_blank'; src.rel = 'noopener';
  const chips = [...new Set([lang, ...r.topics].filter(Boolean))].slice(0, 6);
  const c = el('article', 'work',
    el('div', 'work__media project__media', img, mock),
    el('div', 'work__body',
      el('div', 'work__meta', el('span', 'work__kind', `00 · ${label}${collab ? ' · Kolaborasi' : ''}`), el('span', 'work__badge', collab ? 'Kolaborasi' : 'Source')),
      el('h3', 'work__title', name),
      el('p', 'work__desc', r.description || 'Belum ada deskripsi untuk proyek ini. Kodenya bisa dilihat di GitHub.'),
      el('ul', 'chips', ...chips.map(t => el('li', '', t))),
      el('div', 'work__links', src)));
  c.dataset.repo = r.full_name; c.dataset.cat = cat; c.tabIndex = 0;
  c.setAttribute('role', 'button'); c.setAttribute('aria-haspopup', 'dialog');
  if (r.homepage) setDemo(c, r.homepage);
  return c;
}

/* ---------- 02 · Stack: logo berjalan, kartu teknologi, saring, detail proyek yang memakainya ---------- */
(function tech() {
  const cards = $$('.tcard');
  if (!cards.length) return;
  $$('.bcard--groups .group').forEach((g, i) => g.style.setProperty('--i', i));
  // logo gagal dimuat (offline / CDN diblokir): tampilkan singkatan huruf
  const iconFail = img => { const fail = () => { img.parentNode && img.parentNode.classList.add('is-txt'); img.remove(); }; if (img.complete && img.naturalWidth === 0) fail(); else img.addEventListener('error', fail); };
  $$('.tcard__ico img').forEach(iconFail);

  const works = () => $$('.work');
  const chipsOf = w => $$('.chips li', w).map(li => li.textContent.trim().toLowerCase());
  const used = card => {
    const m = card.dataset.match || '';
    if (m === '*') return works();
    if (!m) return [];
    const keys = m.split('|').map(k => k.toLowerCase());
    return works().filter(w => chipsOf(w).some(ch => keys.some(k => ch === k || ch.startsWith(k))));
  };
  const count = () => cards.forEach(c => { const n = used(c).length; $('.tcard__n', c).textContent = n ? `${n} proyek` : 'Proyek pribadi'; });
  count();
  document.addEventListener('works:change', count);

  // baris logo berjalan (abu-abu, berwarna saat diarahkan kursor atau diklik)
  const track = $('#logosTrack');
  if (track) {
    const chips = cards.map(c => {
      const chip = document.createElement('span');
      chip.className = 'logo-chip'; chip.style.setProperty('--c', c.style.getPropertyValue('--c'));
      const ico = $('.tcard__ico', c), im = ico.querySelector('img, svg');
      if (im) { const cl = im.cloneNode(true); chip.append(cl); if (cl.tagName === 'IMG') cl.addEventListener('error', () => cl.remove()); }
      const s = document.createElement('span'); s.textContent = $('.tcard__name', c).textContent; chip.append(s);
      return chip;
    });
    const set = [...chips, ...chips.map(x => x.cloneNode(true))];
    track.append(...set, ...set.map(x => x.cloneNode(true)));
    track.addEventListener('click', e => {
      const chip = e.target.closest('.logo-chip');
      if (chip) $$('.logo-chip', track).forEach(x => x.classList.toggle('is-on', x === chip && !x.classList.contains('is-on')));
    });
  }

  // saring per kategori
  const btns = $$('#techFilter .filters__btn');
  btns.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.f;
    btns.forEach(x => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    cards.forEach(c => { c.hidden = !(f === 'all' || c.dataset.cat === f); });
    const d = $('#tcards'); if (d && d._refresh) d._refresh();
  }));
  // nama teknologi di kartu teratas, besar di sebelah tumpukan
  const now = $('#techNow'), deckEl = $('#tcards');
  if (now && deckEl) deckEl.addEventListener('deck:change', e => {
    const c = e.detail.card, nm = $('.tcard__name', c);
    now.textContent = nm ? nm.textContent : '';
    now.style.setProperty('--c', c.style.getPropertyValue('--c'));
    if (!reduceMotion && now.animate) now.animate([{ opacity: 0, transform: 'translateY(10px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 450, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  });

  // detail teknologi
  const tm = $('#techModal'), ico = $('#tmIco'), list = $('#tmList');
  cards.forEach(c => { const opener = $('.tcard__more', c) || c; opener.addEventListener('click', e => {
    e.stopPropagation();
    const src = $('.tcard__ico', c);
    ico.className = 'tm__ico' + (src.classList.contains('is-txt') ? ' is-txt' : '');
    ico.dataset.txt = src.dataset.txt || '';
    ico.style.setProperty('--c', c.style.getPropertyValue('--c'));
    ico.innerHTML = src.innerHTML;
    $('#tmTitle').textContent = $('.tcard__name', c).textContent;
    $('#tmCrumb').textContent = $('.tcard__cat', c).textContent;
    $('#tmDesc').textContent = c.dataset.use;
    const ws = used(c);
    $('#tmListK').textContent = ws.length ? `Dipakai di ${ws.length} proyek` : 'Proyek yang memakainya';
    if (!ws.length) {
      const p = document.createElement('p'); p.className = 'tm__empty';
      p.textContent = c.dataset.empty || 'Belum ada proyek di portfolio ini yang memakainya.';
      list.replaceChildren(p);
    } else list.replaceChildren(...ws.map((w, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tm__item'; b.style.setProperty('--i', i);
      const th = document.createElement('span'); th.className = 'tm__thumb';
      const shot = $('.project__shot', w);
      if (shot) { const im = new Image(); im.src = shot.currentSrc || shot.src; im.alt = ''; im.onerror = () => im.remove(); th.append(im); }
      const txt = document.createElement('span'), sm = document.createElement('small'), bt = document.createElement('b');
      sm.textContent = $('.work__kind', w).textContent; bt.textContent = $('.work__title', w).textContent; txt.append(sm, bt);
      const arr = document.createElement('span'); arr.textContent = '↗'; arr.setAttribute('aria-hidden', 'true');
      b.append(th, txt, arr);
      b.addEventListener('click', () => openWork(works().indexOf(w), opener));
      return b;
    }));
    modal.show(tm, opener);
  }); });
})();

/* ---------- 03 · Layanan: akordeon + pita mengalir yang masuk dari arah kursor ---------- */
(function xrows() {
  const rows = $$('.xrow');
  if (!rows.length) return;
  function setOpen(row, open) {
    const head = $('.xrow__head', row), panel = $('.xrow__panel', row);
    if ((head.getAttribute('aria-expanded') === 'true') === open) return;
    head.setAttribute('aria-expanded', String(open));
    row.classList.toggle('is-open', open);
    if (panel._anim) panel._anim.cancel();
    if (reduceMotion || !panel.animate) { panel.hidden = !open; return; }
    if (open) {
      panel.hidden = false;
      panel._anim = panel.animate([{ height: '0px', opacity: 0 }, { height: panel.scrollHeight + 'px', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      panel._anim.onfinish = () => { panel._anim = null; };
    } else {
      panel._anim = panel.animate([{ height: panel.scrollHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5, 0, .25, 1)' });
      panel._anim.onfinish = () => { panel.hidden = true; panel._anim = null; };
    }
  }
  rows.forEach(row => {
    const head = $('.xrow__head', row), flow = $('.xrow__flow', row);
    head.addEventListener('click', () => {
      const open = head.getAttribute('aria-expanded') !== 'true';
      rows.forEach(r => { if (r !== row) setOpen(r, false); });
      setOpen(row, open);
    });
    if (!flow || isTouch) return;
    const text = flow.textContent.trim(), thumbs = (flow.dataset.thumbs || '').split('|').filter(Boolean);
    const unit = () => {
      const out = [];
      for (let k = 0; k < 3; k++) {
        const s = document.createElement('span'); s.textContent = text; out.push(s);
        if (thumbs.length) { const im = new Image(); im.src = thumbs[k % thumbs.length]; im.alt = ''; im.loading = 'lazy'; im.onerror = () => im.remove(); out.push(im); }
        else { const b = document.createElement('b'); b.textContent = '✦'; out.push(b); }
      }
      return out;
    };
    const track = document.createElement('span');
    track.className = 'xrow__track'; track.append(...unit(), ...unit());
    flow.replaceChildren(track);
    const from = e => { const r = head.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; };
    head.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      flow.style.transition = 'none';
      head.classList.remove('is-flow'); head.classList.toggle('from-bot', from(e));
      void flow.offsetWidth; flow.style.transition = '';
      head.classList.add('is-flow');
    });
    head.addEventListener('pointerleave', e => { head.classList.toggle('from-bot', from(e)); head.classList.remove('is-flow'); });
  });
})();

/* ---------- Tumpukan kartu (Tech Stack) ----------
   Klik / ketuk kartu depan, atau seret ke atas: kartu terbang lalu pindah ke belakang tumpukan.
   Seret ke bawah = kartu sebelumnya. Di HP: geser ke samping.
   Kartu dengan atribut hidden dilewati (dipakai filter Tech Stack: deck._refresh() setelah mengubahnya). */
(function decks() {
  const pad = v => String(v).padStart(2, '0');
  $$('.deck').forEach(deck => {
    if (!deck.children.length) return;
    const wrap = deck.parentElement, label = deck.dataset.label || 'Kartu';
    const pills = deck.dataset.pills ? $$(deck.dataset.pills + ' button') : [];
    const numEl = deck.dataset.num ? $(deck.dataset.num) : null, totEl = deck.dataset.total ? $(deck.dataset.total) : null;
    const T = reduceMotion ? 20 : 430;
    let cards = [], n = 0, cur = 0, busy = false, dots = [];

    const mk = (lab, d) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'deck__btn'; b.setAttribute('aria-label', lab);
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;
      return b;
    };
    const prevB = mk(`${label} sebelumnya`, 'm15 18-6-6 6-6'), nextB = mk(`${label} berikutnya`, 'm9 18 6-6-6-6');
    const ctl = document.createElement('div'); ctl.className = 'deck__ctl';
    const count = document.createElement('span'); count.className = 'deck__count';
    const dotsEl = document.createElement('div'); dotsEl.className = 'deck__dots';
    pills.forEach((p, i) => p.addEventListener('click', () => goTo(i)));
    ctl.append(prevB, pills.length || deck.children.length > 8 ? count : dotsEl, nextB);
    const hint = document.createElement('p'); hint.className = 'deck__hint'; hint.setAttribute('aria-live', 'polite');
    wrap.append(ctl, hint);

    const collect = () => {
      [...deck.children].forEach(c => { if (c.hidden) { c.classList.remove('fly', 'snap'); c.removeAttribute('data-front'); } });
      cards = [...deck.children].filter(c => !c.hidden); n = cards.length; cur = 0; busy = false;
      cards.forEach((c, i) => c.style.setProperty('--rs', i % 2 ? 1 : -1));
      if (!pills.length) {
        dots = cards.map((_, i) => {
          const d = document.createElement('button'); d.type = 'button'; d.className = 'deck__dot'; d.setAttribute('aria-label', `${label} ${i + 1}`);
          d.addEventListener('click', () => goTo(i)); return d;
        });
        dotsEl.replaceChildren(...dots);
      }
    };
    const render = () => {
      cards.forEach((c, i) => {
        const o = (i - cur + n) % n;
        c.style.setProperty('--o', Math.min(o, 3));
        c.toggleAttribute('data-front', o === 0);
        c.toggleAttribute('data-hide', o > 2);
        c.setAttribute('aria-hidden', String(o !== 0));
        c.inert = o !== 0;
      });
      dots.forEach((d, i) => d.setAttribute('aria-current', String(i === cur)));
      pills.forEach((p, i) => { p.classList.toggle('on', i === cur); p.setAttribute('aria-current', String(i === cur)); });
      count.textContent = `${pad(cur + 1)} / ${pad(n)}`;
      if (numEl) numEl.textContent = pad(cur + 1);
      if (totEl) totEl.textContent = `/ ${pad(n)}`;
      hint.textContent = `${label} ${cur + 1} dari ${n}`;
      if (n) deck.dispatchEvent(new CustomEvent('deck:change', { detail: { card: cards[cur], index: cur, total: n } }));
    };
    const next = () => {
      if (n < 2 || busy) return; busy = true;
      const front = cards[cur];
      front.classList.add('fly');
      cur = (cur + 1) % n; render();
      setTimeout(() => { front.classList.add('snap'); front.classList.remove('fly'); void front.offsetWidth; front.classList.remove('snap'); busy = false; }, T);
    };
    const prev = () => {
      if (n < 2 || busy) return; busy = true;
      cur = (cur - 1 + n) % n;
      const back = cards[cur];
      back.classList.add('snap', 'fly'); void back.offsetWidth;
      back.classList.remove('snap', 'fly');
      render();
      setTimeout(() => { busy = false; }, T);
    };
    const goTo = i => {
      if (i === cur || busy) return;
      if (i === (cur + 1) % n) next();
      else if (i === (cur - 1 + n) % n) prev();
      else { cur = i; render(); }
    };
    prevB.addEventListener('click', prev);
    nextB.addEventListener('click', next);
    deck.addEventListener('keydown', e => {
      if (e.target !== deck) return;
      if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });

    // seret kartu depan: ikut kursor/jari, lepas jauh = ganti, klik tanpa geser = berikutnya
    let sx = 0, sy = 0, dx = 0, dy = 0, drag = null, pid = null;
    deck.addEventListener('pointerdown', e => {
      if ((e.button !== 0 && e.pointerType === 'mouse') || busy) return;
      const c = e.target.closest('.deck > *');
      if (!c || c.parentElement !== deck || !c.hasAttribute('data-front') || e.target.closest('a, button')) return;
      drag = c; pid = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0;
      c.classList.add('is-drag');
      if (e.pointerType === 'mouse') { deck.setPointerCapture(pid); e.preventDefault(); }
    });
    deck.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== pid) return;
      dx = e.clientX - sx; dy = e.clientY - sy;
      if (e.pointerType !== 'mouse') dy = 0;             // di HP geser ke atas/bawah tetap untuk scroll halaman
      drag.style.transform = `translate(${dx}px, ${dy}px) rotate(${(dx * .04 - dy * .02).toFixed(2)}deg)`;
      drag.style.opacity = String(Math.max(.4, 1 - Math.hypot(dx, dy) / 420));
    });
    const end = e => {
      if (!drag || e.pointerId !== pid) return;
      const c = drag; drag = null;
      c.classList.remove('is-drag'); c.style.transform = ''; c.style.opacity = '';
      if (e.type === 'pointercancel') return;
      if (dy < -50 || dx < -70) next();
      else if (dy > 50 || dx > 70) prev();
      else if (Math.hypot(dx, dy) < 6) next();
    };
    deck.addEventListener('pointerup', end);
    deck.addEventListener('pointercancel', end);

    // semua kartu setinggi kartu terpanjang, supaya tumpukannya rapi
    let lastW = 0;
    const size = () => {
      deck.style.removeProperty('--card-h');
      if (!cards.length) return;
      const h = Math.max(...cards.map(c => c.offsetHeight));
      deck.style.setProperty('--card-h', h + 'px');
    };
    new ResizeObserver(() => { if (deck.clientWidth !== lastW) { lastW = deck.clientWidth; size(); } }).observe(deck);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    collect(); render();
    deck._refresh = () => { collect(); size(); render(); };

    // demo sekali: begitu terlihat, kartu berganti sendiri satu putaran (berhenti kalau disentuh)
    if (deck.hasAttribute('data-demo') && n > 1 && !reduceMotion) {
      let touched = false;
      ['pointerdown', 'keydown'].forEach(ev => wrap.addEventListener(ev, () => { touched = true; }, { once: true }));
      new IntersectionObserver(([en], io) => {
        if (!en.isIntersecting) return; io.disconnect();
        let k = 0;
        const step = () => { if (touched || k >= n) return; k++; next(); setTimeout(step, 1300); };
        setTimeout(step, 1100);
      }, { threshold: .7 }).observe(deck);
    }
  });
})();

/* ---------- About: kartu bertumpuk saat di-scroll (Pendidikan, Fokus, Eksplorasi, Layanan) ----------
   Tiap kartu menempel (sticky); kartu di bawahnya menimpa, kartu lama mengecil & meredup. Tombol nomor = lompat ke kartu. */
(function stackCards() {
  const stack = $('#stack'), cards = $$('#stack .scard'), dots = $$('#stackDots button');
  if (!stack || !cards.length) return;
  let ticking = false;
  const paint = () => {
    ticking = false;
    let active = 0;
    cards.forEach((c, i) => {
      const r = c.getBoundingClientRect(), top = parseFloat(getComputedStyle(c).top) || 0;
      if (r.top <= top + 4) active = i;
      const next = cards[i + 1];
      if (!next || reduceMotion) return;
      const p = clamp(1 - (next.getBoundingClientRect().top - r.top) / Math.max(1, r.height), 0, 1);
      c.style.setProperty('--s', (1 - p * .05).toFixed(4));
      c.style.setProperty('--b', (1 - p * .3).toFixed(3));
    });
    dots.forEach((d, i) => { d.classList.toggle('on', i === active); d.setAttribute('aria-current', String(i === active)); });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } }, { passive: true });
  addEventListener('resize', paint);
  // lompat ke kartu ke-i: posisi alaminya = atas tumpukan + tinggi kartu-kartu sebelumnya
  const gap = () => parseFloat(getComputedStyle(stack).rowGap) || 0;
  dots.forEach((d, i) => d.addEventListener('click', () => {
    let y = stack.getBoundingClientRect().top + scrollY;
    for (let k = 0; k < i; k++) y += cards[k].offsetHeight + gap();
    y -= (parseFloat(getComputedStyle(cards[i]).top) || 0) - 2;
    scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
  }));
  paint();
})();

/* ---------- 06 · Sertifikat: grid kartu + viewer (sebelumnya / berikutnya, nomor halaman, perbesar) ---------- */
(function creds() {
  const grid = $('#creds'), m = $('#credModal');
  if (!grid || !m) return;
  const all = $$('.cred', grid), N = all.length, FEAT = 6;
  const pad = v => String(v).padStart(2, '0');
  const stage = $('#cvStage'), pages = $('#cvPages'), zoomB = $('#cvZoom'), verify = $('#cvVerify');
  let cur = 0, expanded = false;

  // kartu muncul bergantian saat discroll
  all.forEach((c, i) => c.style.setProperty('--i', i % 3));
  if (reduceMotion || !('IntersectionObserver' in window)) all.forEach(c => c.classList.add('is-in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { threshold: .15 });
    all.forEach(c => io.observe(c));
  }

  // lebih dari 6 = tampilkan 6 unggulan dulu, sisanya lewat tombol
  const tog = $('#credToggle');
  const applyMore = () => {
    all.forEach((c, i) => { c.hidden = !expanded && i >= FEAT; if (!c.hidden) c.classList.add('is-in'); });
    tog.hidden = N <= FEAT;
    tog.innerHTML = expanded ? `Ringkas ke ${pad(FEAT)} sertifikat unggulan <span aria-hidden="true">↑</span>` : `Lihat semua ${N} sertifikat <span aria-hidden="true">↓</span>`;
    tog.setAttribute('aria-expanded', String(expanded));
  };
  applyMore();
  tog.addEventListener('click', () => { expanded = !expanded; applyMore(); if (!expanded) grid.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }); });

  const pageBtns = all.map((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = pad(i + 1);
    b.setAttribute('aria-label', `Sertifikat ${i + 1}`);
    b.addEventListener('click', () => show(i, i > cur ? 1 : -1));
    return b;
  });
  pages.replaceChildren(...pageBtns);

  function show(i, dir) {
    cur = (i + N) % N;
    const c = all[cur], img = $('.cred__img', c), title = $('.cred__title', c).textContent;
    let node;
    if (img) { node = new Image(); node.src = img.currentSrc || img.src; node.alt = img.alt || title; node.className = 'cv__img'; }
    else {
      node = document.createElement('div'); node.className = 'cv__paper';
      const p = $('.cred__paper', c); if (p) node.append(p.cloneNode(true));
      if (c.classList.contains('is-soon')) { const s = document.createElement('span'); s.className = 'cv__soon'; s.textContent = 'Segera diunggah'; node.append(s); }
    }
    stage.replaceChildren(node);
    if (!reduceMotion && node.animate) node.animate([{ opacity: 0, transform: `translateX(${(dir || 0) * 40}px) scale(.97)` }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    $('#cvCrumb').textContent = `${pad(cur + 1)} / ${pad(N)} · ${c.dataset.issuer || 'Sertifikat'}`;
    $('#cvMeta').textContent = `${c.dataset.cat || 'Sertifikat'} · ${c.classList.contains('is-soon') ? 'Belum diunggah' : c.dataset.verify ? 'Terverifikasi' : 'Selesai'}`;
    $('#cvTitle').textContent = title;
    $('#cvDesc').textContent = $('.cred__desc', c).textContent;
    verify.hidden = !c.dataset.verify; if (c.dataset.verify) verify.href = c.dataset.verify;
    zoomB.hidden = !img;
    pageBtns.forEach((b, k) => b.setAttribute('aria-current', String(k === cur)));
  }
  all.forEach((c, i) => {
    c.addEventListener('click', () => { show(i, 0); modal.show(m, c); });
    c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(i, 0); modal.show(m, c); } });
  });
  $('#cvPrev').addEventListener('click', () => show(cur - 1, -1));
  $('#cvNext').addEventListener('click', () => show(cur + 1, 1));
  zoomB.addEventListener('click', () => { const im = $('img', stage); if (im && lbOpen) lbOpen(im.cloneNode(), $('#cvTitle').textContent, zoomB); });
  m.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(cur - 1, -1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(cur + 1, 1); }
  });
  // geser gambar di viewer untuk pindah (HP)
  let sx = null;
  stage.addEventListener('pointerdown', e => { sx = e.clientX; });
  stage.addEventListener('pointerup', e => { if (sx == null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 50) show(cur + (d < 0 ? 1 : -1), d < 0 ? 1 : -1); });
})();

/* ---------- 07 · Kemampuan: map berisi catatan skill + carousel kemampuan & proyek buktinya ---------- */
(function skillset() {
  const proof = $('#proof'), folder = $('#folder');
  if (!proof || !folder) return;
  const slides = $$('.proof__slide', proof), N = slides.length, bar = $('#proofBar'), holdB = $('#proofHold');
  const notes = $$('.note', folder);
  const pad = v => String(v).padStart(2, '0');
  const DUR = 6500;
  let cur = 0, el = 0, held = reduceMotion, hovering = false, visible = false, raf = 0, last = 0;

  function go(i) {
    cur = (i + N) % N; el = 0;
    slides.forEach((s, k) => { s.classList.toggle('is-on', k === cur); s.setAttribute('aria-hidden', String(k !== cur)); });
    const s = slides[cur];
    $('#proofCount').textContent = `${pad(cur + 1)} / ${pad(N)}`;
    $('#proofTag').textContent = s.dataset.tag;
    $('#proofSub').textContent = s.dataset.sub.replace(/&amp;/g, '&');
    notes.forEach((n, k) => n.classList.toggle('is-on', k === cur));
    bar.style.transform = 'scaleX(0)';
    kick();
  }
  const running = () => !held && !hovering && visible;
  const loop = now => {
    raf = 0;
    const dt = last ? Math.min(100, now - last) : 16; last = now;
    if (running()) {
      el += dt;
      bar.style.transform = `scaleX(${Math.min(1, el / DUR).toFixed(4)})`;
      if (el >= DUR) go(cur + 1);
    }
    if (running()) raf = requestAnimationFrame(loop); else last = 0;
  };
  const kick = () => { if (!raf && running()) raf = requestAnimationFrame(loop); };
  const setHeld = v => {
    held = v; holdB.setAttribute('aria-pressed', String(v)); holdB.classList.toggle('is-held', v);
    $('span', holdB).textContent = v ? 'Lanjut' : 'Tahan';
    kick();
  };
  holdB.addEventListener('click', () => setHeld(!held));
  if (reduceMotion) setHeld(true);
  $('#proofPrev').addEventListener('click', () => go(cur - 1));
  $('#proofNext').addEventListener('click', () => go(cur + 1));
  proof.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovering = true; } });
  proof.addEventListener('pointerleave', () => { hovering = false; kick(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }, { threshold: .35 }).observe(proof);
  go(0);

  // ---- map: catatan keluar saat diarahkan kursor, bisa diseret atau diklik ----
  const layout = () => {
    const w = folder.clientWidth, sp = Math.min(175, w / 2 - 70);
    const P = [[-.95, -55, -9], [.15, -125, 4], [.95, -70, 8], [-.6, -180, -5], [.6, -200, 6], [-.1, -250, -3], [-.98, -255, 5], [.98, -265, -6]];
    notes.forEach((n, i) => {
      const p = P[i % P.length];
      n.style.setProperty('--x', `${(p[0] * sp).toFixed(0)}px`);
      n.style.setProperty('--y', `${p[1]}px`);
      n.style.setProperty('--r', `${p[2]}deg`);
    });
  };
  layout();
  window.addEventListener('resize', layout);
  let closeT = 0, dragging = null;
  const open = v => { clearTimeout(closeT); folder.classList.toggle('is-open', v); if (!v) notes.forEach(n => { n.style.removeProperty('--dx'); n.style.removeProperty('--dy'); }); };
  folder.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(true); });
  folder.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !dragging) closeT = setTimeout(() => open(false), 700); });
  // layar sentuh: map terbuka sendiri begitu terlihat
  if (isTouch || reduceMotion) new IntersectionObserver(([en]) => { if (en.isIntersecting) open(true); }, { threshold: .5 }).observe(folder);
  folder.addEventListener('focusin', () => open(true));

  notes.forEach((n, i) => {
    let sx = 0, sy = 0, bx = 0, by = 0, moved = 0;
    n.addEventListener('pointerdown', e => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      open(true); dragging = n; moved = 0;
      sx = e.clientX; sy = e.clientY;
      bx = parseFloat(n.style.getPropertyValue('--dx')) || 0; by = parseFloat(n.style.getPropertyValue('--dy')) || 0;
      n.setPointerCapture(e.pointerId); n.classList.add('is-drag');
    });
    n.addEventListener('pointermove', e => {
      if (dragging !== n) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; moved = Math.max(moved, Math.hypot(dx, dy));
      n.style.setProperty('--dx', `${bx + dx}px`); n.style.setProperty('--dy', `${by + dy}px`);
    });
    const up = () => { if (dragging !== n) return; dragging = null; n.classList.remove('is-drag'); };
    n.addEventListener('pointerup', up);
    n.addEventListener('pointercancel', up);
    n.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); return; } setHeld(true); go(i); });
  });
})();

/* ---------- Pratinjau gambar dengan zoom (proyek & sertifikat) ---------- */
(function lightbox() {
  const lb = $('#lb'), view = $('#lbView'), box = $('#lbContent'), pct = $('#lbPct'), ttl = $('#lbTitle');
  if (!lb) return;
  const MIN = 1, MAX = 6;
  let s = 1, tx = 0, ty = 0, lastFocus = null, moved = false;
  const pts = new Map(); let pinch0 = 0, pinchS = 1;
  const apply = () => {
    const mx = Math.max(0, (box.offsetWidth * s - view.clientWidth) / 2), my = Math.max(0, (box.offsetHeight * s - view.clientHeight) / 2);
    tx = clamp(tx, -mx, mx); ty = clamp(ty, -my, my);
    box.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    pct.textContent = Math.round(s * 100) + '%'; view.classList.toggle('is-zoomed', s > 1);
  };
  const zoomAt = (ns, cx, cy) => {
    ns = clamp(ns, MIN, MAX);
    const r = view.getBoundingClientRect(), px = cx - (r.left + r.width / 2), py = cy - (r.top + r.height / 2);
    tx = px - (px - tx) * (ns / s); ty = py - (py - ty) * (ns / s); s = ns; apply();
  };
  const mid = () => { const r = view.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const reset = () => { s = 1; tx = ty = 0; apply(); };

  function open(node, title, opener) {
    box.replaceChildren(node);
    ttl.textContent = title || 'Pratinjau';
    lastFocus = opener || document.activeElement;
    lb.hidden = false; document.body.classList.add('lb-open'); reset(); $('#lbClose').focus();
  }
  function close() { lb.hidden = true; document.body.classList.remove('lb-open'); box.replaceChildren(); if (lastFocus && lastFocus.focus) lastFocus.focus(); }

  lbOpen = open;
  // gambar sertifikat (kalau sudah diisi <img class="ccard__img">): tombol perbesar di pojok kartu
  $$('.ccard__img').forEach(img => {
    const card = img.closest('.ccard'), title = ($('h3', card) || {}).textContent || 'Sertifikat';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ccard__zoom'; b.setAttribute('aria-label', `Perbesar ${title}`);
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg>';
    card.append(b);
    b.addEventListener('click', () => { const i = new Image(); i.src = img.currentSrc || img.src; i.alt = img.alt; open(i, title, b); });
  });
  $('#lbClose').addEventListener('click', close);
  $('#lbIn').addEventListener('click', () => zoomAt(s * 1.5, ...mid()));
  $('#lbOut').addEventListener('click', () => zoomAt(s / 1.5, ...mid()));
  $('#lbReset').addEventListener('click', reset);
  view.addEventListener('wheel', e => { e.preventDefault(); zoomAt(s * Math.exp(-e.deltaY * .0018), e.clientX, e.clientY); }, { passive: false });
  view.addEventListener('dblclick', e => { s > 1 ? reset() : zoomAt(2.5, e.clientX, e.clientY); });
  view.addEventListener('pointerdown', e => {
    view.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); pinchS = s; }
  });
  view.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]; moved = true;
      zoomAt(pinchS * Math.hypot(a.x - b.x, a.y - b.y) / (pinch0 || 1), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (s > 1) { if (Math.abs(dx) + Math.abs(dy) > 1) moved = true; tx += dx; ty += dy; view.classList.add('is-pan'); apply(); }
  });
  const up = e => { pts.delete(e.pointerId); view.classList.remove('is-pan'); if (!pts.size && !moved && e.target === view) close(); };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  lb.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === '+' || e.key === '=') zoomAt(s * 1.5, ...mid());
    else if (e.key === '-') zoomAt(s / 1.5, ...mid());
    else if (e.key === '0') reset();
    else if (e.key === 'Tab') {
      const f = $$('button', lb).filter(x => x.offsetParent !== null), i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  window.addEventListener('resize', () => { if (!lb.hidden) apply(); });
})();

/* ---------- Link live demo (atribut data-demo di index.html) ---------- */
$$('[data-demo]').forEach(a => {
  const url = a.dataset.demo;
  if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
  else a.addEventListener('click', e => { e.preventDefault(); toast('Live demo segera hadir 🚀'); });
});

/* ---------- Tombol CV: kalau cv.pdf belum diunggah, beri tahu alih-alih membuka halaman 404 ---------- */
(function cvButton() {
  const btn = $('#cvBtn');
  if (!btn) return;
  const missing = () => {
    btn.removeAttribute('download');
    btn.addEventListener('click', e => { e.preventDefault(); toast('CV segera tersedia. Hubungi saya untuk versi terbarunya.'); });
  };
  if (location.protocol === 'file:') { missing(); return; }
  fetch(btn.getAttribute('href'), { method: 'HEAD' }).then(r => { if (!r.ok) missing(); }).catch(missing);
})();

/* ---------- Info kontak + salin ---------- */
$('[data-contact="email"]').textContent = CONFIG.email;
$('[data-contact="phone"]').textContent = CONFIG.phoneLabel;
const copyVals = { email: CONFIG.email, phone: '+' + CONFIG.whatsapp, location: CONFIG.location };
$$('.copy').forEach(btn => btn.addEventListener('click', async () => {
  const val = copyVals[btn.dataset.copy];
  await copyText(val);
  btn.classList.add('copied'); btn.textContent = 'Tersalin ✓';
  toast(`Disalin: ${val}`);
  setTimeout(() => { btn.classList.remove('copied'); btn.textContent = 'Salin'; }, 1800);
}));

/* ---------- Tombol pesan WhatsApp & Telegram ---------- */
const waLink = text => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
$$('[data-wa]').forEach(a => { a.href = waLink(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });
/* Telegram tidak bisa mengisi pesan lewat link: teks disalin ke clipboard, lalu chat dibuka */
$$('[data-tg]').forEach(a => {
  a.href = `https://t.me/${CONFIG.telegram}`;
  a.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(a.dataset.tg); toast('Pesan disalin. Tempel di chat Telegram.'); }
    catch { toast('Chat Telegram dibuka. Tulis pesananmu di sana.'); }
  });
});

/* ---------- Contact: email di tombol & kartu nama, salin email, form pesan di modal ---------- */
$$('[data-contact-2="email"]').forEach(e => { e.textContent = CONFIG.email; });
$$('[data-contact-2="phone"]').forEach(e => { e.textContent = CONFIG.phoneLabel; });
if ($('#mailCopyTxt')) $('#mailCopyTxt').textContent = CONFIG.email;
if ($('#bizMail')) $('#bizMail').textContent = CONFIG.email;
$('#mailCopy') && $('#mailCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(CONFIG.email); }
  catch {
    const t = document.createElement('textarea'); t.value = CONFIG.email; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch {} t.remove();
  }
  toast(`Disalin: ${CONFIG.email}`);
});
$('#openForm') && $('#openForm').addEventListener('click', e => modal.show($('#formModal'), e.currentTarget));

/* ---------- Form kontak (validasi → buka WhatsApp) ---------- */
(function contactForm() {
  const form = $('#contactForm');
  if (!form) return;
  const rules = {
    name: v => v.trim().length >= 2 || 'Nama minimal 2 karakter',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Format email belum valid',
    topic: v => !!v || 'Pilih salah satu topik',
    message: v => v.trim().length >= 10 || 'Pesan minimal 10 karakter',
  };
  const validate = field => {
    const res = rules[field.name](field.value), wrap = field.closest('.field');
    wrap.classList.toggle('invalid', res !== true);
    wrap.querySelector('.err').textContent = res === true ? '' : res;
    field.setAttribute('aria-invalid', res !== true);
    return res === true;
  };
  const fields = $$('input, select, textarea', form);
  fields.forEach(f => {
    f.addEventListener('blur', () => validate(f));
    f.addEventListener('input', () => { if (f.closest('.field').classList.contains('invalid')) validate(f); });
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!fields.map(validate).every(Boolean)) { fields.find(f => f.getAttribute('aria-invalid') === 'true').focus(); return; }
    const d = Object.fromEntries(new FormData(form));
    const text = `Halo Ael 👋\n\nNama: ${d.name}\nEmail: ${d.email}\nTopik: ${d.topic}\n\n${d.message}`;
    window.open(waLink(text), '_blank', 'noopener');
    toast('Membuka WhatsApp… terima kasih! 💚');
    form.reset();
    if (modal.open) modal.hide(modal.open);
  });
})();

/* ---------- Buku tamu / komentar (api/comments.js di Vercel, comments.php di hosting PHP) ---------- */
(function comments() {
  const sec = $('#comments');
  let api = '';   // alamat yang menjawab, dicari saat pertama memuat
  if (!sec) return;
  if (!CONFIG.commentsApi.length) { sec.hidden = true; return; }
  const form = $('#cmForm'), list = $('#cmList'), more = $('#cmMore'), total = $('#cmTotal');
  const status = $('#cmStatus'), send = $('#cmSend'), count = $('#cmCount');
  const nameEl = $('#cm-name'), msgEl = $('#cm-msg');
  const PAGE = 10; let offset = 0, busy = false;
  const rtf = new Intl.RelativeTimeFormat('id', { numeric: 'auto' });
  try { nameEl.value = localStorage.getItem('cm-name') || ''; } catch (_) {}

  const ago = ts => {
    const s = Math.round(ts - Date.now() / 1000), a = Math.abs(s);
    if (a < 60) return 'baru saja';
    const [v, u] = a < 3600 ? [s / 60, 'minute'] : a < 86400 ? [s / 3600, 'hour'] : a < 2592000 ? [s / 86400, 'day'] : [s / 2592000, 'month'];
    return rtf.format(Math.round(v), u);
  };
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt !== undefined) n.textContent = txt; return n; };
  const item = c => {
    const t = el('time', '', ago(c.ts)); t.dateTime = new Date(c.ts * 1000).toISOString();
    const ava = el('div', 'cm__ava', (c.name.trim()[0] || '?').toUpperCase()); ava.setAttribute('aria-hidden', 'true');
    const meta = el('div', 'cm__meta'); meta.append(el('b', '', c.name), t);
    const body = el('div', 'cm__body'); body.append(meta, el('p', '', c.msg));
    const art = el('article', 'cm__item'); art.append(ava, body); return art;
  };
  const showEmpty = (txt, retry) => {
    const box = el('div', 'cm__empty'); box.append(el('p', '', txt));
    if (retry) { const b = el('button', 'btn btn--ghost btn--sm', 'Coba lagi'); b.type = 'button'; b.addEventListener('click', () => load(true)); box.append(b); }
    list.replaceChildren(box);
  };

  async function load(reset) {
    if (busy) return; busy = true; more.hidden = true;
    if (reset) offset = 0;
    try {
      let d = null, gone = true;   // gone: tidak ada satu pun yang tersedia di hosting ini
      for (const url of api ? [api] : CONFIG.commentsApi) {
        const r = await fetch(`${url}?limit=${PAGE}&offset=${offset}`, { headers: { Accept: 'application/json' } });
        const j = /json/.test(r.headers.get('content-type') || '') ? await r.json().catch(() => null) : null;
        if (r.ok && j && Array.isArray(j.items)) { api = url; d = j; break; }
        if (j && j.setup) console.warn('Buku tamu:', j.error);
        else if (!r.ok && r.status !== 403 && r.status !== 404) gone = false;   // ada, tapi sedang bermasalah
      }
      if (!d && gone) { sec.hidden = true; return; }
      if (!d) throw new Error('tidak ada jawaban');
      if (reset) list.replaceChildren();
      d.items.forEach(c => list.append(item(c)));
      offset += d.items.length;
      total.textContent = d.total ? ` (${d.total})` : '';
      more.hidden = offset >= d.total;
      if (!d.total) showEmpty('Belum ada komentar. Jadilah yang pertama menulis.');
    } catch (err) {
      console.warn('Komentar: gagal memuat', err);
      if (reset || !list.children.length) showEmpty('Komentar belum bisa dimuat sekarang. Coba lagi sebentar lagi.', true);
    } finally { busy = false; }
  }

  const setErr = (input, msg) => { const f = input.closest('.field'); f.classList.toggle('invalid', !!msg); $('.err', f).textContent = msg || ''; return !!msg; };
  [nameEl, msgEl].forEach(i => i.addEventListener('input', () => setErr(i, '')));
  msgEl.addEventListener('input', () => { count.textContent = `${msgEl.value.length}/500`; });
  more.addEventListener('click', () => load(false));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const name = nameEl.value.trim(), message = msgEl.value.trim();
    const bad1 = setErr(nameEl, name.length < 2 ? 'Tulis nama minimal 2 huruf.' : '');
    const bad2 = setErr(msgEl, message.length < 3 ? 'Komentar terlalu pendek.' : '');
    if (bad1 || bad2) return;
    send.disabled = true; status.textContent = 'Mengirim komentar...';
    try {
      const r = await fetch(api || CONFIG.commentsApi[0], { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, message, website: form.elements.website.value }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Komentar gagal dikirim.');
      msgEl.value = ''; count.textContent = '0/500';
      try { localStorage.setItem('cm-name', name); } catch (_) {}
      status.textContent = 'Terima kasih, komentarmu sudah tampil.';
      await load(true);
    } catch (err) {
      status.textContent = err instanceof TypeError ? 'Tidak bisa terhubung ke server komentar. Coba lagi nanti.' : err.message;
    } finally { send.disabled = false; }
  });

  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); load(true); } }, { rootMargin: '300px' }).observe(sec);
})();

$('#year').textContent = new Date().getFullYear();

/* ---------- 05 · Playlist: pemutar piringan bentuk koper + Spotify ----------
   Pemutar Spotify dimuat saat bagian ini mendekat. Status play/pause dibaca dari iFrame API,
   jadi piringan, jarum, speaker, dan lampu hanya hidup saat lagu benar-benar diputar. */
(function listen() {
  const sec = $('#playlist');
  if (!sec) return;
  const btn = $('#musicBtn'), gbtn = $('#gramoBtn'), state = $('#musicState');
  const URI = 'spotify:playlist:3RTYzxeTg9Nn7V6vf6TW0M';
  let loaded = false, ctrl = null, ready = false, want = false, playing = false, nudge = 0;
  function setPlaying(on) {
    playing = on;
    clearTimeout(nudge);
    sec.classList.toggle('is-playing', on);
    state.textContent = on ? 'Sedang diputar' : (ready ? 'Dijeda' : 'Belum diputar');
    const label = on ? 'Jeda playlist' : 'Putar playlist';
    btn.setAttribute('aria-label', label); gbtn.setAttribute('aria-label', label + ' di pemutar piringan');
    gbtn.setAttribute('aria-pressed', String(on));
  }
  function load() {
    if (loaded) return;
    loaded = true;
    window.onSpotifyIframeApiReady = api => {
      api.createController($('#spotifyEmbed'), { uri: URI, width: '100%', height: innerWidth < 640 ? 152 : 352 }, c => {
        ctrl = c;
        c.addListener('ready', () => {
          ready = true; sec.classList.add('is-ready');
          if (want) { want = false; c.play(); }
          if (!playing) state.textContent = 'Siap diputar';
        });
        c.addListener('playback_update', e => { if (e && e.data) setPlaying(!e.data.isPaused); });
      });
    };
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    s.onerror = () => { $('.music__loading', sec).textContent = 'Spotify gagal dimuat. Pakai tautan di bawah.'; state.textContent = 'Spotify gagal dimuat'; };
    document.head.appendChild(s);
  }
  function toggle() {
    if (!ready) { want = true; load(); state.textContent = 'Memuat pemutar…'; return; }
    ctrl.togglePlay();
    // browser kadang menolak memutar dari luar pemutar: beri petunjuk kalau setelah sebentar belum bunyi
    if (!playing) { clearTimeout(nudge); nudge = setTimeout(() => { if (!playing) state.textContent = 'Belum bunyi? Tekan ▶ di pemutar Spotify'; }, 1800); }
  }
  btn.addEventListener('click', toggle);
  gbtn.addEventListener('click', toggle);
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '600px 0px' }).observe(sec);
})();

/* ---------- Hujan cahaya tipis di bagian Playlist (lebih deras saat musik diputar) ---------- */
(function rain() {
  const sec = $('#playlist');
  if (!sec || reduceMotion) return;
  const cv = document.createElement('canvas');
  cv.className = 'rain'; cv.setAttribute('aria-hidden', 'true');
  sec.prepend(cv);
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, drops = [], visible = false, raf = 0, last = 0;
  const tint = () => document.documentElement.dataset.theme === 'light' ? '179, 17, 44' : '220, 180, 255';
  const mk = init => ({ x: Math.random() * (W + 80), y: init ? Math.random() * H : -Math.random() * 200, len: 20 + Math.random() * 80, v: 260 + Math.random() * 420, a: .05 + Math.random() * .17 });
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); W = sec.clientWidth; H = sec.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    drops = Array.from({ length: Math.min(150, Math.round(W * H / 9000)) }, () => mk(true));
  }
  function draw(t) {
    const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
    const on = sec.classList.contains('is-playing'), sp = on ? 1.7 : 1, c = tint();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineWidth = 1;
    for (const d of drops) {
      d.y += d.v * sp * dt; d.x -= d.v * sp * dt * .12;
      if (d.y - d.len > H) Object.assign(d, mk(false));
      g.strokeStyle = `rgba(${c}, ${(d.a * (on ? 1.5 : 1)).toFixed(3)})`;
      g.beginPath(); g.moveTo(d.x, d.y - d.len); g.lineTo(d.x - d.len * .12, d.y); g.stroke();
    }
  }
  const loop = t => { draw(t); raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); } }).observe(sec);
  let rt;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(size, 150); }).observe(sec);
  size();
})();

/* ---------- Kartu nama 3D di Contact: miring mengikuti kursor ---------- */
(function bizCard() {
  const card = $('#bizCard'), sec = $('#contact');
  if (!card || isTouch || reduceMotion) return;
  sec.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    const dx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1), dy = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1);
    card.style.setProperty('--ry', (dx * 24).toFixed(2) + 'deg');
    card.style.setProperty('--rx', (-dy * 16).toFixed(2) + 'deg');
    card.style.setProperty('--sh', (50 + dx * 40).toFixed(1) + '%');
  });
  sec.addEventListener('pointerleave', () => ['--rx', '--ry', '--sh'].forEach(p => card.style.removeProperty(p)));
})();

/* ---------- Langit bintang di Contact: bintang berkelip pelan + garis cahaya yang jatuh ---------- */
(function starfield() {
  const sec = $('#contact');
  if (!sec) return;
  const cv = document.createElement('canvas');
  cv.className = 'starfield'; cv.setAttribute('aria-hidden', 'true');
  sec.prepend(cv);
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, stars = [], falls = [], visible = false, raf = 0;
  const tint = () => document.documentElement.dataset.theme === 'light' ? [200, 28, 58] : [236, 224, 255];
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = sec.clientWidth; H = sec.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const n = Math.min(420, Math.round(W * H / 4200));
    stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: .3 + Math.random() * 1.15, p: Math.random() * 6.28, s: .6 + Math.random() * 1.8, v: .03 + Math.random() * .1 }));
    if (!visible || reduceMotion) draw(performance.now());
  }
  function draw(t) {
    const c = tint();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const s of stars) {
      if (!reduceMotion) { s.y -= s.v; if (s.y < -2) { s.y = H + 2; s.x = Math.random() * W; } }
      const a = .18 + .7 * (.5 + .5 * Math.sin(t * .001 * s.s + s.p));
      g.fillStyle = `rgba(${c}, ${a.toFixed(3)})`;
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill();
    }
    if (reduceMotion) return;
    if (Math.random() < .035 && falls.length < 7) falls.push({ x: Math.random() * W, y: -160, len: 70 + Math.random() * 150, v: 3 + Math.random() * 6, w: .6 + Math.random() * .9 });
    falls = falls.filter(f => f.y - f.len < H);
    for (const f of falls) {
      f.y += f.v;
      const gr = g.createLinearGradient(0, f.y - f.len, 0, f.y);
      gr.addColorStop(0, `rgba(${c}, 0)`); gr.addColorStop(1, `rgba(${c}, .55)`);
      g.fillStyle = gr; g.fillRect(f.x, f.y - f.len, f.w, f.len);
    }
  }
  const loop = t => { draw(t); raf = visible ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !raf && !reduceMotion) raf = requestAnimationFrame(loop);
  }).observe(sec);
  let rt;
  new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(size, 150); }).observe(sec);
  new MutationObserver(() => { if (!visible || reduceMotion) draw(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  size();
})();
