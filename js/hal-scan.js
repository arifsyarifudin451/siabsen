/* hal-scan.js — Scan Absensi: kamera (jsQR + cadangan BarcodeDetector), foto/unggah QR, input NISN/USB scanner,
 * UI optimistik + antrean sinkron (aman luring), cegah scan ganda, bunyi & getar, input keterangan khusus */
'use strict';

/* ---------- status lokal scan (bertahan saat pindah menu) ---------- */
var ScanSt = { tanggal: '', siswa: {}, nis: {}, hari: {}, riwayat: [], total: 0, siap: false };
function scanMuatData(d) {
  if (ScanSt.tanggal !== d.tanggal) { ScanSt.riwayat = []; ScanSt.hari = {}; }
  ScanSt.tanggal = d.tanggal; ScanSt.siswa = {}; ScanSt.nis = {};
  d.siswa.forEach(function (r) { var o = { nisn: r[0], nis: r[1], nama: r[2], kelas: r[3], jk: r[4], foto: r[5], wa: r[6], wali: r[7] }; ScanSt.siswa[o.nisn] = o; if (o.nis) ScanSt.nis[String(o.nis)] = o.nisn; });
  ScanSt.total = d.siswa.length;
  var lokalMenunggu = {}; Object.keys(ScanSt.hari).forEach(function (k) { if (ScanSt.hari[k].menunggu) lokalMenunggu[k] = ScanSt.hari[k]; });
  ScanSt.hari = {};
  d.hari.forEach(function (r) { ScanSt.hari[r[0]] = { s: r[1], j: r[2], k: r[3] }; });
  Object.keys(lokalMenunggu).forEach(function (k) { if (!ScanSt.hari[k]) ScanSt.hari[k] = lokalMenunggu[k]; });
  ScanSt.siap = true;
}
function cariKode(kode) {
  kode = String(kode || '').trim();
  var m = kode.match(/NISN[:=\s]*(\d{4,20})/i); if (m) kode = m[1];
  var n = kode.replace(/\D/g, '');
  if (ScanSt.siswa[n]) return ScanSt.siswa[n];
  if (ScanSt.nis[kode]) return ScanSt.siswa[ScanSt.nis[kode]];
  if (ScanSt.nis[n]) return ScanSt.siswa[ScanSt.nis[n]];
  return null;
}

/* ---------- antrean scan: dikirim berkelompok, tersimpan di perangkat bila luring ---------- */
var AntreScan = {
  kunci: function () { return 'siabsen_antre_' + Sesi.uid(); },
  daftar: function () { try { return JSON.parse(localStorage.getItem(this.kunci()) || '[]'); } catch (e) { return []; } },
  simpan: function (l) { try { localStorage.setItem(this.kunci(), JSON.stringify(l)); } catch (e) { } Status.antreScan = l.length; Status.gambar(); },
  tambah: function (it) { var l = this.daftar(); l.push(it); this.simpan(l); this.kirim(); },
  jalan: false, coba: 0,
  kirim: function () {
    var self = this; if (this.jalan || !Sesi.me) return;
    var l = this.daftar(); if (!l.length) return;
    var paket = l.slice(0, 60); this.jalan = true;
    T('absen.scan', { items: paket.map(function (x) { return { kode: x.kode, ts: x.ts, cid: x.cid, sumber: x.sumber }; }) }, { diam: true, idempoten: true, basiSaja: true })
      .then(function (res) {
        self.jalan = false; self.coba = 0;
        var cids = {}; paket.forEach(function (x) { cids[x.cid] = 1; });
        self.simpan(self.daftar().filter(function (x) { return !cids[x.cid]; }));
        res.hasil.forEach(scanHasilServer);
        if (self.daftar().length) self.kirim();
      }, function (er) {
        self.jalan = false;
        if (er.code === 'AUTH_REQUIRED' || er.code === 'FORBIDDEN') return;
        var t = [3000, 8000, 15000, 30000][Math.min(3, self.coba++)];
        setTimeout(function () { self.kirim(); }, t);
      });
  }
};
setTimeout(function () { if (Sesi.me) { Status.antreScan = AntreScan.daftar().length; Status.gambar(); AntreScan.kirim(); } }, 2500);

