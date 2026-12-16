/* =====================================================================
 * shell.js — Layar masuk (Google / Email+PIN / darurat), kerangka aplikasi
 *            (sidebar, header, navigasi bawah HP), tema gelap, dan alur boot
 * ===================================================================== */
'use strict';
var MUTIARA = [
  ['Ing ngarsa sung tuladha, ing madya mangun karsa, tut wuri handayani.', 'Ki Hajar Dewantara'],
  ['Pendidikan adalah senjata paling ampuh untuk mengubah dunia.', 'Nelson Mandela'],
  ['Disiplin adalah jembatan antara cita-cita dan pencapaian.', 'Jim Rohn'],
  ['Setiap anak adalah bintang yang menunggu saatnya bersinar.', 'Pepatah pendidikan'],
  ['Hadir tepat waktu adalah bentuk hormat pada ilmu dan guru.', 'Pepatah sekolah'],
  ['Belajar tanpa berpikir itu tidaklah berguna, tapi berpikir tanpa belajar itu sangatlah berbahaya.', 'Ir. Soekarno'],
  ['Kebiasaan kecil yang dilakukan setiap hari akan membentuk masa depan yang besar.', 'Pepatah pendidikan'],
  ['Guru yang baik menyalakan lilin, bukan sekadar mengisi bejana.', 'Pepatah pendidikan']
];
var Shell = {
  config: null,
  init: function () {
    try { var tema = localStorage.getItem('siabsen_tema'); if (tema) document.documentElement.setAttribute('data-tema', tema); } catch (e) { }
    API.hangatkan('buka');
    if (Sesi.muatLokal()) {
      var bootLama = Sesi.bootTersimpan();
      if (bootLama) {                                    // F5 tanpa menunggu: gambar dari boot tersimpan, segarkan diam-diam
        Sesi.terapkanBoot(bootLama); Data.pulihkanSesi(); Data.isi('auth.boot', {}, bootLama);
        Shell.gambar(); Router.tampilkan();
        API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
          if (hashData(b) !== hashData(bootLama)) { Sesi.terapkanBoot(b); Data.isi('auth.boot', {}, b); Shell.gambarMenu(); }
        }).catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
        Shell.setelahMasuk();
        return;
      }
      Shell.layarMemuat();
      Sesi.muatBoot().then(function () { Shell.gambar(); Router.tampilkan(); Shell.setelahMasuk(); }, function (er) {
        if (er.code === 'AUTH_REQUIRED') return;
        Shell.layarMasuk(er.message);
      });
      return;
    }
    Shell.layarMasuk();
  },
  layarMemuat: function () { document.getElementById('akar').innerHTML = '<div class="masuk"><div class="masuk-kartu"><div class="sk" style="height:56px;width:56px;margin:auto;border-radius:14px"></div><div class="sk" style="height:24px"></div><div class="sk" style="height:42px"></div></div></div>'; },

  /* ---------- layar masuk ---------- */
  layarMasuk: function (pesanGalat) {
    var pr = {}; try { pr = JSON.parse(localStorage.getItem('siabsen_profil') || '{}'); } catch (e) { }
    var darurat = /darurat/.test(location.hash);
    var akar = document.getElementById('akar');
    akar.innerHTML = '<div class="masuk">' +
      '<svg class="deko" style="left:4%;top:6%"><use href="#i-school"/></svg><svg class="deko" style="right:6%;top:8%"><use href="#i-qr_code_scanner"/></svg>' +
      '<svg class="deko" style="left:6%;bottom:10%"><use href="#i-menu_book"/></svg><svg class="deko" style="right:8%;bottom:8%"><use href="#i-badge"/></svg>' +
      '<div class="masuk-kartu" id="kartuMasuk">' +
      '<div class="masuk-logo"><span class="lg" id="lgDinas">' + (pr.IDLogoDinas ? imgDrive(pr.IDLogoDinas, 120, 'Logo dinas') : ikon('account_balance', 'l')) + '</span><span class="sep"></span><span class="lg" id="lgSek">' + (pr.IDLogoSekolah ? imgDrive(pr.IDLogoSekolah, 120, 'Logo sekolah') : ikon('qr_code_scanner', 'l')) + '</span></div>' +
      '<div><h1>SIABSEN</h1></div><p class="sub" id="namaSek">Sistem Absensi Siswa ' + esc(pr.NamaSekolah || 'SD Negeri Pondok Kelor') + '</p>' +
      '<div id="wadahMasuk"></div>' +
      '<div class="kaki">' + ikon('verified', 's') + ' Khusus Guru, Wali Kelas &amp; Operator Sekolah</div>' +
      '</div><div class="hak">© ' + new Date().getFullYear() + ' ' + esc(pr.NamaSekolah || 'SD Negeri Pondok Kelor') + '. Hak Cipta Dilindungi.</div></div>';
    Shell.formMasuk(darurat);
    if (pesanGalat) UI.toast(pesanGalat, 'err');
    // konfigurasi publik (nama sekolah, logo, Client ID Google)
    API.panggil('auth.config', {}, { diam: true }).then(function (c) {
      Shell.config = c;
      $('#namaSek') && ($('#namaSek').textContent = 'Sistem Absensi Siswa ' + c.sekolah);
      if (c.idLogo && $('#lgSek')) $('#lgSek').innerHTML = imgDrive(c.idLogo, 120, 'Logo sekolah');
      if (c.idLogoDinas && $('#lgDinas')) $('#lgDinas').innerHTML = imgDrive(c.idLogoDinas, 120, 'Logo dinas');
      try { localStorage.setItem('siabsen_profil', JSON.stringify({ NamaSekolah: c.sekolah, IDLogoSekolah: c.idLogo, IDLogoDinas: c.idLogoDinas })); } catch (e) { }
      if (c.googleClientId && !darurat) Shell.tombolGoogle(c.googleClientId);
    }).catch(function (er) { if (er.code === 'KONFIG') UI.toast(er.message, 'err', 8000); });
  },
  formMasuk: function (darurat) {
    var w = $('#wadahMasuk'); if (!w) return;
    if (darurat) {
      w.innerHTML = '<form id="fMasuk" autocomplete="on"><div class="catatan warn">' + ikon('key') + '<span>Akses darurat Admin. Kata sandi dicetak di Log eksekusi saat setup.</span></div>' +
        '<div class="fld"><label for="mUser">Nama pengguna</label><input id="mUser" name="user" value="darurat" autocomplete="username" required></div>' +
        '<div class="fld"><label for="mPass">Kata sandi darurat</label><input id="mPass" name="pass" type="password" autocomplete="current-password" required></div>' +
        '<button class="btn utama besar" type="submit">' + ikon('lock_open') + ' Masuk</button><a href="#" id="lnkBiasa" class="kecil" style="text-align:center">← Kembali ke login biasa</a></form>';
    } else {
      w.innerHTML = '<div id="gWadah"></div><div class="pisah" id="gPisah" hidden>atau masuk dengan email &amp; PIN</div>' +
        '<form id="fMasuk" autocomplete="on"><div class="fld"><label for="mEmail">Email</label><input id="mEmail" name="email" type="email" inputmode="email" autocomplete="username" placeholder="nama@gmail.com" required></div>' +
        '<div class="fld"><label for="mPin">PIN (6 angka)</label><input id="mPin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" placeholder="••••••" required></div>' +
        '<button class="btn utama besar" type="submit">' + ikon('lock_open') + ' Masuk</button></form>';
      try { var em = localStorage.getItem('siabsen_email'); if (em) { $('#mEmail').value = em; } } catch (e) { }
    }
    $('#fMasuk').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = UI.dataForm(this), btn = $('button[type=submit]', this);
      var p = darurat ? { metode: 'darurat', user: d.user, pass: d.pass } : { metode: 'pin', email: d.email, pin: d.pin };
      if (!darurat) try { localStorage.setItem('siabsen_email', d.email); } catch (x) { }
      UI.tombolMuat(btn, Sesi.masuk(p)).then(Shell.sesudahLogin, function (er) { UI.galat(er); });
    });
    var lb = $('#lnkBiasa'); if (lb) lb.addEventListener('click', function (e) { e.preventDefault(); history.replaceState(null, '', location.pathname); Shell.formMasuk(false); if (Shell.config && Shell.config.googleClientId) Shell.tombolGoogle(Shell.config.googleClientId); });
  },
  tombolGoogle: function (cid) {
    var w = $('#gWadah'); if (!w) return;
    w.innerHTML = '<button class="btn-google" id="btnG" type="button"><svg class="ik l"><use href="#i-google"/></svg> Masuk dengan Akun Google</button>';
    $('#gPisah').hidden = false;
    muatSkrip('https://accounts.google.com/gsi/client').then(function () {
      google.accounts.id.initialize({ client_id: cid, callback: function (r) {
        UI.tombolMuat($('#btnG'), Sesi.masuk({ metode: 'google', idToken: r.credential })).then(Shell.sesudahLogin, function (er) {
          if (er.code === 'NOT_REGISTERED') return Shell.belumTerdaftar(er.fields && er.fields.email);
          UI.galat(er);
        });
      }, ux_mode: 'popup', auto_select: false });
      var div = document.createElement('div'); div.style.display = 'flex'; div.style.justifyContent = 'center';
      w.innerHTML = ''; w.appendChild(div);
      google.accounts.id.renderButton(div, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: Math.min(360, w.clientWidth || 320), locale: 'id' });
    }).catch(function () { w.innerHTML = ''; $('#gPisah').hidden = true; });
  },
  belumTerdaftar: function (email) {
    $('#wadahMasuk').innerHTML = '<div class="belum-daftar"><span class="ikw">' + ikon('warning', 'l') + '</span><b>Email Anda belum terdaftar. Hubungi Operator Sekolah.</b><span class="badge polos">' + ikon('mail', 's') + ' ' + esc(email || '') + '</span>' +
      '<button class="btn" id="btnGanti" style="width:100%">' + ikon('swap_horiz') + ' Ganti Akun</button></div>';
    $('#btnGanti').addEventListener('click', function () { try { google.accounts.id.disableAutoSelect(); } catch (e) { } Shell.layarMasuk(); });
  },
  sesudahLogin: function () {
    history.replaceState(null, '', location.pathname + '#/' + Router.halamanAwal());
    Shell.gambar(); Router.tampilkan(); Shell.setelahMasuk();
    UI.toast('Selamat datang, ' + Sesi.me.nama, 'ok');
    if (Sesi.boot && !Sesi.boot.darurat && !Sesi.boot.adaPin) setTimeout(function () { Shell.gantiPin(true); }, 800);
  },
  setelahMasuk: function () {
    var menu = (Sesi.boot && Sesi.boot.menu) || [];
    Data.prefetch(menu.reduce(function (a, m) { var d = Router.hal[m.id]; return d && d.muat ? a.concat(d.muat({})) : a; }, []));
    Shell.pantau();
  },

  /* ---------- kerangka aplikasi ---------- */
  gambar: function () {
    var akar = document.getElementById('akar'), me = Sesi.me, pr = (Sesi.boot && Sesi.boot.profil) || {}, mut = MUTIARA[new Date().getDate() % MUTIARA.length];
    akar.innerHTML = '<div class="app"><aside class="side" id="side" aria-label="Menu utama">' +
      '<div class="brand"><span class="lg">' + (pr.IDLogoSekolah ? imgDrive(pr.IDLogoSekolah, 120, 'Logo') : ikon('qr_code_scanner', 'l')) + '</span><div><b>SIABSEN</b><small>' + esc(pr.NamaSekolah) + '</small></div></div>' +
      '<nav class="nav" id="nav"></nav>' +
      '<div class="motivasi"><small>Semangat Pagi</small>' + esc(mut[0].length > 70 ? 'Disiplin Hari Ini, Sukses Esok Hari' : mut[0]) + '</div>' +
      '<div class="bawah"><button data-pasang hidden onclick="Pwa.pasang()">' + ikon('install_mobile') + ' Pasang Aplikasi</button>' +
      '<button onclick="Shell.tema()">' + ikon('dark_mode') + ' Mode Gelap / Terang</button>' +
      '<button onclick="Shell.keluar()">' + ikon('logout') + ' Keluar</button></div></aside><div class="tirai" id="tirai" onclick="Shell.tutupLaci()"></div>' +
      '<div class="konten"><header class="atas"><button class="ibtn menu-btn" onclick="Shell.bukaLaci()" aria-label="Buka menu">' + ikon('menu') + '</button>' +
      '<div class="judul"><h1 id="jdlHal">Dashboard</h1><small id="subHal"></small></div>' +
      '<form class="cari-g" id="cariG" role="search"><svg class="ik s"><use href="#i-search"/></svg><input placeholder="Cari siswa atau NISN…" aria-label="Cari siswa" id="cariGInp"></form>' +
      '<span class="pil-online" id="pilOnline"><span class="tx">Online</span></span>' +
      '<button class="ibtn" id="btnNotif" aria-label="Pemberitahuan" onclick="Shell.panelNotif()">' + ikon('notifications') + '<span class="titik" id="titikNotif" hidden></span></button>' +
      '<button class="profil-btn" onclick="Shell.menuProfil()"><span class="avatar">' + esc(inisial(me.nama)) + '</span><span class="tx"><b>Halo, ' + esc(me.nama.split(' ').slice(0, 2).join(' ')) + '</b><small>' + esc(me.peran + (me.kelas ? ' ' + me.kelas : '')) + '</small></span></button></header>' +
      '<main id="isi" tabindex="-1"></main>' +
      '<footer class="kaki-app"><b>© ' + new Date().getFullYear() + ' ' + esc(pr.NamaSekolah) + '. Hak Cipta Dilindungi.</b><span>' + esc([pr.Website, pr.Telepon, pr.Alamat].filter(Boolean).join(' • ')) + '</span></footer></div>' +
      '<nav class="bnav" id="bnav" aria-label="Navigasi bawah"></nav></div>';
    Shell.gambarMenu();
    $('#cariG').addEventListener('submit', function (e) { e.preventDefault(); var v = $('#cariGInp').value.trim(); if (!v) return; HST.siswa = Object.assign(HST.siswa || {}, { cari: v, hal: 1 }); Router.ke(Sesi.akses('siswa') ? 'siswa' : 'rekap', {}); if (Router.aktif === 'siswa') Router.tampilkan(); });
    Status.gambar();
    if (Pwa.prompt) $$('[data-pasang]').forEach(function (b) { b.hidden = false; });
  },
  gambarMenu: function () {
    var menu = (Sesi.boot && Sesi.boot.menu) || [], nav = $('#nav'), bnav = $('#bnav'); if (!nav) return;
    nav.innerHTML = menu.map(function (m) { return '<a href="#/' + m.id + '" data-m="' + m.id + '">' + ikon(m.ikon) + '<span>' + esc(m.label) + '</span></a>'; }).join('');
    var ada = function (id) { return menu.some(function (m) { return m.id === id; }); };
    var bawah = [['dashboard', 'home', 'Beranda'], ['siswa', 'groups', 'Siswa'], ['scan', 'qr_code_scanner', 'Scan'], ['rekap', 'assessment', 'Rekap']].filter(function (b) { return ada(b[0]); });
    bnav.innerHTML = bawah.map(function (b) { return '<a href="#/' + b[0] + '" data-m="' + b[0] + '" class="' + (b[0] === 'scan' ? 'scan' : '') + '">' + (b[0] === 'scan' ? '<span>' + ikon(b[1], 'l') + '</span>' : ikon(b[1])) + b[2] + '</a>'; }).join('') +
      '<a href="#" onclick="Shell.bukaLaci();return false">' + ikon('more_horiz') + 'Lainnya</a>';
    bnav.style.gridTemplateColumns = 'repeat(' + (bawah.length + 1) + ',1fr)';
    if (Router.aktif) Shell.tandaiMenu(Router.aktif, Router.hal[Router.aktif]);
  },
  tandaiMenu: function (id, def) {
    $$('[data-m]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-m') === id); });
    var m = ((Sesi.boot && Sesi.boot.menu) || []).filter(function (x) { return x.id === id; })[0];
    var j = $('#jdlHal'); if (j) j.textContent = (def && def.judul) || (m && m.label) || 'SIABSEN';
    var s = $('#subHal'); if (s) s.textContent = tglPanjang(hariIni(), true) + ' • Tahun Ajaran ' + ((Sesi.boot && Sesi.boot.profil.TahunAjaran) || tahunAjaran());
    document.title = ((def && def.judul) || 'SIABSEN') + ' · SIABSEN';
  },
  bukaLaci: function () { $('#side').classList.add('buka'); $('#tirai').classList.add('buka'); },
  tutupLaci: function () { var s = $('#side'); if (s) { s.classList.remove('buka'); $('#tirai').classList.remove('buka'); } },
  tema: function () {
    var gelap = document.documentElement.getAttribute('data-tema') !== 'gelap';
    if (gelap) document.documentElement.setAttribute('data-tema', 'gelap'); else document.documentElement.removeAttribute('data-tema');
    try { localStorage.setItem('siabsen_tema', gelap ? 'gelap' : ''); } catch (e) { }
    var m = $('meta[name=theme-color]'); if (m) m.content = gelap ? '#0B1326' : '#1E4FD8';
    if (Router.aktif) Router.tampilkan({ diam: true });
  },
  keluar: function () { UI.konfirmasi('Keluar dari SIABSEN?', 'Anda perlu masuk kembali untuk memakai aplikasi.', { ya: 'Keluar' }).then(function (ya) { if (ya) Sesi.keluar(); }); },
  menuProfil: function () {
    var me = Sesi.me;
    var m = UI.modal({ judul: 'Akun Saya', isi: '<div class="baris"><span class="avatar l">' + esc(inisial(me.nama)) + '</span><div><b style="font-size:16px">' + esc(me.nama) + '</b><div class="muted">' + esc(me.email) + '</div><span class="badge polos tint-biru">' + esc(me.peran + (me.kelas ? ' · Kelas ' + me.kelas : '')) + '</span></div></div>' +
      '<div class="grid" style="gap:8px">' + (me.darurat ? '' : '<button class="btn" data-g="pin">' + ikon('key') + ' Ganti PIN</button>') +
      '<button class="btn" data-g="tema">' + ikon('dark_mode') + ' Mode Gelap / Terang</button><button class="btn" data-g="pasang">' + ikon('install_mobile') + ' Pasang di HP</button>' +
      '<button class="btn merah" data-g="keluar">' + ikon('logout') + ' Keluar</button></div><p class="kecil muted" style="margin:0">SIABSEN v' + VERSI_APP + (API.versiServer ? ' · server v' + API.versiServer : '') + (API.lastMs ? ' · respons terakhir ' + API.lastMs + ' ms' : '') + '</p>', kaki: false });
    m.el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-g]'); if (!b) return; var g = b.getAttribute('data-g'); m.tutup();
      if (g === 'pin') Shell.gantiPin(); else if (g === 'tema') Shell.tema(); else if (g === 'pasang') Pwa.pasang(); else if (g === 'keluar') Sesi.keluar();
    });
  },
  gantiPin: function (wajib) {
    var punya = Sesi.boot && Sesi.boot.adaPin;
    var m = UI.modal({ judul: wajib ? 'Buat PIN Anda' : 'Ganti PIN', isi: (wajib ? '<div class="catatan">' + ikon('info') + '<span>Buat PIN 6 angka agar Anda juga bisa masuk tanpa akun Google.</span></div>' : '') +
      '<form id="fPin" class="grid" style="gap:12px">' + (punya ? '<div class="fld"><label>PIN lama</label><input name="lama" type="password" inputmode="numeric" maxlength="6" required></div>' : '') +
      '<div class="fld"><label>PIN baru (6 angka)</label><input name="baru" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></div>' +
      '<div class="fld"><label>Ulangi PIN baru</label><input name="ulang" type="password" inputmode="numeric" maxlength="6" required></div></form>',
      kaki: '<button class="btn" data-tutup>Nanti</button><button class="btn utama" id="sPin">' + ikon('save') + ' Simpan PIN</button>' });
    $('#sPin', m.el).addEventListener('click', function () {
      var f = $('#fPin', m.el), d = UI.dataForm(f);
      if (d.baru !== d.ulang) return UI.galat({ message: 'Ulangi PIN tidak sama.', fields: { ulang: 'Tidak sama' } }, f);
      UI.tombolMuat(this, T('auth.gantiPin', d, { tanpaEpoch: true })).then(function () { if (Sesi.boot) Sesi.boot.adaPin = true; m.tutup(); UI.toast('PIN tersimpan', 'ok'); }, function (er) { UI.galat(er, f); });
    });
  },
  panelNotif: function () {
    var antre = window.AntreScan ? AntreScan.daftar() : [];
    var isi = '<div class="grid" style="gap:10px">' +
      (antre.length ? '<div class="catatan warn">' + ikon('sync') + '<span><b>' + antre.length + ' scan menunggu sinkron.</b> Akan terkirim otomatis saat koneksi kembali.</span></div>' : '<div class="catatan ok">' + ikon('cloud_done') + '<span>Semua data scan sudah tersinkron ke server.</span></div>') +
      (API.versiServer && API.versiServer !== VERSI_APP ? '<div class="catatan">' + ikon('info') + '<span>Versi server ' + esc(API.versiServer) + ' berbeda dengan aplikasi ' + VERSI_APP + '. Muat ulang halaman (Ctrl+Shift+R).</span></div>' : '') +
      '<div class="kecil muted">Batas masuk hari ini: <b>' + esc(Sesi.setel('BatasMasuk')) + ' WIB</b>' + (Sesi.setel('NOTIF_WA_AKTIF') === 'YA' ? ' · Notifikasi WA otomatis <b>aktif</b>' : '') + '</div></div>';
    UI.modal({ judul: 'Pemberitahuan', isi: isi, kaki: '<button class="btn utama" data-tutup>Tutup</button>' });
  },
  /* polling adaptif ringan: hanya saat tab terlihat */
  pantau: function () {
    if (Shell._pantau) return; Shell._pantau = true;
    var aktif = Date.now();
    ['click', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { aktif = Date.now(); }, { passive: true }); });
    var tik = function () {
      var jeda = Date.now() - aktif > 120000 ? 180000 : 60000;
      setTimeout(function () {
        if (Sesi.me && document.visibilityState === 'visible') {
          var t = $('#titikNotif'); if (t) t.hidden = !(window.AntreScan && AntreScan.daftar().length);
          if (Router.aktif === 'dashboard' || Router.aktif === 'scan') { var d = Router.hal[Router.aktif]; (d.muat ? d.muat({}) : []).forEach(function (x) { Q(x[0], x[1], { ttl: 0 }); }); }
        }
        tik();
      }, jeda);
    };
    tik();
  }
};
document.addEventListener('DOMContentLoaded', function () { Shell.init(); });
