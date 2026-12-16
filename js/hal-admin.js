/* hal-admin.js — Pengaturan (umum, template WA, pengguna & PIN, login Google, log), WhatsApp & CRM
 * (Fonnte, matriks kejadian, antrean, blast, kontak), Backup/Restore/Reset, dan Migrasi dari spreadsheet lama */
'use strict';
function tabBar(ctx, daftar) {
  ctx.st.tab = ctx.st.tab || daftar[0][0];
  return '<div class="tabs">' + daftar.map(function (t) { return '<button data-aksi="tab" data-t="' + t[0] + '" class="' + (ctx.st.tab === t[0] ? 'on' : '') + '">' + ikon(t[2], 's') + ' ' + t[1] + '</button>'; }).join('') + '</div>';
}
function pasangTab(ctx) { ctx.aksi('tab', function (b) { ctx.st.tab = b.getAttribute('data-t'); Router.tampilkan({ diam: true }); }); }

/* =================== PENGATURAN =================== */
var TAB_SET = [['umum', 'Umum & Jam Masuk', 'schedule'], ['template', 'Template Pesan WA', 'chat'], ['pengguna', 'Pengguna & Hak Akses', 'manage_accounts'], ['google', 'Login Google', 'key'], ['log', 'Log Aktivitas', 'history']];
Router.daftar('pengaturan', {
  judul: 'Pengaturan', kerangka: 'tabel', tanpaSegarDiam: true,
  muat: function () { var t = (HST.pengaturan || {}).tab || 'umum'; return t === 'pengguna' ? [['pengguna.list', {}]] : t === 'log' ? [['log.list', {}]] : [['pengaturan.ambil', {}]]; },
  render: function (ctx) {
    var tab = ctx.st.tab || 'umum';
    var muat = tab === 'pengguna' ? Q('pengguna.list', {}) : tab === 'log' ? Q('log.list', {}) : Q('pengaturan.ambil', {});
    return muat.then(function (d) {
      if (ctx.basi()) return;
      var isi = tab === 'umum' ? setUmum(d) : tab === 'template' ? setTemplate(d) : tab === 'pengguna' ? setPengguna(d) : tab === 'google' ? setGoogle(d) : setLog(d);
      ctx.el.innerHTML = tabBar(ctx, TAB_SET) + isi;
      pasangTab(ctx);
      if (tab === 'umum' || tab === 'template') pasangSimpanSetelan(ctx, d);
      if (tab === 'pengguna') pasangPengguna(ctx, d);
      if (tab === 'google') pasangGoogle(ctx);
    });
  }
});
function nilaiSet(d, k) { return d.pengaturan[k] ? d.pengaturan[k].nilai : ''; }
function setUmum(d) {
  var hari = nilaiSet(d, 'HariSekolah').split(',');
  return '<section class="kartu"><form id="fSet" class="grid g3" style="gap:14px">' +
    '<div class="fld"><label>Batas Jam Masuk (WIB)</label><input type="time" name="BatasMasuk" value="' + esc(nilaiSet(d, 'BatasMasuk')) + '"><span class="bantu">Scan ≤ batas = Hadir, sesudahnya = Terlambat</span></div>' +
    '<div class="fld"><label>Scan dibuka mulai</label><input type="time" name="JamBukaScan" value="' + esc(nilaiSet(d, 'JamBukaScan')) + '"></div>' +
    '<div class="fld"><label>Scan ditutup pukul</label><input type="time" name="JamTutupScan" value="' + esc(nilaiSet(d, 'JamTutupScan')) + '"></div>' +
    '<div class="fld" style="grid-column:1/-1"><span class="lbl">Hari sekolah</span><div class="baris">' + ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map(function (h, i) { return '<label class="cek"><input type="checkbox" data-hari="' + (i + 1) + '"' + (hari.indexOf(String(i + 1)) > -1 ? ' checked' : '') + '> ' + h + '</label>'; }).join('') + '</div></div>' +
    '<div class="fld"><label>Jeda Kirim Semua WA (detik)</label><input type="number" min="3" max="60" name="JedaKirimWA" value="' + esc(nilaiSet(d, 'JedaKirimWA')) + '"></div>' +
    '<div class="fld"><label>Warna kop kartu</label><input type="color" name="WarnaKop" value="' + esc(nilaiSet(d, 'WarnaKop')) + '" style="height:40px;padding:2px"></div>' +
    '<div class="fld"><label>Judul kartu</label><input name="JudulKartu" value="' + esc(nilaiSet(d, 'JudulKartu')) + '"></div>' +
    '<div class="fld" style="grid-column:1/-1"><label>Wallpaper halaman masuk · opacity <b id="wpNilai">' + esc(nilaiSet(d, 'WallpaperOpacity') || '35') + '%</b></label><div class="baris" style="align-items:center;gap:16px">' +
    '<input type="range" name="WallpaperOpacity" min="0" max="100" step="5" value="' + esc(nilaiSet(d, 'WallpaperOpacity') || '35') + '" style="flex:1;min-width:200px;accent-color:var(--primary)">' +
    '<div class="wp-pratinjau"><img id="wpPrev" src="./img/wallpaper-login.svg?v=1.1.0" alt="Pratinjau wallpaper" style="opacity:' + ((+nilaiSet(d, 'WallpaperOpacity') || 0) / 100) + '"><span></span></div></div><span class="bantu">Hanya tampil di halaman masuk. 0 = tanpa wallpaper.</span></div>' +
    '<div class="fld"><label>Alamat di kartu</label><select name="TampilAlamatKartu"><option' + (nilaiSet(d, 'TampilAlamatKartu') === 'YA' ? ' selected' : '') + '>YA</option><option' + (nilaiSet(d, 'TampilAlamatKartu') === 'TIDAK' ? ' selected' : '') + '>TIDAK</option></select></div>' +
    '</form><div class="baris" style="margin-top:16px"><button class="btn utama" data-aksi="simpanSet">' + ikon('save') + ' Simpan Pengaturan</button></div></section>' +
    '<section class="kartu"><div class="kartu-h"><h3>' + ikon('database') + ' Sistem</h3></div><div class="info-sek"><div><span>Versi aplikasi</span><b>' + esc(d.sistem.versi) + '</b></div>' +
    '<div><span>Database Google Sheets</span><b>' + (d.sistem.spreadsheetUrl ? '<a target="_blank" rel="noopener" href="' + esc(d.sistem.spreadsheetUrl) + '">Buka spreadsheet ↗</a>' : '-') + '</b></div>' +
    '<div><span>Folder Google Drive</span><b>' + (d.sistem.folderUrl ? '<a target="_blank" rel="noopener" href="' + esc(d.sistem.folderUrl) + '">Buka folder ↗</a>' : '-') + '</b></div>' +
    '<div><span>Penghangat cache</span><b>' + (d.sistem.keepWarm === 'off' ? 'Mati' : 'Aktif (jam 05–17)') + '</b></div></div>' +
    '<p class="kecil muted">Mengedit data langsung di Google Sheets? Perubahan terlihat ≤ 1 jam, atau jalankan fungsi <code>bersihkanCache</code> di editor Apps Script.</p></section>';
}
function setTemplate(d) {
  var bantu = '{wali} {nama} {kelas} {nisn} {status} {hari} {tanggal} {jam} {jam_teks} {keterangan} {ket_teks} {sekolah}';
  return '<section class="kartu"><form id="fSet" class="grid g2" style="gap:16px"><div class="fld"><label>Template pesan harian</label><textarea name="TemplatePesanWA" rows="9">' + esc(nilaiSet(d, 'TemplatePesanWA')) + '</textarea><span class="bantu">Penanda: ' + esc(bantu) + '</span></div>' +
    '<div class="fld"><label>Pratinjau</label><div class="kode" id="tPrev" style="min-height:190px"></div></div>' +
    '<div class="fld"><label>Template pesan bulanan</label><textarea name="TemplatePesanBulanan" rows="8">' + esc(nilaiSet(d, 'TemplatePesanBulanan')) + '</textarea><span class="bantu">Penanda: {wali} {nama} {kelas} {bulan} {hadir} {terlambat} {sakit} {izin} {tugas} {alpa} {persen} {sekolah}</span></div>' +
    '<div class="fld"><label>Pratinjau</label><div class="kode" id="tPrev2" style="min-height:170px"></div></div></form><div class="baris" style="margin-top:12px"><button class="btn utama" data-aksi="simpanSet">' + ikon('save') + ' Simpan Template</button></div></section>';
}
function pasangSimpanSetelan(ctx, d) {
  var f = $('#fSet', ctx.el);
  var prev = function () {
    var a = $('[name=TemplatePesanWA]', f); if (!a) return;
    var contoh = { wali: 'Bapak Fauzi', nama: 'Ahmad Fauzan', kelas: '4A', nisn: '0148291034', status: 'Terlambat', ket: 'Lewat 07:15 WIB', jam: '07:22:10' };
    var pr = Sesi.boot.profil, v = varsPesan(contoh);
    $('#tPrev', ctx.el).textContent = isiTemplate(a.value, v);
    $('#tPrev2', ctx.el).textContent = isiTemplate($('[name=TemplatePesanBulanan]', f).value, { wali: 'Bapak Fauzi', nama: 'Ahmad Fauzan', kelas: '4A', bulan: namaBulan(bulanIni()), hadir: 18, terlambat: 2, sakit: 1, izin: 0, tugas: 1, alpa: 0, persen: 95.5, sekolah: pr.NamaSekolah });
  };
  prev(); f.addEventListener('input', debounce(prev, 150));
  var wpIn = $('[name=WallpaperOpacity]', f);
  if (wpIn) wpIn.addEventListener('input', function () { $('#wpNilai', ctx.el).textContent = this.value + '%'; $('#wpPrev', ctx.el).style.opacity = this.value / 100; });
  ctx.aksi('simpanSet', function (b) {
    var data = UI.dataForm(f);
    var hari = $$('[data-hari]', f); if (hari.length) data.HariSekolah = hari.filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-hari'); }).join(',');
    UI.tombolMuat(b, T('pengaturan.simpan', { data: data }, { sesudah: [['auth.boot', {}], ['pengaturan.ambil', {}]], lengkap: true })).then(function (res) {
      var boot = res.sesudah && res.sesudah[0]; if (boot && boot.ok) Sesi.terapkanBoot(boot.data);
      if (data.WallpaperOpacity !== undefined) Shell.terapkanWp(data.WallpaperOpacity);
      UI.toast('Pengaturan tersimpan', 'ok'); Router.tampilkan({ diam: true });
    }, function (er) { UI.galat(er, f); });
  });
}
function setPengguna(list) {
  return '<section class="kartu p0"><div class="kartu-h" style="padding:18px 20px 0"><div><h3>Pengguna Aplikasi</h3><small>Peran dikenali dari email. Guru hanya melihat kelas binaannya.</small></div><button class="btn utama" data-aksi="tambahU">' + ikon('person_add') + ' Tambah Pengguna</button></div>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Kelas Binaan</th><th>PIN</th><th>Login Terakhir</th><th class="r">Aksi</th></tr></thead><tbody>' +
    (list.length ? list.map(function (u) {
      return '<tr' + (u.Aktif === 'TIDAK' ? ' style="opacity:.5"' : '') + '><td class="nama">' + esc(u.Nama) + (u.Aktif === 'TIDAK' ? ' <span class="badge polos">Nonaktif</span>' : '') + '</td><td>' + esc(u.Email) + '</td><td><span class="badge polos ' + (u.Peran === 'Admin' ? 'tint-biru' : u.Peran === 'Kepala Sekolah' ? 'tint-ungu' : 'tint-hijau') + '">' + esc(u.Peran) + '</span></td><td>' + esc(u.Kelas_Binaan || (u.Peran === 'Guru' ? 'Semua' : '-')) + '</td>' +
        '<td>' + (u.adaPin ? '<span class="badge st-Hadir">Ada</span>' : '<span class="badge st-Belum-Absen">Belum</span>') + '</td><td class="kecil muted">' + esc(u.LoginTerakhir || '-') + '</td><td class="r" style="white-space:nowrap"><button class="btn kecil" data-aksi="editU" data-e="' + esc(u.Email) + '">' + ikon('edit', 's') + '</button> <button class="btn kecil hantu" style="color:var(--alpa-t)" data-aksi="hapusU" data-e="' + esc(u.Email) + '">' + ikon('delete', 's') + '</button></td></tr>';
    }).join('') : '<tr><td colspan="7">' + UI.kosong('Belum ada pengguna.', 'group_add') + '</td></tr>') + '</tbody></table></div></section>' +
    '<div class="catatan">' + ikon('info') + '<span>Pengguna bisa masuk dengan <b>Akun Google</b> (bila Client ID diisi) atau <b>email + PIN 6 angka</b> yang Anda buat di sini. Mengubah peran/kelas atau menonaktifkan pengguna langsung mengakhiri sesi login mereka.</span></div>';
}
function pasangPengguna(ctx, list) {
  var form = function (u) {
    var baru = !u; u = u || { Peran: 'Guru', Aktif: 'YA' };
    var kelas = (Sesi.boot.kelas || []).map(function (k) { return k.kelas; });
    var m = UI.modal({ judul: baru ? 'Tambah Pengguna' : 'Edit Pengguna', isi: '<form id="fU" class="grid g2" style="gap:12px" autocomplete="off">' +
      '<div class="fld" style="grid-column:1/-1"><label>Email (akun Google)</label><input name="Email" type="email" value="' + esc(u.Email) + '" required></div>' +
      '<div class="fld" style="grid-column:1/-1"><label>Nama</label><input name="Nama" value="' + esc(u.Nama) + '" required></div>' +
      '<div class="fld"><label>Peran</label><select name="Peran">' + ['Admin', 'Kepala Sekolah', 'Guru'].map(function (p) { return '<option' + (u.Peran === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label>Kelas binaan (guru)</label><input name="Kelas_Binaan" value="' + esc(u.Kelas_Binaan) + '" list="dlK" placeholder="4A atau 4A,4B"><datalist id="dlK">' + kelas.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</datalist><span class="bantu">Kosong = semua kelas</span></div>' +
      '<div class="fld"><label>' + (baru || !u.adaPin ? 'PIN (6 angka)' : 'PIN baru (kosongkan bila tetap)') + '</label><input name="PIN" inputmode="numeric" maxlength="6" placeholder="' + (baru ? '123456' : '••••••') + '"></div>' +
      '<div class="fld"><label>Status</label><select name="Aktif"><option value="YA"' + (u.Aktif !== 'TIDAK' ? ' selected' : '') + '>Aktif</option><option value="TIDAK"' + (u.Aktif === 'TIDAK' ? ' selected' : '') + '>Nonaktif</option></select></div></form>',
      kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="sU">' + ikon('save') + ' Simpan</button>' });
    $('#sU', m.el).addEventListener('click', function () {
      var f = $('#fU', m.el), d = UI.dataForm(f);
      UI.tombolMuat(this, T('pengguna.simpan', { data: d, baru: baru, lamaEmail: u.Email || '' }, { sesudah: [['pengguna.list', {}]] })).then(function () { m.tutup(); UI.toast('Pengguna tersimpan' + (d.PIN ? '. Beritahukan PIN kepada ' + d.Nama + '.' : ''), 'ok', 4000); Router.tampilkan({ diam: true }); }, function (er) { UI.galat(er, f); });
    });
  };
  ctx.aksi('tambahU', function () { form(null); });
  ctx.aksi('editU', function (b) { form(list.filter(function (u) { return u.Email === b.getAttribute('data-e'); })[0]); });
  ctx.aksi('hapusU', function (b) {
    var e = b.getAttribute('data-e');
    UI.konfirmasi('Hapus pengguna?', '<b>' + esc(e) + '</b> tidak akan bisa masuk lagi.', { bahaya: true, ya: 'Hapus' }).then(function (ya) { if (ya) T('pengguna.hapus', { Email: e }, { sesudah: [['pengguna.list', {}]] }).then(function () { UI.toast('Pengguna dihapus', 'ok'); Router.tampilkan({ diam: true }); }, UI.galat); });
  });
}
function setGoogle(d) {
  var g = d.rahasia.GOOGLE_CLIENT_ID;
  return '<section class="kartu"><div class="kartu-h"><div><h3>Login dengan Akun Google</h3><small>Opsional. Tanpa Client ID, pengguna masuk dengan email + PIN.</small></div>' + (g.ada ? '<span class="badge st-Hadir">Aktif</span>' : '<span class="badge st-Belum-Absen">Belum aktif</span>') + '</div>' +
    '<ol style="margin:0 0 14px;padding-left:20px;display:grid;gap:4px"><li>Buka Google Cloud Console → Google Auth Platform → Clients → Create client (Web application).</li><li>Pada <b>Authorized JavaScript origins</b> isi alamat situs ini: <code>' + esc(location.origin) + '</code> <button class="btn kecil hantu" data-aksi="salinOrigin">' + ikon('content_copy', 's') + '</button></li><li>Salin Client ID lalu tempel di bawah.</li></ol>' +
    '<form id="fG" class="baris"><div class="fld" style="flex:1;min-width:260px"><label>Client ID</label><input name="GOOGLE_CLIENT_ID" value="' + esc(g.nilai || '') + '" placeholder="1234567890-xxxx.apps.googleusercontent.com"></div></form>' +
    '<div class="baris" style="margin-top:12px"><button class="btn utama" data-aksi="simpanG">' + ikon('save') + ' Simpan Client ID</button>' + (g.ada ? '<button class="btn hantu" data-aksi="hapusG">Nonaktifkan</button>' : '') + '</div></section>';
}
function pasangGoogle(ctx) {
  ctx.aksi('salinOrigin', function () { salin(location.origin); });
  var simpan = function (b, v) { UI.tombolMuat(b, T('rahasia.simpan', { data: { GOOGLE_CLIENT_ID: v } }, { sesudah: [['pengaturan.ambil', {}]] })).then(function () { UI.toast('Tersimpan. Tombol Google muncul di layar masuk.', 'ok'); Router.tampilkan({ diam: true }); }, function (er) { UI.galat(er, $('#fG', ctx.el)); }); };
  ctx.aksi('simpanG', function (b) { simpan(b, $('[name=GOOGLE_CLIENT_ID]', ctx.el).value.trim()); });
  ctx.aksi('hapusG', function (b) { simpan(b, '__HAPUS__'); });
}
function setLog(list) {
  return '<section class="kartu p0"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead><tbody>' +
    (list.length ? list.map(function (l) { return '<tr><td class="kecil num" style="white-space:nowrap">' + esc(l.w) + '</td><td class="kecil">' + esc(l.u) + '</td><td><span class="badge polos">' + esc(l.a) + '</span></td><td class="kecil muted" style="max-width:420px">' + esc(l.d) + '</td></tr>'; }).join('') : '<tr><td colspan="4">' + UI.kosong('Belum ada aktivitas.', 'history') + '</td></tr>') + '</tbody></table></div></section>';
}

/* =================== WHATSAPP & CRM =================== */
var TAB_WA = [['atur', 'Pengaturan WA', 'settings'], ['antrean', 'Antrean Pesan', 'schedule'], ['blast', 'Blast WA', 'campaign'], ['kontak', 'Kontak CRM', 'contacts']];
Router.daftar('wa', {
  judul: 'WhatsApp & CRM', kerangka: 'tabel', tanpaSegarDiam: true,
  muat: function () { return (HST.wa || {}).tab === 'kontak' ? [['crm.list', {}]] : [['notif.info', {}]]; },
  render: function (ctx) {
    var tab = ctx.st.tab || 'atur';
    return (tab === 'kontak' ? Q('crm.list', {}) : Q('notif.info', {})).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = tabBar(ctx, TAB_WA) + (tab === 'atur' ? waAtur(d) : tab === 'antrean' ? waAntrean(d, ctx) : tab === 'blast' ? waBlast(d) : waKontak(d, ctx));
      pasangTab(ctx);
      if (tab === 'atur') pasangWaAtur(ctx, d);
      if (tab === 'antrean') pasangWaAntrean(ctx, d);
      if (tab === 'blast') pasangWaBlast(ctx, d);
      if (tab === 'kontak') pasangWaKontak(ctx, d);
    });
  }
});
function waAtur(d) {
  return '<div class="grid g2"><section class="kartu"><div class="kartu-h"><div><h3>' + ikon('bolt') + ' WA Gateway Fonnte</h3><small>Notifikasi otomatis ke orang tua tanpa membuka WhatsApp satu per satu</small></div>' + (d.aktif && d.token.ada ? '<span class="badge st-Hadir">Aktif</span>' : '<span class="badge st-Belum-Absen">Mati</span>') + '</div>' +
    '<div class="fld"><label>Token Fonnte</label><input id="wToken" type="password" autocomplete="off" placeholder="' + (d.token.ada ? esc(d.token.samar) + ' (tersimpan — isi untuk mengganti)' : 'Tempel token dari fonnte.com → Device') + '"><span class="bantu">Disimpan di Script Properties server, tidak pernah dikirim balik ke peramban.</span></div>' +
    '<div class="baris" style="margin-top:10px"><button class="btn utama" data-aksi="simpanToken">' + ikon('key') + ' Simpan Token</button>' + (d.token.ada ? '<button class="btn hantu" data-aksi="hapusToken">Hapus token</button>' : '') + '</div>' +
    '<hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><label class="cek" style="font-size:15px"><input type="checkbox" id="wAktif"' + (d.aktif ? ' checked' : '') + '> Kirim notifikasi WA otomatis saat absensi dicatat</label>' +
    '<div class="tumpuk" style="gap:8px;margin-top:12px"><span class="lbl">Kejadian yang dikirim:</span>' + Object.keys(d.matriks).map(function (k) { return '<label class="cek" style="font-weight:500"><input type="checkbox" data-ev="' + k + '"' + (d.matriks[k].wa ? ' checked' : '') + '> ' + esc(d.matriks[k].label) + '</label>'; }).join('') + '</div>' +
    '<div class="baris" style="margin-top:14px"><button class="btn utama" data-aksi="simpanMatriks">' + ikon('save') + ' Simpan Saklar</button></div></section>' +
    '<section class="tumpuk"><div class="kartu"><div class="kartu-h"><h3>Uji Kirim</h3></div><div class="baris"><input class="inp" id="wTes" placeholder="Nomor WA Anda, mis. 0812…" inputmode="tel" style="flex:1"><button class="btn hijau" data-aksi="tes">' + ikon('send') + ' Kirim Tes</button></div></div>' +
    '<div class="kartu"><div class="kartu-h"><h3>Ringkasan Antrean</h3></div><div class="grid g2" style="gap:10px">' + [['Antri', 'tint-oranye'], ['Terkirim', 'tint-hijau'], ['Gagal', 'tint-merah'], ['Batal', '']].map(function (x) { return '<div class="kartu kpi" style="padding:12px"><span class="lb">' + x[0] + '</span><b style="font-size:22px">' + (d.hitung[x[0]] || 0) + '</b></div>'; }).join('') + '</div></div>' +
    '<div class="catatan">' + ikon('info') + '<span>Tanpa Fonnte pun, tombol <b>Kirim WA</b> di Rekap tetap bisa dipakai (membuka WhatsApp di perangkat Anda). Template pesan diatur di menu Pengaturan.</span></div></section></div>';
}
function pasangWaAtur(ctx, d) {
  var segar = function () { Router.tampilkan({ diam: true }); };
  ctx.aksi('simpanToken', function (b) { var v = $('#wToken', ctx.el).value.trim(); if (!v) return UI.toast('Isi token terlebih dahulu.', 'warn'); UI.tombolMuat(b, T('rahasia.simpan', { data: { FONNTE_TOKEN: v } }, { sesudah: [['notif.info', {}]] })).then(function () { UI.toast('Token tersimpan', 'ok'); segar(); }, UI.galat); });
  ctx.aksi('hapusToken', function (b) { UI.tombolMuat(b, T('rahasia.simpan', { data: { FONNTE_TOKEN: '__HAPUS__' } }, { sesudah: [['notif.info', {}]] })).then(segar, UI.galat); });
  ctx.aksi('simpanMatriks', function (b) {
    var m = {}; $$('[data-ev]', ctx.el).forEach(function (x) { m[x.getAttribute('data-ev')] = x.checked; });
    UI.tombolMuat(b, T('notif.atur', { aktif: $('#wAktif', ctx.el).checked, matriks: m }, { sesudah: [['notif.info', {}], ['auth.boot', {}]], lengkap: true })).then(function (res) { var bt = res.sesudah && res.sesudah[1]; if (bt && bt.ok) Sesi.terapkanBoot(bt.data); UI.toast('Saklar notifikasi tersimpan', 'ok'); segar(); }, UI.galat);
  });
  ctx.aksi('tes', function (b) { UI.tombolMuat(b, T('notif.tes', { nomor: $('#wTes', ctx.el).value }, { tanpaEpoch: true })).then(function (r) { UI.toast(r.pesan, 'ok'); }, UI.galat); });
}
function waAntrean(d, ctx) {
  var f = ctx.st.fAnt || '', l = d.antrean.filter(function (r) { return !f || r.status === f; });
  return '<section class="kartu p0"><div class="kartu-h" style="padding:16px 20px 0"><div class="baris">' + ['', 'Antri', 'Terkirim', 'Gagal', 'Batal'].map(function (s) { return '<button class="chip' + (f === s ? ' on' : '') + '" data-aksi="fAnt" data-s="' + s + '">' + (s || 'Semua') + ' (' + (s ? d.hitung[s] || 0 : d.antrean.length) + ')</button>'; }).join('') + '</div>' +
    '<div class="baris"><button class="btn kecil" data-aksi="kuras">' + ikon('send', 's') + ' Kirim sekarang</button><button class="btn kecil" data-aksi="ulang">' + ikon('refresh', 's') + ' Ulangi yang gagal</button><button class="btn kecil hantu" data-aksi="batalAnt">Batalkan antrean</button></div></div>' +
    '<div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Dibuat</th><th>Tujuan</th><th>Kejadian</th><th>Pesan</th><th>Status</th><th>Respon</th></tr></thead><tbody>' +
    (l.length ? l.map(function (r) { return '<tr><td class="kecil num" style="white-space:nowrap">' + esc(r.dibuat) + '</td><td><b>' + esc(r.nama) + '</b><br><small class="muted">' + esc(waTampil(r.tujuan)) + '</small></td><td><span class="badge polos">' + esc(r.event) + '</span></td><td class="kecil" style="max-width:320px;white-space:pre-line">' + esc(String(r.pesan).slice(0, 160)) + '</td><td><span class="badge ' + (r.status === 'Terkirim' ? 'st-Hadir' : r.status === 'Gagal' ? 'st-Alpa' : r.status === 'Antri' ? 'st-Terlambat' : 'st-Belum-Absen') + '">' + esc(r.status) + '</span></td><td class="kecil muted">' + esc(r.respon || '') + '</td></tr>'; }).join('') : '<tr><td colspan="6">' + UI.kosong('Antrean kosong.', 'mail') + '</td></tr>') + '</tbody></table></div></section>';
}
function pasangWaAntrean(ctx) {
  var segar = function () { Q('notif.info', {}, { paksa: true }).then(function () { Router.tampilkan({ diam: true }); }); };
  ctx.aksi('fAnt', function (b) { ctx.st.fAnt = b.getAttribute('data-s'); Router.tampilkan({ diam: true }); });
  ctx.aksi('kuras', function (b) { UI.tombolMuat(b, T('notif.kuras', {})).then(function (r) { UI.toast(r.sibuk ? 'Pengiriman sedang berjalan…' : r.pesan || ((r.berhasil || 0) + ' pesan terkirim'), 'ok'); segar(); }, UI.galat); });
  ctx.aksi('ulang', function (b) { UI.tombolMuat(b, T('notif.ubahStatus', { ke: 'ulang', semuaGagal: true })).then(function (r) { UI.toast(r.jumlah + ' pesan diantrekan ulang', 'ok'); segar(); }, UI.galat); });
  ctx.aksi('batalAnt', function (b) { UI.konfirmasi('Batalkan antrean?', 'Semua pesan berstatus Antri akan dibatalkan.', { bahaya: true }).then(function (ya) { if (ya) UI.tombolMuat(b, T('notif.ubahStatus', { ke: 'batal', semuaGagal: true })).then(function (r) { UI.toast(r.jumlah + ' pesan dibatalkan', 'ok'); segar(); }, UI.galat); }); });
}
function waBlast(d) {
  var kelas = (Sesi.boot.kelas || []).map(function (k) { return k.kelas; });
  return '<div class="grid g-7-5"><section class="kartu"><div class="kartu-h"><div><h3>' + ikon('campaign') + ' Buat Blast WA</h3><small>Dikirim bertahap per batch dengan jeda acak (anti-blokir). Kontak opt-out & nomor tidak terdaftar dilewati.</small></div></div>' +
    '<form id="fBlast" class="grid" style="gap:12px"><div class="fld"><label>Judul</label><input name="judul" placeholder="Pengumuman libur semester"></div>' +
    '<div class="fld"><label>Isi pesan</label><textarea name="pesan" rows="6" placeholder="Assalamu\'alaikum {nama}, …"></textarea><span class="bantu">Penanda: {nama} (orang tua), {siswa} (nama & kelas anak), {sekolah}</span></div>' +
    '<div class="fld"><span class="lbl">Sasaran kelas (kosong = semua)</span><div class="baris">' + kelas.map(function (k) { return '<label class="cek" style="font-weight:500"><input type="checkbox" data-kls="' + esc(k) + '"> ' + esc(k) + '</label>'; }).join('') + '</div></div>' +
    '<div class="grid g3" style="gap:12px"><div class="fld"><label>Tag kontak (opsional)</label><input name="tag" placeholder="komite"></div><div class="fld"><label>Ukuran batch / menit</label><select name="ukuranBatch">' + [10, 20, 50].map(function (n) { return '<option' + (String(n) === String(d.batch) ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div>' +
    '<div class="fld"><label>Jeda antarpesan (detik)</label><input type="number" name="jeda" min="2" max="15" value="' + esc(d.jeda) + '"></div></div></form>' +
    '<div class="baris" style="margin-top:12px"><button class="btn hijau" data-aksi="blast">' + ikon('send') + ' Mulai Blast</button></div></section>' +
    '<section class="kartu"><div class="kartu-h"><h3>Riwayat Blast</h3></div>' + (d.blast.length ? d.blast.map(function (b) { var p = b.total ? Math.round((b.terkirim + b.gagal) / b.total * 100) : 0; return '<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="baris jarak"><b>' + esc(b.judul) + '</b><span class="badge ' + (b.status === 'Selesai' ? 'st-Hadir' : b.status === 'Berjalan' ? 'st-Terlambat' : 'st-Belum-Absen') + '">' + esc(b.status) + '</span></div><div class="kecil muted">' + esc(b.tanggal) + ' · ' + b.terkirim + ' terkirim, ' + b.gagal + ' gagal dari ' + b.total + '</div><div class="prog" style="margin-top:6px"><i style="width:' + p + '%"></i></div>' + (b.status === 'Berjalan' ? '<button class="btn kecil hantu" data-aksi="stopBlast" data-id="' + esc(b.id) + '" style="margin-top:6px">' + ikon('stop', 's') + ' Hentikan</button>' : '') + '</div>'; }).join('') : UI.kosong('Belum ada blast.', 'campaign')) + '</section></div>';
}
function pasangWaBlast(ctx) {
  ctx.aksi('blast', function (b) {
    var f = $('#fBlast', ctx.el), d = UI.dataForm(f);
    d.sasaran = { kelas: $$('[data-kls]', f).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-kls'); }), tag: d.tag };
    UI.konfirmasi('Mulai blast?', 'Pesan akan dikirim bertahap oleh server. Pastikan isi pesan sudah benar.', { ya: 'Mulai' }).then(function (ya) {
      if (ya) UI.tombolMuat(b, T('blast.buat', d, { sesudah: [['notif.info', {}]] })).then(function (r) { UI.toast(r.total + ' pesan diantrekan · selesai ±' + r.perkiraanMenit + ' menit', 'ok', 5000); Router.tampilkan({ diam: true }); }, function (er) { UI.galat(er, f); });
    });
  });
  ctx.aksi('stopBlast', function (b) { UI.tombolMuat(b, T('blast.hentikan', { id: b.getAttribute('data-id') }, { sesudah: [['notif.info', {}]] })).then(function () { Router.tampilkan({ diam: true }); }, UI.galat); });
}
function waKontak(list, ctx) {
  var st = ctx.st, q = (st.qK || '').toLowerCase(), fs = st.fK || '';
  var l = list.filter(function (k) { return (!q || (k.nama + ' ' + k.info + ' ' + k.wa + ' ' + k.tag).toLowerCase().indexOf(q) > -1) && (!fs || (fs === 'optout' ? k.optOut : k.statusWA === fs)); });
  return '<section class="kartu"><div class="baris"><div class="cari"><svg class="ik s"><use href="#i-search"/></svg><input id="kQ" placeholder="Cari nama, anak, nomor, tag…" value="' + esc(st.qK || '') + '"></div>' +
    '<select class="inp" id="kF" style="width:auto"><option value="">Semua status</option>' + ['Terdaftar', 'Tidak Terdaftar', 'Belum dicek'].map(function (s) { return '<option' + (fs === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '<option value="optout"' + (fs === 'optout' ? ' selected' : '') + '>Opt-out</option></select>' +
    '<span class="dorong"></span><button class="btn" data-aksi="sync">' + ikon('sync') + ' Sinkron dari Data Siswa</button><button class="btn" data-aksi="cekWA">' + ikon('verified') + ' Cek Nomor WA</button></div></section>' +
    '<section class="kartu p0"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kontak</th><th>Anak</th><th>Tag</th><th>Status WA</th><th>Pesan</th><th class="r">Aksi</th></tr></thead><tbody>' +
    (l.length ? l.slice(0, 300).map(function (k) { return '<tr' + (k.optOut ? ' style="opacity:.55"' : '') + '><td><b>' + esc(k.nama) + '</b><br><small class="muted num">' + esc(waTampil(k.wa)) + '</small>' + (k.optOut ? ' <span class="badge polos tint-merah">Opt-out</span>' : '') + '</td><td class="kecil" style="max-width:260px">' + esc(k.info) + '</td><td>' + (k.tag ? String(k.tag).split(/[,;]\s*/).map(function (t) { return '<span class="badge polos">' + ikon('sell', 's') + esc(t) + '</span>'; }).join(' ') : '<span class="muted">-</span>') + '</td>' +
      '<td><span class="badge ' + (k.statusWA === 'Terdaftar' ? 'st-Hadir' : k.statusWA === 'Tidak Terdaftar' ? 'st-Alpa' : 'st-Belum-Absen') + '">' + esc(k.statusWA) + '</span></td><td class="num">' + k.jumlah + '</td><td class="r" style="white-space:nowrap"><a class="btn kecil garis-hijau" target="_blank" rel="noopener" href="https://wa.me/' + esc(k.wa) + '">' + ikon('chat', 's') + '</a> <button class="btn kecil" data-aksi="editK" data-id="' + esc(k.id) + '">' + ikon('edit', 's') + '</button></td></tr>'; }).join('') : '<tr><td colspan="6">' + UI.kosong(list.length ? 'Tidak ada kontak yang cocok.' : 'Belum ada kontak. Klik "Sinkron dari Data Siswa".', 'contacts') + '</td></tr>') + '</tbody></table></div>' +
    '<div class="halaman"><span>' + l.length + ' kontak' + (l.length > 300 ? ' (300 pertama ditampilkan)' : '') + '</span></div></section>';
}
function pasangWaKontak(ctx, list) {
  var segar = function () { Router.tampilkan({ diam: true }); };
  $('#kQ', ctx.el).addEventListener('input', debounce(function () { ctx.st.qK = this.value; segar(); setTimeout(function () { var i = $('#kQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 30); }, 300));
  $('#kF', ctx.el).addEventListener('change', function () { ctx.st.fK = this.value; segar(); });
  ctx.aksi('sync', function (b) { UI.tombolMuat(b, T('crm.sync', {}, { sesudah: [['crm.list', {}]] })).then(function (r) { UI.toast(r.tambah + ' kontak baru, ' + r.ubah + ' diperbarui', 'ok'); segar(); }, UI.galat); });
  ctx.aksi('cekWA', function (b) { UI.tombolMuat(b, T('crm.cekWA', {}, { sesudah: [['crm.list', {}]] })).then(function (r) { UI.toast(r.dicek + ' nomor dicek' + (r.sisa ? ', ' + r.sisa + ' tersisa (klik lagi)' : ''), 'ok'); segar(); }, UI.galat); });
  ctx.aksi('editK', function (b) {
    var k = list.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
    var m = UI.modal({ judul: k.nama, lebar: true, isi: '<div class="grid g2" style="gap:16px;align-items:start"><form id="fK" class="grid" style="gap:12px"><div class="fld"><label>Nama kontak</label><input name="nama" value="' + esc(k.nama) + '"></div><div class="fld"><label>Tag (pisahkan koma)</label><input name="tag" value="' + esc(k.tag) + '" placeholder="komite, paguyuban"></div>' +
      '<div class="fld"><label>Catatan</label><textarea name="catatan" rows="3">' + esc(k.catatan) + '</textarea></div><label class="cek"><input type="checkbox" name="optOut"' + (k.optOut ? ' checked' : '') + '> Opt-out (tidak menerima blast)</label></form>' +
      '<div><div class="kartu-h"><h3>Riwayat Interaksi</h3></div><div id="kInt">' + UI.sk(60) + '</div><form id="fInt" class="baris" style="margin-top:10px"><select class="inp" name="kanal" style="width:auto"><option>Telepon</option><option>WA</option><option>Kunjungan</option><option>Rapat</option></select><input class="inp" name="ringkasan" placeholder="Ringkasan interaksi" style="flex:1"><button class="btn" type="submit">' + ikon('add', 's') + '</button></form></div></div>',
      kaki: '<button class="btn" data-tutup>Tutup</button><button class="btn utama" id="sK">' + ikon('save') + ' Simpan</button>' });
    var muatInt = function () { Q('crm.interaksi', { id: k.id }, { ttl: 0 }).then(function (l) { $('#kInt', m.el).innerHTML = l.length ? '<div class="riwayat">' + l.map(function (x) { return '<div class="it"><div class="tx"><b>' + esc(x.ringkasan) + '</b><small>' + esc(x.kanal + ' · ' + x.arah + ' · ' + x.tanggal + ' · ' + x.oleh) + '</small></div></div>'; }).join('') + '</div>' : UI.kosong('Belum ada interaksi.', 'history'); }); };
    muatInt();
    $('#fInt', m.el).addEventListener('submit', function (e) { e.preventDefault(); var d = UI.dataForm(this), f = this; T('crm.catatInteraksi', { id: k.id, kanal: d.kanal, ringkasan: d.ringkasan }).then(function () { f.reset(); muatInt(); }, UI.galat); });
    $('#sK', m.el).addEventListener('click', function () { var d = UI.dataForm($('#fK', m.el)); d.id = k.id; UI.tombolMuat(this, T('crm.simpan', d, { sesudah: [['crm.list', {}]] })).then(function () { m.tutup(); UI.toast('Kontak tersimpan', 'ok'); segar(); }, UI.galat); });
  });
}

/* =================== BACKUP, RESTORE, RESET, MIGRASI =================== */
Router.daftar('backup', {
  judul: 'Backup & Reset Data', kerangka: 'tabel', tanpaSegarDiam: true,
  muat: function () { return [['backup.info', {}]]; },
  render: function (ctx) {
    return Q('backup.info', {}).then(function (d) {
      if (ctx.basi()) return;
      ctx.el.innerHTML = '<p class="muted" style="margin:0">Kelola pencadangan database Google Sheets, pemulihan arsip JSON, migrasi dari spreadsheet lama, atau pengaturan ulang sistem SIABSEN.</p>' +
        '<div class="grid g2"><section class="kartu"><div class="kartu-h"><div><h3>' + ikon('download') + ' Backup Data</h3><small>Salinan lengkap profil, siswa, pengguna, pengaturan, dan seluruh riwayat absensi dalam satu berkas .json</small></div></div>' +
        '<div class="terkunci" style="margin-bottom:12px">' + ikon('schedule', 's') + ' Terakhir backup: <b>' + esc(d.terakhir || 'belum pernah') + '</b></div>' +
        '<div class="baris" style="margin-bottom:14px">' + [[d.profil, 'Profil'], [d.siswa, 'Siswa'], [d.pengguna, 'Pengguna'], [d.absensi, 'Riwayat Absensi (' + d.bulan + ' bulan)']].map(function (x) { return '<span class="badge st-Hadir">' + angka(x[0]) + ' ' + x[1] + '</span>'; }).join('') + '</div>' +
        '<button class="btn utama besar" data-aksi="unduh" style="width:100%">' + ikon('download') + ' Download File Backup</button>' +
        (d.otomatis.length ? '<div style="margin-top:16px"><span class="lbl">Backup otomatis di Google Drive</span><div class="riwayat" style="margin-top:6px">' + d.otomatis.map(function (f) { return '<div class="it"><div class="tx"><b>' + esc(f.nama) + '</b><small>' + esc(f.waktu) + ' · ' + Math.round(f.ukuran / 1024) + ' KB</small></div><button class="btn kecil" data-aksi="ambilDrive" data-id="' + esc(f.id) + '" data-nama="' + esc(f.nama) + '">' + ikon('download', 's') + '</button></div>'; }).join('') + '</div></div>' : '') + '</section>' +
        '<section class="kartu"><div class="kartu-h"><div><h3>' + ikon('restore') + ' Restore Data</h3><small>Pulihkan database dari berkas backup .json</small></div></div>' +
        '<div class="drop" id="bDrop">' + ikon('upload_file', 'xl') + '<b>Seret & lepas file backup .json di sini</b><span class="kecil">atau klik untuk memilih file</span><input type="file" accept=".json,application/json" id="bFile" hidden></div><div id="bPrev" style="margin-top:12px"></div></section></div>' +
        '<section class="kartu"><div class="kartu-h"><div><h3>' + ikon('swap_horiz') + ' Migrasi dari Spreadsheet Lama</h3><small>Salin data SIABSEN versi lama (atau spreadsheet siswa) tanpa mengubah spreadsheet sumber. Aman diulang (delta-sync).</small></div></div>' +
        '<div class="baris"><div class="fld" style="flex:1;min-width:260px"><label>ID atau tautan spreadsheet lama</label><input class="inp" id="mSumber" placeholder="https://docs.google.com/spreadsheets/d/…"></div>' +
        '<div class="fld"><span class="lbl">Data</span><div class="baris">' + ['Siswa', 'Absensi', 'Pengguna', 'Profil'].map(function (t) { return '<label class="cek" style="font-weight:500"><input type="checkbox" data-mt="' + t + '"' + (t === 'Siswa' || t === 'Absensi' ? ' checked' : '') + '> ' + t + '</label>'; }).join('') + '</div></div></div>' +
        '<div class="baris" style="margin-top:12px"><button class="btn" data-aksi="pindai">' + ikon('travel_explore') + ' Pindai (uji coba)</button><button class="btn utama" data-aksi="migrasi" disabled id="mJalan">' + ikon('sync') + ' Jalankan Migrasi</button></div><div id="mHasil" style="margin-top:12px"></div></section>' +
        '<section class="kartu zona-bahaya"><div class="kartu-h"><div><h3 style="color:var(--alpa-t)">' + ikon('warning') + ' Zona Berbahaya</h3><small>Menghapus data secara permanen. Sistem otomatis membuat backup di Google Drive terlebih dahulu.</small></div></div>' +
        '<div class="baris" style="margin-bottom:12px">' + [['siswa', 'Data siswa', true], ['absensi', 'Riwayat absensi', true], ['profil', 'Profil sekolah', false], ['notif', 'Antrean WA & CRM', false]].map(function (x) { return '<label class="cek"><input type="checkbox" data-rs="' + x[0] + '"' + (x[2] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '</div>' +
        '<p class="kecil muted" style="margin:0 0 12px">Akun pengguna dan pengaturan tidak ikut dihapus, agar Anda tetap bisa masuk.</p><button class="btn merah" data-aksi="reset">' + ikon('delete_forever') + ' Reset Database</button></section>';
      pasangBackup(ctx);
    });
  }
});
function pasangBackup(ctx) {
  var el = ctx.el, segar = function () { Q('backup.info', {}, { paksa: true }).then(function () { Router.tampilkan({ diam: true }); }); };
  var simpanJson = function (data, nama) { unduhBerkas(JSON.stringify(data), nama, 'application/json'); };
  ctx.aksi('unduh', function (b) { UI.tombolMuat(b, T('backup.unduh', {}, { tanpaEpoch: true, batasMs: 120000 })).then(function (data) { simpanJson(data, 'backup-siabsen-' + hariIni() + '.json'); UI.toast('Backup diunduh', 'ok'); segar(); }, UI.galat); });
  ctx.aksi('ambilDrive', function (b) { UI.tombolMuat(b, T('backup.ambilDrive', { id: b.getAttribute('data-id') }, { tanpaEpoch: true, batasMs: 120000 })).then(function (data) { simpanJson(data, b.getAttribute('data-nama')); }, UI.galat); });
  var drop = $('#bDrop', el), inp = $('#bFile', el), data = null;
  drop.addEventListener('click', function () { inp.click(); });
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('on'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('on'); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('on'); if (e.dataTransfer.files[0]) baca(e.dataTransfer.files[0]); });
  inp.addEventListener('change', function () { if (this.files[0]) baca(this.files[0]); this.value = ''; });
  function baca(f) {
    var rd = new FileReader();
    rd.onload = function () {
      try { data = JSON.parse(rd.result); if (!data.tabel || !data.tabel.Siswa) throw new Error('Berkas bukan backup SIABSEN.'); }
      catch (er) { $('#bPrev', el).innerHTML = '<div class="catatan bahaya">' + ikon('error') + '<span>' + esc(er.message) + '</span></div>'; return; }
      var t = data.tabel, abs = 0, bln = 0; Object.keys(t).forEach(function (k) { if (k.indexOf('Absensi_') === 0) { abs += t[k].length; bln++; } });
      $('#bPrev', el).innerHTML = '<div class="catatan">' + ikon('description') + '<span><b>' + esc(f.name) + '</b><br>' + (t.Profil || []).length + ' profil, ' + t.Siswa.length + ' siswa, ' + (t.Pengguna || []).length + ' pengguna, ' + abs + ' absensi (' + bln + ' bulan) • dibuat ' + esc(data.dibuat || '-') + '</span></div>' +
        '<label class="cek" style="margin:10px 0"><input type="checkbox" id="bPengguna"> Pulihkan juga daftar pengguna</label><div class="catatan warn">' + ikon('warning') + '<span>Data saat ini akan ditimpa untuk tabel yang ada di berkas. Backup otomatis dibuat lebih dulu.</span></div>' +
        '<div class="prog" style="margin:12px 0" hidden id="bProg"><i style="width:0"></i></div><button class="btn utama" id="bJalan" style="margin-top:10px">' + ikon('restore') + ' Pulihkan Data</button>';
      $('#bJalan', el).addEventListener('click', function () {
        var btn = this;
        UI.konfirmasi('Pulihkan dari backup?', 'Tabel yang ada di berkas akan <b>ditimpa</b>. Lanjutkan?', { bahaya: true, ya: 'Pulihkan', ketik: 'PULIHKAN' }).then(function (ya) {
          if (!ya) return;
          var tabel = Object.keys(t).filter(function (k) { return k !== 'Pengguna' || $('#bPengguna', el).checked; }), tugas = [];
          tabel.forEach(function (k) { var rows = t[k]; if (!rows.length) { tugas.push([k, [], 0]); return; } for (var i = 0, b = 0; i < rows.length; i += 2000, b++) tugas.push([k, rows.slice(i, i + 2000), b]); });
          var prog = $('#bProg', el); prog.hidden = false; var n = 0, sudahBackup = false;
          UI.tombolMuat(btn, tugas.reduce(function (p, tg) {
            return p.then(function () { return T('backup.pulihkan', { tabel: tg[0], rows: tg[1], bagian: tg[2], termasukPengguna: true, sudahBackup: sudahBackup }, { batasMs: 180000 }).then(function () { sudahBackup = true; n++; $('i', prog).style.width = (n / tugas.length * 100) + '%'; }); });
          }, Promise.resolve())).then(function () { UI.toast('Data berhasil dipulihkan', 'ok'); Data.hapusSemua(); Sesi.muatBoot().then(function () { Shell.gambar(); Router.tampilkan(); }); }, UI.galat);
        });
      });
    };
    rd.readAsText(f);
  }
  var tabelM = function () { return $$('[data-mt]', el).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-mt'); }); };
  var lapM = function (r) { return '<div class="tbl-wrap" style="border:1px solid var(--line);border-radius:12px"><table class="tbl"><thead><tr><th>Data</th><th>Sheet sumber</th><th class="r">Baris</th><th class="r">Tambah</th><th class="r">Perbarui</th><th class="r">Lewati</th><th class="r">Gagal</th></tr></thead><tbody>' + Object.keys(r).map(function (k) { var x = r[k]; return '<tr><td><b>' + k + '</b></td><td class="kecil">' + esc(x.sheet) + '</td><td class="r num">' + x.sumber + '</td><td class="r num" style="color:var(--hadir-t)">' + x.tambah + '</td><td class="r num">' + x.ubah + '</td><td class="r num muted">' + x.lewat + '</td><td class="r num" style="color:var(--alpa-t)">' + x.gagal + '</td></tr>'; }).join('') + '</tbody></table></div>'; };
  ctx.aksi('pindai', function (b) {
    UI.tombolMuat(b, T('migrasi.pindai', { sumber: $('#mSumber', el).value, tabel: tabelM() }, { tanpaEpoch: true, batasMs: 300000 })).then(function (r) {
      $('#mHasil', el).innerHTML = '<div class="catatan">' + ikon('info') + '<span>Uji coba pada <b>' + esc(r.nama) + '</b> — belum ada data yang ditulis. Catatan absensi yang sudah ada di aplikasi tidak ditimpa.</span></div>' + lapM(r.rencana);
      $('#mJalan', el).disabled = false;
    }, UI.galat);
  });
  ctx.aksi('migrasi', function (b) {
    UI.konfirmasi('Jalankan migrasi?', 'Data dari spreadsheet lama akan ditambahkan ke aplikasi ini. Spreadsheet lama tidak diubah.', { ya: 'Jalankan' }).then(function (ya) {
      if (ya) UI.tombolMuat(b, T('migrasi.jalankan', { sumber: $('#mSumber', el).value, tabel: tabelM() }, { batasMs: 360000 })).then(function (r) { $('#mHasil', el).innerHTML = '<div class="catatan ok">' + ikon('check_circle') + '<span>Migrasi dari <b>' + esc(r.nama) + '</b> selesai. Jalankan lagi sesaat sebelum pindah penuh untuk menangkap data terbaru.</span></div>' + lapM(r.hasil); UI.toast('Migrasi selesai', 'ok'); }, UI.galat);
    });
  });
  ctx.aksi('reset', function (b) {
    var bagian = {}; $$('[data-rs]', el).forEach(function (x) { bagian[x.getAttribute('data-rs')] = x.checked; });
    var label = Object.keys(bagian).filter(function (k) { return bagian[k]; });
    if (!label.length) return UI.toast('Pilih data yang akan direset.', 'warn');
    UI.konfirmasi('Konfirmasi Reset Database', 'Data berikut akan <b>dihapus permanen</b>: ' + label.join(', ') + '. Backup otomatis dibuat di Google Drive lebih dulu.', { bahaya: true, ya: 'Lanjut', ketik: 'RESET' }).then(function (ya) {
      if (!ya) return;
      return UI.konfirmasi('Yakin benar-benar reset?', 'Ini konfirmasi terakhir. Tindakan tidak dapat dibatalkan dari aplikasi (hanya lewat Restore).', { bahaya: true, ya: 'Ya, Reset Sekarang' }).then(function (ya2) {
        if (!ya2) return;
        UI.tombolMuat(b, T('backup.reset', { konfirmasi: 'RESET', bagian: bagian }, { batasMs: 300000 })).then(function (r) { UI.toast('Database direset. Backup: ' + r.backup.nama, 'ok', 6000); Data.hapusSemua(); Sesi.muatBoot().then(function () { Shell.gambar(); Router.tampilkan(); }); }, UI.galat);
      });
    });
  });
}