/* ---------- bunyi & getar ---------- */
var Bunyi = {
  ctx: null,
  main: function (ok) {
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      var c = this.ctx, t = c.currentTime, nada = ok ? [[1046, 0, .09], [1318, .1, .12]] : [[260, 0, .14], [200, .18, .2]];
      nada.forEach(function (n) { var o = c.createOscillator(), g = c.createGain(); o.type = ok ? 'sine' : 'square'; o.frequency.value = n[0]; g.gain.setValueAtTime(.0001, t + n[1]); g.gain.exponentialRampToValueAtTime(.25, t + n[1] + .01); g.gain.exponentialRampToValueAtTime(.0001, t + n[1] + n[2]); o.connect(g); g.connect(c.destination); o.start(t + n[1]); o.stop(t + n[1] + n[2] + .02); });
    } catch (e) { }
    try { if (navigator.vibrate) navigator.vibrate(ok ? 70 : [120, 70, 120]); } catch (e) { }
  }
};

/* ---------- kamera + pemindai jsQR ---------- */
var Kamera = {
  stream: null, video: null, kanvas: null, aktif: false, rafId: 0, terakhir: { kode: '', t: 0 }, onKode: null, pilihan: '',
  nyalakan: function (video, pilihan) {
    var self = this; this.matikan(); this.video = video; this.pilihan = pilihan || this.pilihan || localStorage.getItem('siabsen_kamera') || 'environment';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('Kamera tidak didukung peramban ini. Gunakan Foto/Upload QR atau input NISN.'));
    if (!window.isSecureContext) return Promise.reject(new Error('Kamera hanya berjalan di alamat https://. Buka aplikasi lewat tautan GitHub Pages.'));
    var p = this.pilihan, vid = { width: { ideal: 1280 }, height: { ideal: 720 } };
    if (p === 'environment' || p === 'user') vid.facingMode = { ideal: p }; else vid.deviceId = { exact: p };
    return muatSkrip('js/vendor/jsQR.min.js').then(function () { return navigator.mediaDevices.getUserMedia({ video: vid, audio: false }); }).then(function (st) {
      self.stream = st; self.aktif = true; video.srcObject = st; video.setAttribute('playsinline', ''); video.muted = true;
      return video.play().catch(function () { }).then(function () { self.loop(); return st; });
    }, function (er) {
      self.aktif = false;
      throw new Error(er && er.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan peramban, atau gunakan Foto/Upload QR.' : er && er.name === 'NotFoundError' ? 'Kamera tidak ditemukan pada perangkat ini.' : (er && er.message) || 'Kamera gagal dinyalakan.');
    });
  },
  pasang: function (video) { if (!this.stream) return; this.video = video; video.srcObject = this.stream; video.muted = true; video.setAttribute('playsinline', ''); video.play().catch(function () { }); },
  matikan: function () { cancelAnimationFrame(this.rafId); if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); }); this.stream = null; this.aktif = false; },
  loop: function () {
    var self = this, last = 0;
    this.kanvas = this.kanvas || document.createElement('canvas');
    var x = this.kanvas.getContext('2d', { willReadFrequently: true });
    var tik = function (t) {
      if (!self.aktif) return;
      self.rafId = requestAnimationFrame(tik);
      var v = self.video; if (!v || !v.isConnected || v.readyState < 2 || t - last < 110) return;
      last = t;
      var w = v.videoWidth, h = v.videoHeight; if (!w) return;
      var s = Math.min(1, 640 / Math.max(w, h)), cw = Math.round(w * s), ch = Math.round(h * s);
      // pindai area tengah (bingkai) agar cepat
      var kot = Math.round(Math.min(cw, ch) * .8), ox = Math.round((cw - kot) / 2), oy = Math.round((ch - kot) / 2);
      self.kanvas.width = kot; self.kanvas.height = kot;
      x.drawImage(v, ox / s, oy / s, kot / s, kot / s, 0, 0, kot, kot);
      var img = x.getImageData(0, 0, kot, kot), r = window.jsQR && jsQR(img.data, kot, kot, { inversionAttempts: 'dontInvert' });
      if (r && r.data) {
        var now = Date.now();
        if (r.data === self.terakhir.kode && now - self.terakhir.t < 3500) return;
        self.terakhir = { kode: r.data, t: now };
        if (self.onKode) self.onKode(r.data, 'kamera');
      }
    };
    this.rafId = requestAnimationFrame(tik);
  },
  daftarKamera: function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return Promise.resolve([]);
    return navigator.mediaDevices.enumerateDevices().then(function (l) { return l.filter(function (d) { return d.kind === 'videoinput'; }); }).catch(function () { return []; });
  }
};
/* baca QR dari foto (jsQR → BarcodeDetector) */
function bacaQrFoto(file) {
  return muatSkrip('js/vendor/jsQR.min.js').then(function () {
    return new Promise(function (ok, gagal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var coba = [1600, 1000, 700], hasil = null;
        for (var i = 0; i < coba.length && !hasil; i++) {
          var s = Math.min(1, coba[i] / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          var x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
          var r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'attemptBoth' }); if (r && r.data) hasil = r.data;
        }
        if (hasil) { URL.revokeObjectURL(url); return ok(hasil); }
        if ('BarcodeDetector' in window) {
          new BarcodeDetector({ formats: ['qr_code', 'code_128', 'ean_13'] }).detect(img).then(function (l) { URL.revokeObjectURL(url); if (l[0]) ok(l[0].rawValue); else gagal(new Error('QR tidak terbaca. Foto lebih dekat dan terang.')); }, function () { gagal(new Error('QR tidak terbaca.')); });
        } else { URL.revokeObjectURL(url); gagal(new Error('QR tidak terbaca. Foto lebih dekat, fokus, dan terang.')); }
      };
      img.onerror = function () { gagal(new Error('Berkas bukan gambar.')); };
      img.src = url;
    });
  });
}

