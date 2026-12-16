/* =====================================================================
 * inti.js — Mesin aplikasi SIABSEN (pola gas-scale-turbo2)
 * API (POST text/plain, tanpa preflight) · Data (SWR + dedupe + batch + prefetch)
 * Sesi (login 1 panggilan, F5 tanpa menunggu) · Router instan · komponen UI
 * ===================================================================== */
'use strict';
var CFG = window.CONFIG || {};
var VERSI_APP = '1.1.0';

/* ---------- utilitas ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ikon(n, k) { return '<svg class="ik ' + (k || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function hashData(d) { var s = JSON.stringify(d) || '', h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase(); }
function kelasCss(st) { return 'st-' + String(st || '').replace(/\s+/g, '-'); }
function badgeSt(st) { return '<span class="badge ' + kelasCss(st) + '">' + esc(st) + '</span>'; }
var WARNA_ST = { 'Hadir': '#16A34A', 'Terlambat': '#F59E0B', 'Sakit': '#0EA5E9', 'Izin': '#7C4DFF', 'Tugas Sekolah': '#0D9488', 'Alpa': '#DC2626', 'Belum Absen': '#A3AEC6' };
var IKON_ST = { 'Hadir': 'check_circle', 'Terlambat': 'schedule', 'Sakit': 'medical_services', 'Izin': 'assignment_ind', 'Tugas Sekolah': 'emoji_events', 'Alpa': 'cancel', 'Belum Absen': 'hourglass_top' };

/* waktu WIB (tidak bergantung zona waktu perangkat) */
var NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
var _fmtWIB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
function wib(d) {
  var o = {}; _fmtWIB.formatToParts(d || new Date()).forEach(function (p) { o[p.type] = p.value; });
  if (o.hour === '24') o.hour = '00';
  return { tgl: o.year + '-' + o.month + '-' + o.day, jam: o.hour + ':' + o.minute + ':' + o.second, hm: o.hour + ':' + o.minute };
}
function hariIni() { return wib().tgl; }
function bulanIni() { return hariIni().slice(0, 7); }
function tglPanjang(t, hari) { if (!t) return '-'; var d = new Date(t + 'T12:00:00+07:00'); return (hari ? NAMA_HARI[d.getUTCDay()] + ', ' : '') + d.getUTCDate() + ' ' + NAMA_BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
function tglPendek(t) { var d = new Date(t + 'T12:00:00+07:00'); return d.getUTCDate() + ' ' + NAMA_BULAN[d.getUTCMonth()].slice(0, 3); }
function namaBulan(b) { return NAMA_BULAN[+b.slice(5, 7) - 1] + ' ' + b.slice(0, 4); }
function tahunAjaran() { var t = hariIni(), y = +t.slice(0, 4), m = +t.slice(5, 7); return m >= 7 ? y + '/' + (y + 1) : (y - 1) + '/' + y; }

/* gambar Drive: lh3 lalu cadangan thumbnail */
function urlDrive(id, w) { return id ? 'https://lh3.googleusercontent.com/d/' + encodeURIComponent(id) + '=w' + (w || 200) : ''; }
function imgDrive(id, w, alt, cadangan) {
  if (!id) return cadangan || '';
  return '<img loading="lazy" alt="' + esc(alt || '') + '" src="' + urlDrive(id, w) + '" onerror="this.onerror=function(){this.replaceWith(document.createTextNode(\'' + esc(inisial(alt)) + '\'))};this.src=\'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 200) + '\'">';
}
function fotoSiswa(id, nama, k) { return '<span class="foto-k ' + (k || '') + '">' + (id ? imgDrive(id, 120, nama) : esc(inisial(nama))) + '</span>'; }

function muatSkrip(src) {
  muatSkrip._c = muatSkrip._c || {};
  if (!muatSkrip._c[src]) muatSkrip._c[src] = new Promise(function (ok, gagal) {
    var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete muatSkrip._c[src]; gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s);
  });
  return muatSkrip._c[src];
}
function unduhBerkas(isi, nama, tipe) {
  var b = isi instanceof Blob ? isi : new Blob([isi], { type: tipe || 'application/octet-stream' }), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = nama; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function salin(teks) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(teks).then(function () { UI.toast('Tersalin', 'ok'); });
  var t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); UI.toast('Tersalin', 'ok'); } catch (e) { } t.remove();
  return Promise.resolve();
}
function normWA(v) { var s = String(v || '').replace(/\D/g, ''); if (!s) return ''; if (s[0] === '0') s = '62' + s.slice(1); else if (s[0] === '8') s = '62' + s; return s; }
function waValid(v) { return /^628\d{7,12}$/.test(String(v || '')); }
function waTampil(v) { v = String(v || ''); return v ? '+' + v.replace(/^(\d{2})(\d{3})(\d{4})(\d+)$/, '$1 $2-$3-$4') : '-'; }
function isiTemplate(tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined && v[k] !== null ? v[k] : ''; }); }
function linkWA(nomor, pesan) { return 'https://wa.me/' + nomor + '?text=' + encodeURIComponent(pesan); }

