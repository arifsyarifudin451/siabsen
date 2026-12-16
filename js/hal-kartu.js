/* hal-kartu.js — Generator kartu pelajar CR-80 (85,6 × 53,98 mm) dengan QR NISN, cetak 2 kolom di A4 + garis potong */
'use strict';
function qrSvg(teks) {
  try { var q = qrcode(0, 'M'); q.addData(String(teks)); q.make(); return q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); }
  catch (e) { return ''; }
}
function htmlKartu(s, o) {
  var pr = o.profil, g = o.gambar || {}, foto = o.fotoData && o.fotoData[s.IDFoto] ? '<img src="' + o.fotoData[s.IDFoto] + '" alt="">' : s.IDFoto ? '<img src="' + urlDrive(s.IDFoto, 300) + '" alt="" data-foto="' + esc(s.IDFoto) + '">' : esc(inisial(s.NamaLengkap));
  return '<div class="kp" style="--kop:' + esc(o.warna) + '"><div class="aksen"></div><div class="kop">' + (g.IDLogoDinas ? '<img src="' + g.IDLogoDinas + '" alt="">' : '<span class="ph"></span>') +
    '<div><small>' + esc(pr.KopBaris1 || '') + '</small><small>' + esc(pr.KopBaris2 || '') + '</small><b>' + esc(String(pr.NamaSekolah || '').toUpperCase()) + '</b></div>' + (g.IDLogoSekolah ? '<img src="' + g.IDLogoSekolah + '" alt="">' : '<span class="ph"></span>') + '</div>' +
    '<div class="jdl">' + esc(o.judul) + '</div><div class="bd"><div class="ft">' + foto + '</div><table><tr><td>Nama</td><td class="nm">' + esc(s.NamaLengkap) + '</td></tr><tr><td>NIS / NISN</td><td>' + esc((s.NIS || '-') + ' / ' + s.NISN) + '</td></tr>' +
    '<tr><td>Kelas / JK</td><td>' + esc(s.Kelas + ' / ' + (s.JK === 'P' ? 'Perempuan' : s.JK === 'L' ? 'Laki-laki' : '-')) + '</td></tr>' + (o.alamat ? '<tr><td>Alamat</td><td style="font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(s.Alamat || '-') + '</td></tr>' : '') + '</table>' +
    '<div class="kn"><div class="qr">' + qrSvg(s.NISN) + '</div><span class="nisn">' + esc(s.NISN) + '</span></div></div>' +
    '<div class="ttd"><div>' + (g.IDTTD ? '<img src="' + g.IDTTD + '" alt="">' : '') + '</div><div><span>Kepala Sekolah,</span><b>' + esc(pr.NamaKepsek || '') + '</b><span>NIP. ' + esc(pr.NIPKepsek || '-') + '</span></div></div></div>';
}

Router.daftar('kartu', {
  judul: 'Cetak Kartu Siswa', kerangka: 'tabel',
  muat: function () { return [['siswa.list', {}], ['profil.gambar', {}]]; },
  render: function (ctx) {
    return Promise.all([Q('siswa.list', {}), Q('profil.gambar', {}, { ttl: 300000 }), muatSkrip('js/vendor/qrcode.min.js')]).then(function (h) {
      if (ctx.basi()) return;
      var semua = h[0].filter(function (s) { return s.StatusAktif !== 'Nonaktif'; }), gambar = h[1], st = ctx.st, pr = Sesi.boot.profil;
      st.kelas = st.kelas || ''; st.pilih = st.pilih || {}; st.warna = st.warna || Sesi.setel('WarnaKop') || '#1E4FD8'; st.judul = st.judul || Sesi.setel('JudulKartu') || 'KARTU PELAJAR';
      if (st.alamat == null) st.alamat = Sesi.setel('TampilAlamatKartu') !== 'TIDAK';
      var kelas = []; semua.forEach(function (s) { if (kelas.indexOf(s.Kelas) === -1) kelas.push(s.Kelas); });
      kelas.sort(function (a, b) { return (parseInt(a) - parseInt(b)) || a.localeCompare(b); });
      var bisaCetak = ctx.akses !== 'lihat';
      ctx.el.innerHTML = '<div class="grid" style="grid-template-columns:minmax(280px,380px) minmax(0,1fr);align-items:start" id="kGrid"><section class="kartu tumpuk" style="gap:14px"><div class="kartu-h" style="margin:0"><h3>Pengaturan Cetak</h3><span class="badge polos tint-biru">CR-80</span></div>' +
        '<div class="fld"><label>Filter Kelas</label><select class="inp" id="kKelas"><option value="">Semua Kelas (' + semua.length + ' siswa)</option>' + kelas.map(function (k) { return '<option value="' + esc(k) + '"' + (k === st.kelas ? ' selected' : '') + '>Kelas ' + esc(k) + ' (' + semua.filter(function (s) { return s.Kelas === k; }).length + ' siswa)</option>'; }).join('') + '</select></div>' +
        '<div class="cari"><svg class="ik s"><use href="#i-search"/></svg><input id="kCari" placeholder="Cari nama…"></div>' +
        '<div class="baris jarak"><b>Daftar Siswa</b><label class="cek kecil"><input type="checkbox" id="kSemua"> Pilih Semua</label></div><div class="daftar-pilih" id="kDaftar"></div>' +
        '<div class="grid g2" style="gap:10px"><div class="fld"><label>Warna Header Kartu</label><div class="baris" style="gap:6px"><input type="color" id="kWarna" value="' + esc(st.warna) + '" style="width:44px;height:40px;border:1px solid var(--line);border-radius:10px;padding:2px;background:var(--surface)">' +
        ['#1E4FD8', '#0D9488', '#16A34A', '#7C4DFF', '#DC2626'].map(function (w) { return '<button type="button" data-warna="' + w + '" aria-label="Warna ' + w + '" style="width:22px;height:22px;border-radius:50%;border:2px solid var(--surface);box-shadow:0 0 0 1px var(--line);background:' + w + ';cursor:pointer"></button>'; }).join('') + '</div></div>' +
        '<div class="fld"><label>Judul Kartu</label><input class="inp" id="kJudul" value="' + esc(st.judul) + '"></div></div>' +
        '<label class="cek"><input type="checkbox" id="kAlamat"' + (st.alamat ? ' checked' : '') + '> Tampilkan alamat</label>' +
        '<div class="catatan" id="kInfo"></div>' +
        (bisaCetak ? '<button class="btn utama besar" id="kCetak">' + ikon('print') + ' Cetak Kartu Sekarang</button>' : '<div class="catatan warn">' + ikon('visibility') + '<span>Mode lihat: pencetakan dilakukan oleh operator/guru kelas.</span></div>') +
        ((!pr.NamaKepsek || !gambar.IDLogoSekolah) ? '<div class="catatan warn">' + ikon('warning') + '<span>Lengkapi <a href="#/profil">Profil Sekolah</a> (logo, nama & NIP kepala sekolah, tanda tangan) agar kartu lengkap.</span></div>' : '') +
        '</section><div class="tumpuk"><section class="kartu"><div class="kartu-h"><h3>' + ikon('id_card') + ' Pratinjau Kartu</h3><button class="btn kecil utama" data-aksi="pvPenuh">' + ikon('open_in_new', 's') + ' Pratinjau Layar Penuh</button></div><div class="pratinjau-kp"><div class="skala" id="kPrev"></div></div>' +
        '<p class="kecil muted" style="margin:10px 0 0">QR berisi NISN siswa dan dibaca langsung oleh menu Scan Absensi.</p></section>' +
        '<section class="kartu"><div class="kartu-h"><h3>' + ikon('content_cut') + ' Tata Letak A4</h3><div class="baris" style="gap:6px"><button class="btn kecil" data-aksi="lbrPrev" aria-label="Lembar sebelumnya">' + ikon('chevron_left', 's') + '</button><span class="kecil" id="kLbr" style="font-weight:700;min-width:96px;text-align:center"></span><button class="btn kecil" data-aksi="lbrNext" aria-label="Lembar berikutnya">' + ikon('chevron_right', 's') + '</button></div></div>' +
        '<p class="kecil muted" style="margin:-6px 0 12px">2 kolom × 5 baris = 10 kartu per lembar A4, dengan garis potong — sama persis dengan hasil cetak. Klik lembar untuk memperbesar.</p>' +
        '<div id="kA4" class="a4-wadah" style="border-radius:12px;background:var(--surface-2);padding:14px" data-aksi="pvPenuh"></div></section></div></div>';
      if (window.innerWidth < 1000) $('#kGrid', ctx.el).style.gridTemplateColumns = 'minmax(0,1fr)';
      var opsi = function () { return { profil: pr, gambar: gambar, warna: st.warna, judul: st.judul, alamat: st.alamat }; };
      var tampil = function () { var q = ($('#kCari', ctx.el).value || '').toLowerCase(); return semua.filter(function (s) { return (!st.kelas || s.Kelas === st.kelas) && (!q || s.NamaLengkap.toLowerCase().indexOf(q) > -1 || s.NISN.indexOf(q) > -1); }); };
      var dipilih = function () { return semua.filter(function (s) { return st.pilih[s.NISN] && (!st.kelas || s.Kelas === st.kelas); }); };
      var fokus = null;
      var gambarPrev = function () {
        var p = dipilih(), s = fokus || p[0] || tampil()[0];
        $('#kPrev', ctx.el).innerHTML = s ? htmlKartu(s, opsi()) : '<div class="kp" style="display:grid;place-items:center;color:#8A97B3">Belum ada siswa</div>';
        var n = p.length, lembar = Math.ceil(n / 10);
        $('#kInfo', ctx.el).innerHTML = ikon('info') + '<span><b>' + n + ' kartu dipilih</b> • ' + lembar + ' lembar A4</span>';
        st.lembar = Math.max(0, Math.min(st.lembar || 0, Math.max(0, lembar - 1)));
        gambarA4();
        var btn = $('#kCetak', ctx.el); if (btn) btn.disabled = !n;
        var pv = $('[data-aksi=pvPenuh]', ctx.el); if (pv) pv.disabled = !n;
      };
      /* tata letak A4: lembar nyata (sama dengan cetak) diperkecil sesuai lebar kartu */
      var gambarA4 = function () {
        var w = $('#kA4', ctx.el); if (!w) return;
        var p = dipilih(), lembar = Math.max(1, Math.ceil(p.length / 10)), lebar = Math.max(220, Math.min(560, (w.clientWidth || 520) - 28));
        $('#kLbr', ctx.el).textContent = 'Lembar ' + (p.length ? st.lembar + 1 : 0) + ' dari ' + (p.length ? lembar : 0);
        $('[data-aksi=lbrPrev]', ctx.el).disabled = st.lembar <= 0; $('[data-aksi=lbrNext]', ctx.el).disabled = st.lembar >= lembar - 1;
        w.innerHTML = p.length ? a4Skala(htmlLembar(p.slice(st.lembar * 10, st.lembar * 10 + 10), opsi()), lebar) :
          a4Skala('<div style="height:100%;display:grid;place-items:center;color:#8A97B3;font-size:26px;text-align:center">Pilih siswa di sebelah kiri<br>untuk melihat tata letak</div>', lebar);
      };
      ctx.nanti(function () { gambarA4(); if (window.ResizeObserver) { var ro = new ResizeObserver(debounce(gambarA4, 120)); ro.observe($('#kA4', ctx.el)); } });
      ctx.aksi('lbrPrev', function (b, e) { e.stopPropagation(); st.lembar--; gambarA4(); });
      ctx.aksi('lbrNext', function (b, e) { e.stopPropagation(); st.lembar++; gambarA4(); });
      ctx.aksi('pvPenuh', function () { var p = dipilih(); if (!p.length) return UI.toast('Pilih siswa terlebih dahulu.', 'warn'); pratinjauPenuh(p, opsi(), bisaCetak, st.lembar); });
      var gambarDaftar = function () {
        var l = tampil();
        $('#kDaftar', ctx.el).innerHTML = l.length ? l.map(function (s) { return '<label data-n="' + esc(s.NISN) + '"><input type="checkbox" value="' + esc(s.NISN) + '"' + (st.pilih[s.NISN] ? ' checked' : '') + '>' + fotoSiswa(s.IDFoto, s.NamaLengkap) + '<span><b>' + esc(s.NamaLengkap) + '</b><small>NISN: ' + esc(s.NISN) + ' • ' + esc(s.Kelas) + '</small></span></label>'; }).join('') : UI.kosong('Tidak ada siswa.', 'groups');
        $('#kSemua', ctx.el).checked = l.length && l.every(function (s) { return st.pilih[s.NISN]; });
        gambarPrev();
      };
      gambarDaftar();
      $('#kKelas', ctx.el).addEventListener('change', function () { st.kelas = this.value; gambarDaftar(); });
      $('#kCari', ctx.el).addEventListener('input', debounce(gambarDaftar, 150));
      $('#kSemua', ctx.el).addEventListener('change', function () { var v = this.checked; tampil().forEach(function (s) { st.pilih[s.NISN] = v; }); gambarDaftar(); });
      $('#kDaftar', ctx.el).addEventListener('change', function (e) { if (e.target.type === 'checkbox') { st.pilih[e.target.value] = e.target.checked; fokus = semua.filter(function (s) { return s.NISN === e.target.value; })[0]; gambarPrev(); } });
      $('#kDaftar', ctx.el).addEventListener('mouseover', function (e) { var l = e.target.closest('[data-n]'); if (!l) return; var s = semua.filter(function (x) { return x.NISN === l.getAttribute('data-n'); })[0]; if (s !== fokus) { fokus = s; $('#kPrev', ctx.el).innerHTML = htmlKartu(s, opsi()); } });
      $('#kWarna', ctx.el).addEventListener('input', function () { st.warna = this.value; gambarPrev(); });
      $$('[data-warna]', ctx.el).forEach(function (b) { b.addEventListener('click', function () { st.warna = b.getAttribute('data-warna'); $('#kWarna', ctx.el).value = st.warna; gambarPrev(); }); });
      $('#kJudul', ctx.el).addEventListener('input', debounce(function () { st.judul = this.value || 'KARTU PELAJAR'; gambarPrev(); }, 150));
      $('#kAlamat', ctx.el).addEventListener('change', function () { st.alamat = this.checked; gambarPrev(); });
      var btn = $('#kCetak', ctx.el);
      if (btn) btn.addEventListener('click', function () { UI.tombolMuat(btn, cetakKartu(dipilih(), opsi())).catch(UI.galat); });
    });
  }
});

/* cetak: pastikan semua gambar termuat (foto Drive gagal → ambil sebagai data URL), lalu dialog cetak */
function cetakKartu(list, o) {
  if (!list.length) return Promise.resolve();
  var ids = list.map(function (s) { return s.IDFoto; }).filter(Boolean), gagal = [];
  UI.toast('Menyiapkan ' + list.length + ' kartu…', '', 2000);
  return Promise.all(ids.map(function (id) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(); }; i.onerror = function () { gagal.push(id); ok(); }; i.src = urlDrive(id, 300); setTimeout(ok, 8000); }); }))
    .then(function () {
      o.fotoData = {};
      var potong = []; for (var i = 0; i < gagal.length; i += 40) potong.push(gagal.slice(i, i + 40));
      return potong.reduce(function (p, bag) { return p.then(function () { return Q('berkas.dataUrl', { ids: bag }).then(function (m) { Object.assign(o.fotoData, m); }); }); }, Promise.resolve());
    }).then(function () {
      var halaman = []; for (var i = 0; i < list.length; i += 10) halaman.push(list.slice(i, i + 10));
      var area = $('#area-cetak');
      area.innerHTML = halaman.map(function (h) { return htmlLembar(h, o); }).join('');
      document.title = 'Kartu Pelajar ' + (list.length === 1 ? list[0].NamaLengkap : list.length + ' siswa');
      return jeda(350).then(function () { window.print(); });
    });
}