/* ---------- proses satu kode ---------- */
function scanProses(kode, sumber) {
  var ctx = Router.ctx; if (!ctx || ctx.id !== 'scan') return;
  var w = wib(), batas = Sesi.setel('BatasMasuk'), s = cariKode(kode);
  if (ScanSt.tanggal && ScanSt.tanggal !== w.tgl) { Q('scan.data', {}, { paksa: true }).then(function (d) { scanMuatData(d); }); }
  if (w.hm < Sesi.setel('JamBukaScan') || w.hm > Sesi.setel('JamTutupScan')) return scanTampilKartu({ gagal: true, judul: 'Di luar jam scan', pesan: 'Scan dibuka pukul ' + Sesi.setel('JamBukaScan') + '–' + Sesi.setel('JamTutupScan') + ' WIB.' });
  if (!s) {
    // mungkin siswa baru yang belum ada di data lokal → server memastikan
    var cid0 = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    scanTampilKartu({ menunggu: true, judul: 'Memeriksa kode…', pesan: String(kode).slice(0, 40) });
    AntreScan.tambah({ cid: cid0, kode: String(kode).slice(0, 60), ts: Date.now(), sumber: sumber, nisn: '' });
    return;
  }
  var ada = ScanSt.hari[s.nisn];
  if (ada) {
    Bunyi.main(false); kilat(false);
    return scanTampilKartu({ siswa: s, dup: true, status: ada.s, jam: ada.j, judul: s.nama, pesan: 'Sudah tercatat ' + ada.s + (ada.j ? ' pukul ' + String(ada.j).slice(0, 5) : '') + ' hari ini. Tidak perlu scan ulang 🙂' });
  }
  var status = w.hm <= batas ? 'Hadir' : 'Terlambat', cid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  ScanSt.hari[s.nisn] = { s: status, j: w.jam, k: '', menunggu: true, cid: cid };
  ScanSt.riwayat.unshift({ nisn: s.nisn, nama: s.nama, kelas: s.kelas, foto: s.foto, s: status, j: w.jam, menunggu: true, cid: cid });
  ScanSt.riwayat = ScanSt.riwayat.slice(0, 80);
  Bunyi.main(true); kilat(true);
  scanTampilKartu({ siswa: s, status: status, jam: w.jam, judul: s.nama });
  scanGambarRiwayat(); scanGambarInfo();
  AntreScan.tambah({ cid: cid, kode: s.nisn, ts: Date.now(), sumber: sumber, nisn: s.nisn });
}
/* hasil dari server: koreksi tampilan optimistik bila perlu */
function scanHasilServer(h) {
  var rw = ScanSt.riwayat.filter(function (r) { return r.cid === h.cid; })[0];
  if (h.ok) {
    if (h.nisn && !ScanSt.siswa[h.nisn]) ScanSt.siswa[h.nisn] = { nisn: h.nisn, nis: h.nis, nama: h.nama, kelas: h.kelas, foto: h.foto };
    ScanSt.hari[h.nisn] = { s: h.status, j: h.jam, k: '' };
    if (rw) { rw.menunggu = false; rw.s = h.status; rw.j = h.jam; }
    else { ScanSt.riwayat.unshift({ nisn: h.nisn, nama: h.nama, kelas: h.kelas, foto: h.foto, s: h.status, j: h.jam, cid: h.cid }); Bunyi.main(true); scanTampilKartu({ siswa: ScanSt.siswa[h.nisn], status: h.status, jam: h.jam, judul: h.nama }); }
    if (scanKartuAktif && scanKartuAktif.cid === h.cid && scanKartuAktif.status !== h.status) scanTampilKartu({ siswa: ScanSt.siswa[h.nisn], status: h.status, jam: h.jam, judul: h.nama });
  } else {
    if (rw) ScanSt.riwayat = ScanSt.riwayat.filter(function (r) { return r !== rw; });
    if (h.dup) { ScanSt.hari[h.nisn] = { s: h.status, j: h.jam, k: '' }; if (rw) UI.toast(h.pesan, 'warn'); }
    else {
      if (h.nisn && ScanSt.hari[h.nisn] && ScanSt.hari[h.nisn].cid === h.cid) delete ScanSt.hari[h.nisn];
      Bunyi.main(false); kilat(false);
      scanTampilKartu({ gagal: true, judul: h.kode === 'TIDAK_DIKENAL' ? 'QR tidak dikenal' : 'Scan ditolak', pesan: h.pesan });
    }
  }
  scanGambarRiwayat(); scanGambarInfo();
}
var scanKartuAktif = null;
function kilat(ok) { var k = $('#kamWadah'); if (!k) return; var d = document.createElement('div'); d.className = 'kilat' + (ok ? '' : ' merah'); k.appendChild(d); setTimeout(function () { d.remove(); }, 500); }
function scanTampilKartu(o) {
  var el = $('#scKartu'); if (!el) return;
  scanKartuAktif = o.siswa ? { cid: (ScanSt.hari[o.siswa.nisn] || {}).cid, status: o.status } : null;
  if (o.menunggu) { el.innerHTML = '<div class="kosong">' + ikon('sync') + '<b>' + esc(o.judul) + '</b><span class="kecil">' + esc(o.pesan) + '</span></div>'; return; }
  if (o.gagal) { el.innerHTML = '<div class="kosong" style="color:var(--alpa-t)">' + ikon('error') + '<b style="font-size:17px">' + esc(o.judul) + '</b><span>' + esc(o.pesan) + '</span></div>'; return; }
  var s = o.siswa, st = o.status;
  el.innerHTML = '<div class="status-akhir"><div class="foto">' + (s.foto ? imgDrive(s.foto, 200, s.nama) : esc(inisial(s.nama))) + '</div><div><span class="kecil muted">' + esc(String(o.jam || '').slice(0, 8)) + ' WIB</span><h3>' + esc(s.nama) + '</h3>' +
    '<div class="kecil muted">NIS ' + esc(s.nis || '-') + ' / NISN ' + esc(s.nisn) + ' / Kelas ' + esc(s.kelas) + '</div></div></div>' +
    '<div class="status-besar ' + kelasCss(o.dup ? 'Belum Absen' : st) + '">' + ikon(o.dup ? 'info' : IKON_ST[st]) + (o.dup ? esc(o.pesan) : esc(st === 'Hadir' ? 'HADIR – TEPAT WAKTU' : st.toUpperCase())) + '</div>';
}
function scanGambarRiwayat() {
  var el = $('#scRiwayat'); if (!el) return;
  el.innerHTML = ScanSt.riwayat.length ? ScanSt.riwayat.slice(0, 40).map(function (r) {
    return '<div class="it">' + fotoSiswa(r.foto, r.nama) + '<div class="tx"><b>' + esc(r.nama) + '</b><small>Kelas ' + esc(r.kelas) + ' • ' + esc(String(r.j).slice(0, 8)) + ' WIB</small></div>' + (r.menunggu ? '<span title="Menunggu sinkron" style="color:var(--terlambat-t)">' + ikon('sync', 's') + '</span>' : '') + badgeSt(r.s) + '</div>';
  }).join('') : UI.kosong('Belum ada scan pada sesi ini.', 'qr_code_scanner');
  var n = $('#scNRiwayat'); if (n) n.textContent = ScanSt.riwayat.length + ' scan';
}
function scanGambarInfo() {
  var n = Object.keys(ScanSt.hari).length, el = $('#scSudah'); if (!el) return;
  el.innerHTML = n + '<span class="muted" style="font-size:14px;font-weight:600">/' + ScanSt.total + '</span>';
  $('#scPersen').textContent = (ScanSt.total ? Math.round(n / ScanSt.total * 1000) / 10 : 0) + '% sudah tercatat';
}