/* kompres gambar di browser (maks. ±100 KB) */
function kompresGambar(sumber, o) {
  o = o || {};
  return new Promise(function (ok, gagal) {
    var gambar = function (img) {
      var mw = o.maxW || 600, mh = o.maxH || 600, w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height;
      var sx = 0, sy = 0, sw = w, sh = h;
      if (o.rasio) { var r = o.rasio; if (w / h > r) { sw = h * r; sx = (w - sw) / 2; } else { sh = w / r; sy = (h - sh) / 2; } }
      var sk = Math.min(1, mw / sw, mh / sh), c = document.createElement('canvas');
      c.width = Math.round(sw * sk); c.height = Math.round(sh * sk);
      var x = c.getContext('2d');
      if (o.tipe === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      var maks = (o.maksKB || 100) * 1024 * 1.37, tipe = o.tipe || 'image/jpeg', q = o.kualitas || .85, url = c.toDataURL(tipe, q);
      if (tipe === 'image/png' && url.length > maks) { tipe = 'image/webp'; url = c.toDataURL(tipe, .92); if (url.indexOf('data:image/webp') !== 0) { tipe = 'image/jpeg'; } }
      while (url.length > maks && q > .4 && tipe !== 'image/png') { q -= .1; url = c.toDataURL(tipe, q); }
      var n = 0; while (url.length > maks && n++ < 4) { c = perkecil(c, .8); url = c.toDataURL(tipe === 'image/png' ? 'image/jpeg' : tipe, q); }
      ok(url);
    };
    if (sumber instanceof HTMLVideoElement || sumber instanceof HTMLCanvasElement) return gambar(sumber);
    var rd = new FileReader();
    rd.onload = function () { var img = new Image(); img.onload = function () { gambar(img); }; img.onerror = function () { gagal(new Error('Berkas bukan gambar yang valid.')); }; img.src = rd.result; };
    rd.onerror = function () { gagal(new Error('Gagal membaca berkas.')); };
    rd.readAsDataURL(sumber);
  });
}
function perkecil(c, f) { var d = document.createElement('canvas'); d.width = Math.round(c.width * f); d.height = Math.round(c.height * f); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); return d; }

/* ---------- bilah progres ---------- */
var Muat = {
  n: 0, el: null,
  mulai: function () { this.el = this.el || $('#muat'); if (!this.el) return; this.n++; this.el.classList.add('on'); this.el.style.width = Math.min(85, 20 + this.n * 25) + '%'; },
  selesai: function () { var s = this; if (!s.el) return; s.n = Math.max(0, s.n - 1); if (!s.n) { s.el.style.width = '100%'; setTimeout(function () { if (!s.n) { s.el.classList.remove('on'); s.el.style.width = '0'; } }, 250); } }
};

/* ---------- klien API ---------- */
var BACA = {};
function aksiBaca(d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); }
aksiBaca('auth.config auth.boot dash.data siswa.list scan.data absen.hari rekap.data profil.gambar berkas.dataUrl pengaturan.ambil pengguna.list log.list backup.info notif.info crm.list crm.interaksi');
function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
ApiError.prototype = Object.create(Error.prototype);