/* satu lembar A4 berisi maks. 10 kartu (dipakai cetak, tata letak, dan pratinjau layar penuh) */
function htmlLembar(list, o) { return '<div class="lembar-kp">' + list.map(function (s) { return '<div class="sel">' + htmlKartu(s, o) + '</div>'; }).join('') + '</div>'; }
function a4Skala(isi, lebarPx) {
  var sk = lebarPx / 793.7;
  return '<div class="a4-skala" style="width:' + Math.round(lebarPx) + 'px;height:' + Math.round(1122.5 * sk) + 'px"><div class="a4" style="transform:scale(' + sk.toFixed(4) + ')">' + isi + '</div></div>';
}
/* pratinjau cetak layar penuh: semua lembar persis seperti hasil "Cetak Kartu Sekarang" */
function pratinjauPenuh(list, o, bisaCetak, mulai) {
  var halaman = []; for (var i = 0; i < list.length; i += 10) halaman.push(list.slice(i, i + 10));
  var el = document.createElement('div'), zoom = 'pas';
  el.className = 'pv-penuh'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pratinjau cetak kartu');
  el.innerHTML = '<div class="pv-bar"><b>' + ikon('print', 's') + ' Pratinjau Cetak Kartu</b><small>' + list.length + ' kartu · ' + halaman.length + ' lembar A4 · 85,6 × 53,98 mm</small><span class="dorong"></span>' +
    '<div class="seg" style="background:#2C3445;border-color:#3A4256"><button data-z="pas" class="on">Pas layar</button><button data-z="100">100%</button></div>' +
    (bisaCetak ? '<button class="btn utama" data-pv="cetak">' + ikon('print', 's') + ' Cetak Kartu Sekarang</button>' : '') + '<button class="btn" data-pv="tutup">' + ikon('close', 's') + ' Tutup</button></div><div class="pv-isi"></div>';
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  var isi = $('.pv-isi', el);
  var gambar = function () {
    var lebar = zoom === '100' ? 793.7 : Math.min(900, window.innerWidth - 40);
    isi.innerHTML = halaman.map(function (h, i) { return '<div class="pv-hal" id="pvH' + i + '">' + a4Skala(htmlLembar(h, o), lebar).replace('cursor: zoom-in', '') + '<span>Lembar ' + (i + 1) + ' dari ' + halaman.length + '</span></div>'; }).join('');
  };
  gambar();
  if (mulai) { var t = $('#pvH' + mulai, el); if (t) t.scrollIntoView(); }
  var ubahUkuran = debounce(function () { if (zoom === 'pas') gambar(); }, 150);
  var tutup = function () { el.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc_); window.removeEventListener('resize', ubahUkuran); };
  var esc_ = function (e) { if (e.key === 'Escape') tutup(); };
  document.addEventListener('keydown', esc_); window.addEventListener('resize', ubahUkuran);
  el.addEventListener('click', function (e) {
    var z = e.target.closest('[data-z]'); if (z) { zoom = z.getAttribute('data-z'); $$('[data-z]', el).forEach(function (b) { b.classList.toggle('on', b === z); }); gambar(); return; }
    var b = e.target.closest('[data-pv]'); if (!b) return;
    if (b.getAttribute('data-pv') === 'tutup') return tutup();
    UI.tombolMuat(b, cetakKartu(list, o)).then(tutup, UI.galat);
  });
}