/* ---------- halaman ---------- */
Router.daftar('scan', {
  judul: 'Scan Absensi', tanpaSegarDiam: true,
  muat: function () { return [['scan.data', {}]]; },
  segarkan: function (ctx) { Q('scan.data', {}).then(function (d) { scanMuatData(d); scanGambarInfo(); if (ctx.akses === 'lihat') scanRiwayatServer(); }); },
  render: function (ctx) {
    return Q('scan.data', {}).then(function (d) {
      if (ctx.basi()) return;
      scanMuatData(d);
      var bisa = ctx.akses !== 'lihat', batas = Sesi.setel('BatasMasuk');
      ctx.el.innerHTML = '<section class="info-scan">' +
        '<div class="kartu"><span class="ikk tint-biru">' + ikon('schedule') + '</span><div><small>Waktu Sekarang</small><b id="scJam">--:--:-- WIB</b></div></div>' +
        '<div class="kartu"><span class="ikk tint-hijau" id="scBtsIk">' + ikon('verified') + '</span><div><small>Status Batas Masuk</small><b id="scBts" style="font-size:16px">Tepat Waktu s.d. ' + esc(batas) + '</b></div></div>' +
        '<div class="kartu"><span class="ikk tint-ungu">' + ikon('how_to_reg') + '</span><div><small>Kehadiran Hari Ini</small><b id="scSudah"></b><small id="scPersen"></small></div></div></section>' +
        (bisa ? '<div class="grid g-7-5"><section class="kartu"><div class="kartu-h"><div><h3>' + ikon('qr_code_scanner') + ' Pemindai QR Kartu Siswa</h3><small id="kamStatus">Kamera mati</small></div>' +
          '<select class="inp" id="kamPilih" style="width:auto;max-width:200px" aria-label="Pilih kamera"><option value="environment">Kamera Belakang</option><option value="user">Kamera Depan</option></select></div>' +
          '<div class="kamera" id="kamWadah"><div class="mati" id="kamMati">' + ikon('videocam_off', 'xl') + '<b style="color:#fff">Kamera belum aktif</b><span class="kecil">Tekan tombol di bawah lalu izinkan akses kamera</span></div></div>' +
          '<div class="baris" style="margin-top:14px"><button class="btn utama besar" id="kamBtn" style="flex:1">' + ikon('videocam') + ' Aktifkan Kamera</button>' +
          '<button class="btn besar" id="fotoBtn">' + ikon('upload_file') + ' <span class="sembunyi-hp">Foto / Upload QR</span></button><input type="file" accept="image/*" capture="environment" id="fotoQr" hidden></div>' +
          '<form id="fManual" style="margin-top:14px;position:relative" autocomplete="off"><label class="lbl" for="inManual">' + ikon('keyboard', 's') + ' Input Manual / USB Barcode Scanner</label>' +
          '<div class="baris" style="margin-top:6px"><input class="inp" id="inManual" placeholder="Ketik NISN / NIS / nama lalu Enter" style="flex:1" inputmode="search"><button class="btn utama" type="submit">' + ikon('check_circle') + ' Absen</button></div><div class="saran" id="saranManual" hidden></div>' +
          '<span class="bantu kecil muted">Tekan Enter untuk konfirmasi. USB scanner bisa langsung dipakai.</span></form></section>' +
          '<div class="tumpuk"><section class="kartu"><div class="kartu-h"><h3>Status Scan Terakhir</h3></div><div id="scKartu">' + UI.kosong('Arahkan QR kartu ke kamera.', 'qr_code_scanner') + '</div></section>' +
          '<section class="kartu"><div class="kartu-h"><h3>Riwayat Scan Sesi Ini</h3><span class="badge polos tint-biru" id="scNRiwayat"></span></div><div class="riwayat" id="scRiwayat"></div></section></div></div>' +
          panelKeterangan() :
          '<section class="kartu"><div class="catatan">' + ikon('visibility') + '<span>Mode lihat: Kepala Sekolah dapat memantau scan hari ini. Pencatatan dilakukan oleh guru/operator.</span></div></section>' +
          '<section class="kartu p0"><div class="kartu-h" style="padding:18px 20px 0"><h3>Aktivitas Scan Hari Ini</h3><a href="#/rekap" class="kecil">Rekap lengkap →</a></div><div id="scServer"></div></section>');
      scanGambarInfo();
      // jam & status batas
      var tikJam = function () {
        if (ctx.basi()) return clearInterval(jam);
        var w = wib(), lewat = w.hm > batas; $('#scJam', ctx.el).textContent = w.jam + ' WIB';
        $('#scBts', ctx.el).textContent = lewat ? 'Terlambat (lewat ' + batas + ')' : 'Tepat Waktu s.d. ' + batas;
        $('#scBtsIk', ctx.el).className = 'ikk ' + (lewat ? 'tint-merah' : 'tint-hijau');
      };
      var jam = setInterval(tikJam, 1000); tikJam();
      if (!bisa) { ctx.nanti(scanRiwayatServer); return; }
      ctx.nanti(function () { scanGambarRiwayat(); pasangKendaliScan(ctx); if (ctx.q.panel === 'ket') { var p = $('#pKet'); if (p) { p.scrollIntoView({ behavior: 'smooth' }); setTimeout(function () { $('#ketCari').focus(); }, 300); } } });
      ctx.saatPergi = function () { Kamera.matikan(); document.removeEventListener('keydown', usbTangkap, true); };
    });
  }
});
function scanRiwayatServer() {
  var el = $('#scServer'); if (!el) return;
  var rows = Object.keys(ScanSt.hari).map(function (n) { var h = ScanSt.hari[n], s = ScanSt.siswa[n] || { nama: n, kelas: '' }; return { n: n, s: s, h: h }; }).sort(function (a, b) { return String(b.h.j).localeCompare(String(a.h.j)); });
  el.innerHTML = rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Jam</th><th>Siswa</th><th>Kelas</th><th>Status</th></tr></thead><tbody>' + rows.slice(0, 200).map(function (r) { return '<tr><td class="num">' + esc(r.h.j || '-') + '</td><td><div class="nama-sel">' + fotoSiswa(r.s.foto, r.s.nama) + '<b>' + esc(r.s.nama) + '</b></div></td><td>' + esc(r.s.kelas) + '</td><td>' + badgeSt(r.h.s) + '</td></tr>'; }).join('') + '</tbody></table></div>' : UI.kosong('Belum ada scan hari ini.', 'qr_code_scanner');
}