var API = {
  token: '', putus: false, lastMs: 0, versiServer: '',
  panggil: function (action, payload, o) {
    o = o || {};
    var self = this, req = { action: action, token: this.token, payload: payload || {} };
    if (o.sesudah) req.payload._sesudah = o.sesudah;
    if (!CFG.GAS_API_URL || /XXXX|GANTI/.test(CFG.GAS_API_URL)) return Promise.reject(new ApiError('KONFIG', 'Konfigurasi belum lengkap: isi GAS_API_URL di js/config.js.'));
    if (!o.diam) Muat.mulai();
    return this._kirim(req, o, 0).then(function (res) {
      if (!o.diam) Muat.selesai();
      if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
      if (res.ms != null) self.lastMs = res.ms;
      if (res.v) self.versiServer = res.v;
      if (res.nq > 0) kurasNotif();
      Status.online(true);
      if (!res.ok) {
        var er = res.error || {};
        if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
        throw new ApiError(er.code, er.message, er.fields);
      }
      if (o.basiSaja) Data.tandaiBasi();
      else if (!BACA[action] && action !== 'batch' && !o.tanpaEpoch) Data.setelahTulis(o.sesudah, res.sesudah);
      return o.lengkap ? res : res.data;
    }, function (err) {
      if (!o.diam) Muat.selesai();
      throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
    });
  },
  _kirim: function (req, o, coba) {
    var self = this, ctrl = window.AbortController ? new AbortController() : null;
    var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
    var bolehUlang = BACA[req.action] || req.action === 'batch' || o.idempoten;
    return fetch(CFG.GAS_API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new ApiError('KONFIG', 'Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'); } })
      .then(function (res) {
        self.putus = false;
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 3) return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (err instanceof ApiError) throw err;
        if (bolehUlang && coba < 2) return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        self.putus = true; Status.online(false);
        throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa internet.');
      });
  },
  hangatkan: function (lingkup) {
    try {
      if (!CFG.GAS_API_URL || /XXXX/.test(CFG.GAS_API_URL)) return;
      var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return;
      sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { });
    } catch (e) { }
  }
};
var kurasNotif = debounce(function () { API.panggil('notif.kuras', {}, { diam: true, tanpaEpoch: true }).catch(function () { }); }, 800);

/* ---------- lapisan data: SWR + dedupe + epoch + batch + prefetch ---------- */
var Data = {
  c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
  kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
  ambil: function (a, p, o) {
    o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
    this.dipakai[k] = 1;
    if (e && !o.paksa && !e.tulis) {
      if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true);
      return Promise.resolve(e.d);
    }
    if (o.paksa) { p = Object.assign({}, p || {}, { _fresh: true }); }
    return this._jaringan(a, p, k, false);
  },
  _jaringan: function (a, p, k, latar) {
    var self = this, ep = this.epoch;
    if (this.inflight[k]) return this.inflight[k];
    var pr = this._antre(a, p, latar).then(function (d) {
      delete self.inflight[k];
      if (ep !== self.epoch && latar) return d;
      var lama = self.c[k], h = hashData(d);
      self.c[k] = { d: d, t: Date.now(), h: h };
      self.simpanSesi();
      if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
      return d;
    }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
    this.inflight[k] = pr; return pr;
  },
  _antre: function (a, p, diam) {
    var self = this;
    return new Promise(function (ok, gagal) {
      if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
      self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
    });
  },
  _kirimAntre: function () {
    var q = this.antre; this.antre = null;
    while (q && q.length) {
      var paket = q.splice(0, 10);
      if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
      (function (paket) {
        API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
          .then(function (hasil) {
            paket.forEach(function (j, i) {
              var r = hasil[i] || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) j.ok(r.data);
              else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message)); }
            });
          }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
      })(paket);
    }
  },
  setelahTulis: function (minta, hasil) {
    this.epoch++; var c = this.c, self = this;
    Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
    (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
    this.simpanSesi();
  },
  tandaiBasi: function () { var c = this.c; Object.keys(c).forEach(function (k) { c[k].basi = true; }); },   // tampil seketika + segarkan di latar (dipakai antrean scan)
  isi: function (a, p, d) { this.c[this.kunci(a, p)] = { d: d, t: Date.now(), h: hashData(d) }; this.simpanSesi(); },
  hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid()); } catch (e) { } },
  prefetch: function (daftar, segera) {
    var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
    if (segera) f(); else if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
  },
  simpanSesi: debounce(function () {
    try {
      var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { if (k.indexOf('profil.gambar') !== 0) o[k] = Data.c[k]; });
      sessionStorage.setItem('swr_' + Sesi.uid(), JSON.stringify(o));
    } catch (e) { }
  }, 1200),
  pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid()) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
};
function Q(a, p, o) { return Data.ambil(a, p, o); }
function T(a, p, o) { return API.panggil(a, p, o); }

/* ---------- status koneksi ---------- */
var Status = {
  antreScan: 0,
  online: function (ya) { this._on = ya; this.gambar(); },
  gambar: function () {
    var el = $('#pilOnline'); if (!el) return;
    var off = this._on === false || !navigator.onLine;
    el.className = 'pil-online' + (off ? ' off' : this.antreScan ? ' sinkron' : '');
    el.innerHTML = '<span class="tx">' + (off ? 'Offline' : this.antreScan ? this.antreScan + ' menunggu' : 'Online') + '</span>';
    el.title = off ? 'Tidak terhubung ke server' : this.antreScan ? this.antreScan + ' scan menunggu sinkron' : 'Terhubung';
  }
};
window.addEventListener('online', function () { Status.online(true); if (window.AntreScan) AntreScan.kirim(); });
window.addEventListener('offline', function () { Status.online(false); });

/* ---------- sesi ---------- */
var Sesi = {
  me: null, boot: null,
  uid: function () { return this.me ? this.me.email : 'anon'; },
  simpanToken: function (t) { try { localStorage.setItem('siabsen_token', t); } catch (e) { } },
  simpan: function (token, me) { API.token = token; this.me = me; this.simpanToken(token); try { localStorage.setItem('siabsen_me', JSON.stringify(me)); } catch (e) { } },
  muatLokal: function () {
    try { API.token = localStorage.getItem('siabsen_token') || ''; this.me = JSON.parse(localStorage.getItem('siabsen_me') || 'null'); } catch (e) { }
    return !!(API.token && this.me);
  },
  bootTersimpan: function () { try { return JSON.parse(localStorage.getItem('siabsen_boot_' + this.uid()) || 'null'); } catch (e) { return null; } },
  terapkanBoot: function (b) {
    this.boot = b; this.me = b.me;
    try { localStorage.setItem('siabsen_boot_' + this.uid(), JSON.stringify(b)); localStorage.setItem('siabsen_me', JSON.stringify(b.me)); } catch (e) { }
    if (b.profil) try { localStorage.setItem('siabsen_profil', JSON.stringify({ NamaSekolah: b.profil.NamaSekolah, IDLogoSekolah: b.profil.IDLogoSekolah, IDLogoDinas: b.profil.IDLogoDinas, Alamat: b.profil.Alamat })); } catch (e) { }
  },
  akses: function (id) { var m = this.boot && this.boot.menu.filter(function (x) { return x.id === id; })[0]; return m ? m.akses : ''; },
  peran: function () { return this.me ? this.me.role : ''; },
  setel: function (k) { return (this.boot && this.boot.pengaturan && this.boot.pengaturan[k]) || ''; },
  masuk: function (payload) {
    Data.hapusSemua();
    var tujuan = Router.halamanAwal(), hal = Router.hal[tujuan], muat = hal && hal.muat ? hal.muat({}) : [];
    return T('auth.login', payload, { lengkap: true, sesudah: [['auth.boot', {}]].concat(muat) }).then(function (res) {
      Sesi.simpan(res.data.token, res.data.me);
      var boot = res.sesudah && res.sesudah[0];
      var lanjut = function (b) { Sesi.terapkanBoot(b); Data.isi('auth.boot', {}, b); return b; };
      if (!boot || !boot.ok) return Q('auth.boot', {}, { paksa: true }).then(lanjut);
      return lanjut(boot.data);
    });
  },
  muatBoot: function () { return Q('auth.boot', {}, { paksa: true }).then(function (b) { Sesi.terapkanBoot(b); return b; }); },
  keluar: function () {
    var uid = this.uid();
    try { localStorage.removeItem('siabsen_token'); localStorage.removeItem('siabsen_me'); localStorage.removeItem('siabsen_boot_' + uid); } catch (e) { }
    Data.hapusSemua(); API.token = ''; this.me = null; this.boot = null; HST = {};
    if (window.Kamera) Kamera.matikan();
    location.hash = ''; Shell.layarMasuk();
  },
  berakhir: function (pesan) { if (!this.me) return; this.keluar(); UI.toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'warn'); }
};