function pasangKendaliScan(ctx) {
  var el = ctx.el, btn = $('#kamBtn', el), wadah = $('#kamWadah', el), pilih = $('#kamPilih', el);
  Kamera.onKode = scanProses;
  var simpanPilih = localStorage.getItem('siabsen_kamera'); if (simpanPilih) { if (!$('option[value="' + simpanPilih + '"]', pilih)) pilih.insertAdjacentHTML('beforeend', '<option value="' + esc(simpanPilih) + '">Kamera tersimpan</option>'); pilih.value = simpanPilih; }
  var isiKamera = function () { Kamera.daftarKamera().then(function (l) { l.forEach(function (d, i) { if (d.deviceId && !$('option[value="' + d.deviceId + '"]', pilih)) pilih.insertAdjacentHTML('beforeend', '<option value="' + esc(d.deviceId) + '">' + esc(d.label || 'Kamera ' + (i + 1)) + '</option>'); }); if (simpanPilih) pilih.value = simpanPilih; }); };
  var tampilAktif = function () {
    wadah.innerHTML = '<video autoplay muted playsinline></video><div class="bingkai"><div class="laser"></div></div><div class="pesan">Arahkan QR kartu ke dalam bingkai hijau</div>';
    btn.innerHTML = ikon('videocam_off') + ' Matikan Kamera'; btn.classList.remove('utama'); $('#kamStatus', el).innerHTML = '<span class="badge st-Hadir">Kamera Aktif</span>';
    return $('video', wadah);
  };
  var tampilMati = function (pesan) {
    wadah.innerHTML = '<div class="mati">' + ikon('videocam_off', 'xl') + '<b style="color:#fff">' + esc(pesan || 'Kamera mati') + '</b><span class="kecil">Gunakan Foto/Upload QR atau input NISN bila kamera bermasalah.</span></div>';
    btn.innerHTML = ikon('videocam') + ' Aktifkan Kamera'; btn.classList.add('utama'); $('#kamStatus', el).textContent = 'Kamera mati';
  };
  var nyala = function () { var v = tampilAktif(); return Kamera.nyalakan(v, pilih.value).then(isiKamera, function (er) { tampilMati(er.message); UI.toast(er.message, 'err', 6000); }); };
  if (Kamera.aktif) { Kamera.pasang(tampilAktif()); }
  btn.addEventListener('click', function () { if (Kamera.aktif) { Kamera.matikan(); tampilMati(); } else nyala(); });
  pilih.addEventListener('change', function () { try { localStorage.setItem('siabsen_kamera', pilih.value); } catch (e) { } if (Kamera.aktif) nyala(); });
  // foto / unggah QR
  $('#fotoBtn', el).addEventListener('click', function () { $('#fotoQr', el).click(); });
  $('#fotoQr', el).addEventListener('change', function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    scanTampilKartu({ menunggu: true, judul: 'Membaca QR dari foto…', pesan: f.name });
    bacaQrFoto(f).then(function (k) { scanProses(k, 'foto'); }, function (er) { Bunyi.main(false); scanTampilKartu({ gagal: true, judul: 'QR tidak terbaca', pesan: er.message }); });
  });
  // input manual + saran nama
  var inp = $('#inManual', el), saran = $('#saranManual', el), pilihan = [], idx = -1;
  var gambarSaran = function () {
    var q = inp.value.trim().toLowerCase(); idx = -1;
    if (q.length < 2 || /^\d+$/.test(q)) { saran.hidden = true; pilihan = []; return; }
    pilihan = Object.keys(ScanSt.siswa).map(function (k) { return ScanSt.siswa[k]; }).filter(function (s) { return s.nama.toLowerCase().indexOf(q) > -1; }).slice(0, 8);
    saran.hidden = !pilihan.length;
    saran.innerHTML = pilihan.map(function (s, i) { var h = ScanSt.hari[s.nisn]; return '<button type="button" data-i="' + i + '">' + fotoSiswa(s.foto, s.nama) + '<span style="flex:1"><b>' + esc(s.nama) + '</b><br><small class="muted">Kelas ' + esc(s.kelas) + ' · NISN ' + esc(s.nisn) + '</small></span>' + (h ? badgeSt(h.s) : '') + '</button>'; }).join('');
  };
  inp.addEventListener('input', gambarSaran);
  inp.addEventListener('keydown', function (e) {
    if (saran.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + pilihan.length) % pilihan.length; $$('button', saran).forEach(function (b, i) { b.classList.toggle('on', i === idx); }); }
    if (e.key === 'Escape') saran.hidden = true;
  });
  saran.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; var s = pilihan[+b.getAttribute('data-i')]; saran.hidden = true; inp.value = ''; scanProses(s.nisn, 'manual'); });
  $('#fManual', el).addEventListener('submit', function (e) {
    e.preventDefault(); var v = inp.value.trim(); if (!v) return;
    if (!saran.hidden && pilihan.length) { var s = pilihan[Math.max(0, idx)]; saran.hidden = true; inp.value = ''; return scanProses(s.nisn, 'manual'); }
    inp.value = ''; saran.hidden = true; scanProses(v, /^\d+$/.test(v) ? 'usb' : 'manual');
  });
  document.addEventListener('keydown', usbTangkap, true);
  pasangPanelKet(ctx);
}
/* USB barcode scanner tanpa fokus: tangkap ketikan cepat yang diakhiri Enter */
var usbBuf = '', usbT = 0;
function usbTangkap(e) {
  var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (document.querySelector('.modal-bg')) return;
  var now = Date.now(); if (now - usbT > 80) usbBuf = ''; usbT = now;
  if (e.key === 'Enter') { if (usbBuf.length >= 4) { e.preventDefault(); scanProses(usbBuf, 'usb'); } usbBuf = ''; return; }
  if (e.key.length === 1) usbBuf += e.key;
}