/* ---------- UI ---------- */
var UI = {
  toast: function (pesan, jenis, ms) {
    var w = $('#toast'), t = document.createElement('div');
    t.className = 'toast ' + (jenis || ''); t.setAttribute('role', 'status');
    t.innerHTML = ikon(jenis === 'err' ? 'error' : jenis === 'warn' ? 'warning' : jenis === 'ok' ? 'check_circle' : 'info') + '<span>' + esc(pesan) + '</span>';
    w.appendChild(t); setTimeout(function () { t.remove(); }, ms || (jenis === 'err' ? 5000 : 2600));
  },
  galat: function (er, form) {
    $$('.fld.salah', form || document).forEach(function (f) { f.classList.remove('salah'); var e = $('.err', f); if (e) e.remove(); });
    if (er && er.fields && form) {
      Object.keys(er.fields).forEach(function (k) {
        var i = form.querySelector('[name="' + k + '"]'); if (!i) return;
        var f = i.closest('.fld'); if (!f) return; f.classList.add('salah');
        var s = document.createElement('span'); s.className = 'err'; s.textContent = er.fields[k]; f.appendChild(s);
      });
    }
    UI.toast((er && er.message) || 'Terjadi kesalahan.', 'err');
  },
  modal: function (o) {
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true"><div class="modal-h"><h3></h3><button class="ibtn" data-tutup aria-label="Tutup">' + ikon('close') + '</button></div><div class="modal-b"></div>' + (o.kaki !== false ? '<div class="modal-f"></div>' : '') + '</div>';
    $('h3', bg).textContent = o.judul || '';
    $('.modal-b', bg).innerHTML = o.isi || '';
    if (o.kaki) $('.modal-f', bg).innerHTML = o.kaki;
    document.body.appendChild(bg);
    var tutup = function (v) { if (!bg.isConnected) return; bg.remove(); document.removeEventListener('keydown', esc_); if (o.saatTutup) o.saatTutup(v); };
    var esc_ = function (e) { if (e.key === 'Escape') tutup(); };
    document.addEventListener('keydown', esc_);
    bg.addEventListener('click', function (e) { if (e.target === bg && !o.tetap) tutup(); if (e.target.closest('[data-tutup]')) tutup(); });
    var f = $('input:not([type=hidden]):not([readonly]), select, textarea', $('.modal-b', bg)); if (f && !o.tanpaFokus && window.innerWidth > 700) setTimeout(function () { f.focus(); }, 50);
    return { el: bg, isi: $('.modal-b', bg), kaki: $('.modal-f', bg), tutup: tutup };
  },
  konfirmasi: function (judul, teks, o) {
    o = o || {};
    return new Promise(function (ok) {
      var m = UI.modal({ judul: judul, isi: '<p style="margin:0">' + teks + '</p>' + (o.ketik ? '<div class="fld"><label>Ketik <b>' + esc(o.ketik) + '</b> untuk melanjutkan</label><input name="ketik" autocomplete="off"></div>' : ''),
        kaki: '<button class="btn" data-tutup>Batal</button><button class="btn ' + (o.bahaya ? 'merah' : 'utama') + '" data-ya ' + (o.ketik ? 'disabled' : '') + '>' + esc(o.ya || 'Ya, lanjutkan') + '</button>',
        saatTutup: function (v) { ok(v === true); } });
      var ya = $('[data-ya]', m.el);
      if (o.ketik) $('[name=ketik]', m.el).addEventListener('input', function () { ya.disabled = this.value !== o.ketik; });
      ya.addEventListener('click', function () { m.tutup(true); });
    });
  },
  tombolMuat: function (btn, janji) {
    if (!btn) return janji;
    btn.classList.add('memuat'); btn.disabled = true;
    return janji.then(function (v) { btn.classList.remove('memuat'); btn.disabled = false; return v; }, function (e) { btn.classList.remove('memuat'); btn.disabled = false; throw e; });
  },
  kosong: function (teks, ik) { return '<div class="kosong">' + ikon(ik || 'info') + '<div>' + esc(teks) + '</div></div>'; },
  sk: function (h, w) { return '<div class="sk" style="height:' + (h || 16) + 'px;width:' + (w || '100%') + '"></div>'; },
  dataForm: function (form) { var o = {}; $$('[name]', form).forEach(function (i) { if (i.type === 'checkbox') o[i.name] = i.checked; else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else o[i.name] = i.value; }); return o; }
};