/* ---------- panel keterangan khusus ---------- */
function panelKeterangan() {
  return '<section class="kartu" id="pKet"><div class="kartu-h"><div><h3>' + ikon('edit_note') + ' Input Keterangan Khusus</h3><small>Sakit, Izin, Alpa, atau Tugas Sekolah (lomba/delegasi)</small></div></div>' +
    '<div class="grid g2" style="gap:14px"><div class="fld" style="position:relative"><label for="ketCari">Cari siswa (nama / NISN)</label><input id="ketCari" class="inp" placeholder="Ketik nama siswa…" autocomplete="off"><div class="saran" id="ketSaran" hidden></div><div id="ketPilih"></div></div>' +
    '<div class="fld"><label for="ketTgl">Tanggal</label><input type="date" id="ketTgl" class="inp" value="' + hariIni() + '" max="' + hariIni() + '"></div></div>' +
    '<div class="pilih-st" style="margin-top:14px">' + ['Sakit', 'Izin', 'Alpa', 'Tugas Sekolah'].map(function (s) { return '<button type="button" data-st="' + s + '" style="color:' + WARNA_ST[s] + '">' + ikon(IKON_ST[s], 'l') + '<span style="color:var(--ink)">' + s + '</span></button>'; }).join('') + '</div>' +
    '<div class="fld" style="margin-top:14px"><label for="ketCatatan">Catatan tambahan</label><textarea id="ketCatatan" class="inp" rows="2" placeholder="Contoh: Surat dokter, acara keluarga, lomba OSN…"></textarea></div>' +
    '<div class="baris" style="margin-top:12px"><button class="btn hijau" id="ketSimpan">' + ikon('save') + ' Simpan Keterangan</button><span class="kecil muted" id="ketInfo"></span></div></section>';
}
function pasangPanelKet(ctx) {
  var el = ctx.el, cari = $('#ketCari', el); if (!cari) return;
  var saran = $('#ketSaran', el), dipilih = null, status = '', list = [];
  var binaan = Sesi.me.role === 'guru' && Sesi.me.kelas ? Sesi.me.kelas.split(',') : null;
  var gambarPilih = function () {
    var h = dipilih && ScanSt.hari[dipilih.nisn];
    $('#ketPilih', el).innerHTML = dipilih ? '<div class="nama-sel" style="margin-top:8px;padding:8px;border:1px solid var(--line);border-radius:12px">' + fotoSiswa(dipilih.foto, dipilih.nama) + '<div style="flex:1"><b>' + esc(dipilih.nama) + '</b><small>Kelas ' + esc(dipilih.kelas) + ' · NISN ' + esc(dipilih.nisn) + '</small></div>' + (h ? badgeSt(h.s) : '<span class="badge st-Belum-Absen">Belum absen</span>') + '</div>' : '';
  };
  cari.addEventListener('input', function () {
    var q = cari.value.trim().toLowerCase(); if (q.length < 2) { saran.hidden = true; return; }
    list = Object.keys(ScanSt.siswa).map(function (k) { return ScanSt.siswa[k]; }).filter(function (s) { return (!binaan || binaan.indexOf(s.kelas) > -1) && (s.nama.toLowerCase().indexOf(q) > -1 || s.nisn.indexOf(q) > -1); }).slice(0, 8);
    saran.hidden = !list.length;
    saran.innerHTML = list.map(function (s, i) { return '<button type="button" data-i="' + i + '">' + fotoSiswa(s.foto, s.nama) + '<span><b>' + esc(s.nama) + '</b><br><small class="muted">Kelas ' + esc(s.kelas) + '</small></span></button>'; }).join('');
  });
  saran.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; dipilih = list[+b.getAttribute('data-i')]; saran.hidden = true; cari.value = dipilih.nama; gambarPilih(); });
  $$('[data-st]', el).forEach(function (b) { b.addEventListener('click', function () { status = b.getAttribute('data-st'); $$('[data-st]', el).forEach(function (x) { x.classList.toggle('on', x === b); x.style.borderColor = x === b ? WARNA_ST[status] : ''; x.style.background = x === b ? 'color-mix(in srgb,' + WARNA_ST[status] + ' 10%, var(--surface))' : ''; }); }); });
  var kirim = function (btn, timpa) {
    var p = { nisn: dipilih.nisn, status: status, keterangan: $('#ketCatatan', el).value.trim(), tanggal: $('#ketTgl', el).value || hariIni(), timpa: !!timpa };
    return UI.tombolMuat(btn, T('absen.keterangan', p)).then(function (r) {
      var h = r.hasil[0];
      if (!h.ok && h.kode === 'SUDAH_ABSEN') return UI.konfirmasi('Siswa sudah absen', esc(h.pesan.replace(/ Centang.*/, '')) + '<br><br>Ganti status menjadi <b>' + esc(status) + '</b>?', { ya: 'Ya, ganti' }).then(function (ya) { if (ya) return kirim(btn, true); });
      if (!h.ok) return UI.toast(h.pesan, 'err');
      if (p.tanggal === ScanSt.tanggal) ScanSt.hari[dipilih.nisn] = { s: h.status, j: h.jam, k: h.keterangan };
      UI.toast(dipilih.nama + ' dicatat ' + h.status, 'ok'); scanGambarInfo();
      dipilih = null; status = ''; cari.value = ''; $('#ketCatatan', el).value = ''; gambarPilih(); $$('[data-st]', el).forEach(function (x) { x.classList.remove('on'); x.style.borderColor = ''; x.style.background = ''; });
    }, UI.galat);
  };
  $('#ketSimpan', el).addEventListener('click', function () {
    if (!dipilih) return UI.toast('Pilih siswa terlebih dahulu.', 'warn');
    if (!status) return UI.toast('Pilih status: Sakit, Izin, Alpa, atau Tugas Sekolah.', 'warn');
    kirim(this, false);
  });
}