/* ---------- grafik SVG ringan (tanpa pustaka) ---------- */
var Grafik = {
  garis: function (el, data, o) {
    o = o || {};
    if (!data.length) { el.innerHTML = UI.kosong('Belum ada data kehadiran.', 'trending_up'); return; }
    var W = el.clientWidth || 500, H = el.clientHeight || 220, pl = 34, pr = 12, pt = 14, pb = 28;
    var w = W - pl - pr, h = H - pt - pb, min = o.min == null ? Math.max(0, Math.floor((Math.min.apply(null, data.map(function (d) { return d.y; })) - 10) / 10) * 10) : o.min, max = 100;
    var x = function (i) { return pl + (data.length === 1 ? w / 2 : i * w / (data.length - 1)); }, y = function (v) { return pt + h - (v - min) / (max - min || 1) * h; };
    var pts = data.map(function (d, i) { return [x(i), y(d.y)]; });
    var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var grid = '', ticks = [min, (min + max) / 2, max];
    ticks.forEach(function (t) { grid += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="var(--line)" stroke-dasharray="3 4"/><text x="' + (pl - 6) + '" y="' + (y(t) + 4) + '" text-anchor="end" font-size="10.5" fill="var(--ink-3)">' + Math.round(t) + '%</text>'; });
    var lbl = '', langkah = Math.max(1, Math.ceil(data.length / 5));
    data.forEach(function (d, i) { if ((i % langkah === 0 && data.length - 1 - i >= langkah * .6) || i === data.length - 1) lbl += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10.5" fill="var(--ink-2)">' + esc(d.x) + '</text>'; });
    var id = 'g' + Math.random().toString(36).slice(2, 7);
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Grafik tren') + '"><defs><linearGradient id="' + id + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--primary)" stop-opacity=".22"/><stop offset="1" stop-color="var(--primary)" stop-opacity="0"/></linearGradient></defs>' + grid +
      '<path d="' + path + ' L' + pts[pts.length - 1][0] + ' ' + (pt + h) + ' L' + pts[0][0] + ' ' + (pt + h) + ' Z" fill="url(#' + id + ')"/><path d="' + path + '" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle r="5" fill="var(--primary)" stroke="var(--surface)" stroke-width="2" cx="' + pts[pts.length - 1][0] + '" cy="' + pts[pts.length - 1][1] + '"/>' + lbl +
      '<line class="xh" y1="' + pt + '" y2="' + (pt + h) + '" stroke="var(--ink-3)" stroke-width="1" opacity="0"/><circle class="xd" r="5" fill="var(--primary)" stroke="var(--surface)" stroke-width="2" opacity="0"/><rect x="' + pl + '" y="0" width="' + w + '" height="' + H + '" fill="transparent" class="hit"/></svg><div class="tip" hidden></div>';
    var svg = $('svg', el), tip = $('.tip', el), xh = $('.xh', el), xd = $('.xd', el);
    var gerak = function (e) {
      var r = svg.getBoundingClientRect(), px = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * W / r.width;
      var i = Math.max(0, Math.min(data.length - 1, Math.round((px - pl) / (w / Math.max(1, data.length - 1))))), p = pts[i];
      xh.setAttribute('x1', p[0]); xh.setAttribute('x2', p[0]); xh.setAttribute('opacity', '.5'); xd.setAttribute('cx', p[0]); xd.setAttribute('cy', p[1]); xd.setAttribute('opacity', '1');
      tip.hidden = false; tip.textContent = (data[i].label || data[i].x) + ' · ' + data[i].y + '%'; tip.style.left = (p[0] / W * 100) + '%'; tip.style.top = (p[1] / H * 100) + '%';
    };
    var lepas = function () { tip.hidden = true; xh.setAttribute('opacity', '0'); xd.setAttribute('opacity', '0'); };
    var hit = $('.hit', el); hit.addEventListener('mousemove', gerak); hit.addEventListener('touchstart', gerak, { passive: true }); hit.addEventListener('touchmove', gerak, { passive: true }); hit.addEventListener('mouseleave', lepas); hit.addEventListener('touchend', lepas);
  },
  donat: function (bagian, tengah, sub) {
    var total = bagian.reduce(function (a, b) { return a + b.n; }, 0), R = 70, C = 2 * Math.PI * R, off = 0, arcs = '';
    if (!total) arcs = '<circle r="' + R + '" cx="85" cy="85" fill="none" stroke="var(--surface-3)" stroke-width="20"/>';
    bagian.forEach(function (b) {
      if (!b.n) return;
      var len = b.n / total * C, gap = bagian.filter(function (x) { return x.n; }).length > 1 ? 2.5 : 0;
      arcs += '<circle r="' + R + '" cx="85" cy="85" fill="none" stroke="' + b.w + '" stroke-width="20" stroke-dasharray="' + Math.max(0, len - gap) + ' ' + (C - Math.max(0, len - gap)) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 85 85)"><title>' + esc(b.l + ': ' + b.n) + '</title></circle>';
      off += len;
    });
    return '<div class="ring"><svg viewBox="0 0 170 170" role="img" aria-label="Komposisi status">' + arcs + '</svg><b>' + esc(tengah) + '<small>' + esc(sub || '') + '</small></b></div>';
  }
};

/* ---------- router instan ---------- */
var HST = {};   // state filter per halaman (bertahan saat pindah menu)
var Router = {
  hal: {}, seq: 0, aktif: null, ctx: null,
  daftar: function (id, def) { def.id = id; this.hal[id] = def; },
  halamanAwal: function () { return 'dashboard'; },
  parse: function () {
    var h = location.hash.replace(/^#\/?/, ''), bag = h.split('?'), q = {};
    (bag[1] || '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    return { id: bag[0] || this.halamanAwal(), q: q };
  },
  ke: function (id, q) { var s = Object.keys(q || {}).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&'); location.hash = '#/' + id + (s ? '?' + s : ''); },
  tampilkan: function (o) {
    o = o || {};
    if (!Sesi.boot) return;
    var r = this.parse(), def = this.hal[r.id];
    if (!def || !Sesi.akses(r.id)) { if (r.id !== this.halamanAwal()) return this.ke(this.halamanAwal()); }
    var self = this, seq = ++this.seq, wadah = $('#isi'), lama = $('.isi-hal', wadah);
    if (this.aktif && this.aktif !== r.id && this.ctx && this.ctx.saatPergi) { try { this.ctx.saatPergi(); } catch (e) { } }
    if (this.aktif !== r.id) window.scrollTo(0, 0);
    this.aktif = r.id;
    Shell.tandaiMenu(r.id, def);
    if (o.redup && lama) lama.classList.add('redup');
    var el = document.createElement('div'); el.className = 'isi-hal'; el.dataset.hal = r.id;
    var nanti = [], handler = [];
    var ctx = this.ctx = {
      id: r.id, q: r.q, el: el, seq: seq, akses: Sesi.akses(r.id), st: HST[r.id] = HST[r.id] || {},
      basi: function () { return seq !== self.seq; },
      nanti: function (fn) { nanti.push(fn); },
      aksi: function (nama, fn) { handler.push([nama, fn]); }
    };
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-aksi]'); if (!t || !el.contains(t)) return;
      var n = t.getAttribute('data-aksi'); handler.forEach(function (h) { if (h[0] === n) h[1](t, e); });
    });
    var sk = o.diam ? null : setTimeout(function () { if (seq === self.seq && !el.isConnected) { wadah.innerHTML = '<div class="isi-hal">' + self.kerangka(def.kerangka) + '</div>'; } }, 90);
    var gulir = window.scrollY;
    return Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
      clearTimeout(sk);
      if (ctx.basi()) return;
      if (o.diam) el.style.animation = 'none';
      wadah.innerHTML = ''; wadah.appendChild(el);
      if (o.diam || o.redup) window.scrollTo(0, gulir);
      nanti.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    }, function (er) {
      clearTimeout(sk);
      if (ctx.basi()) return;
      wadah.innerHTML = '<div class="isi-hal"><div class="kartu">' + UI.kosong((er && er.message) || 'Gagal memuat halaman.', 'cloud_off') + '<div class="baris" style="justify-content:center"><button class="btn utama" onclick="Router.tampilkan()">' + ikon('refresh') + ' Coba lagi</button></div></div></div>';
      if (er && er.code !== 'AUTH_REQUIRED') console.error(er);
    });
  },
  segarkanDiam: debounce(function () {
    var def = Router.hal[Router.aktif];
    if (!def || def.tanpaSegarDiam || document.querySelector('.modal-bg')) { if (def && def.segarkan && Router.ctx) def.segarkan(Router.ctx); return; }
    Router.tampilkan({ diam: true });
  }, 120),
  muatUlang: function () { return this.tampilkan({ redup: true }); },
  kerangka: function (jenis) {
    if (jenis === 'tabel') return '<div class="kartu">' + UI.sk(40) + '</div><div class="kartu">' + [1, 2, 3, 4, 5, 6].map(function () { return UI.sk(36); }).join('<div style="height:12px"></div>') + '</div>';
    return '<div class="grid g4">' + [1, 2, 3, 4].map(function () { return '<div class="kartu">' + UI.sk(14, '60%') + '<div style="height:12px"></div>' + UI.sk(32, '40%') + '</div>'; }).join('') + '</div><div class="grid g2"><div class="kartu">' + UI.sk(220) + '</div><div class="kartu">' + UI.sk(220) + '</div></div>';
  }
};
window.addEventListener('hashchange', function () { Shell.tutupLaci(); if (Shell.tutupDropdown) Shell.tutupDropdown(); Router.tampilkan(); });

/* niat: kursor mendekat / jari menyentuh tautan menu → ambil data lebih dulu */
(function () {
  var niat = {};
  ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || !Sesi.boot) return;
      var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Router.hal[id];
      if (!d || !d.muat || !Sesi.akses(id) || Date.now() - (niat[id] || 0) < 30000) return;
      niat[id] = Date.now(); Data.prefetch(d.muat({}), true);
    }, { passive: true });
  });
})();

/* ---------- PWA ---------- */
var Pwa = {
  prompt: null,
  init: function () {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () { }); });
    }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); Pwa.prompt = e; $$('[data-pasang]').forEach(function (b) { b.hidden = false; }); });
    window.addEventListener('appinstalled', function () { Pwa.prompt = null; $$('[data-pasang]').forEach(function (b) { b.hidden = true; }); UI.toast('Aplikasi terpasang di perangkat', 'ok'); });
  },
  pasang: function () {
    if (Pwa.prompt) { Pwa.prompt.prompt(); Pwa.prompt.userChoice.then(function () { Pwa.prompt = null; }); return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    UI.modal({ judul: 'Pasang aplikasi di HP', isi: ios ? '<p>Di Safari: ketuk tombol <b>Bagikan</b> ⬆ lalu pilih <b>Tambahkan ke Layar Utama</b>.</p>' : '<p>Di Chrome: buka menu <b>⋮</b> lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.</p>', kaki: '<button class="btn utama" data-tutup>Mengerti</button>' });
  },
  terpasang: function () { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone; }
};
Pwa.init();

/* ---------- pesan WhatsApp orang tua (template dari Pengaturan) ---------- */
function varsPesan(r, tanggal) {
  var pr = (Sesi.boot && Sesi.boot.profil) || {}, d = new Date((tanggal || hariIni()) + 'T12:00:00+07:00'), jam = r.jam ? String(r.jam).slice(0, 5) : '';
  var ket = r.ket || r.keterangan || '';
  return { wali: r.wali || '', nama: r.nama, kelas: r.kelas, nisn: r.nisn, status: r.status, tanggal: tglPanjang(tanggal || hariIni()), hari: NAMA_HARI[d.getUTCDay()],
    jam: jam, jam_teks: jam ? '\nJam scan: ' + jam + ' WIB' : '', keterangan: ket, ket_teks: ket && ket !== 'Tepat waktu' ? '\nKeterangan: ' + ket : '', sekolah: pr.NamaSekolah || '' };
}
function pesanHarian(r, tanggal) { return isiTemplate(Sesi.setel('TemplatePesanWA'), varsPesan(r, tanggal)).replace(/\n{3,}/g, '\n\n'); }
function pesanBulanan(r, bulan) {
  var pr = (Sesi.boot && Sesi.boot.profil) || {}, h = r.hitung || {};
  return isiTemplate(Sesi.setel('TemplatePesanBulanan'), { wali: r.wali || '', nama: r.nama, kelas: r.kelas, bulan: namaBulan(bulan), hadir: h.Hadir || 0, terlambat: h.Terlambat || 0, sakit: h.Sakit || 0,
    izin: h.Izin || 0, tugas: h['Tugas Sekolah'] || 0, alpa: h.Alpa || 0, persen: r.persen, sekolah: pr.NamaSekolah || '' });
}
function tombolWA(nomor, pesan, label) {
  if (!waValid(nomor)) return '<span class="kecil muted" title="Nomor WA orang tua belum diisi">—</span>';
  return '<a class="btn kecil pil garis-hijau" target="_blank" rel="noopener" href="' + esc(linkWA(nomor, pesan)) + '">' + ikon('chat', 's') + ' ' + (label || 'Kirim WA') + '</a>';
}
