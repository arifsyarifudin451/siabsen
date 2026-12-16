/* hal-dashboard.js — Dashboard: sambutan + jam WIB, aksi cepat, statistik, tren 30 hari, komposisi, per kelas, scan terbaru */
'use strict';
Router.daftar('dashboard', {
  judul: 'Dashboard Absensi', kerangka: 'dashboard',
  muat: function () { return [['dash.data', {}]]; },
  render: function (ctx) {
    return Q('dash.data', {}).then(function (d) {
      if (ctx.basi()) return;
      var me = Sesi.me, pr = Sesi.boot.profil, set = Sesi.boot.pengaturan, c = d.hitung, lain = c.Sakit + c.Izin + c['Tugas Sekolah'] + c.Alpa;
      var bisaScan = Sesi.akses('scan') && Sesi.akses('scan') !== 'lihat';
      var mut = MUTIARA[ctx.st.mutiara == null ? (ctx.st.mutiara = new Date().getDate() % MUTIARA.length) : ctx.st.mutiara];
      var selisih = d.kemarinTepat ? Math.round((c.Hadir - d.kemarinTepat) / d.kemarinTepat * 100) : null;
      var sapa = (me.nama || '').split(' ').slice(0, 3).join(' ');
      ctx.el.innerHTML =
        '<div class="grid g-8-4"><div class="tumpuk">' +
        '<section class="banner"><div style="position:relative;z-index:1"><span class="sesi">' + ikon('light_mode', 's') + ' <span id="dSesi">Sesi Absensi Pagi</span></span>' +
        '<h2>Selamat Datang, ' + esc(sapa) + '! 👋</h2><p>Siap mencatat kehadiran siswa hari ini?</p>' +
        (bisaScan ? '<a class="btn" href="#/scan">' + ikon('qr_code_scanner') + ' Mulai Scan Absensi</a>' : '<a class="btn" href="#/rekap">' + ikon('assessment') + ' Lihat Rekap Hari Ini</a>') + '</div>' +
        '<div class="jam-box"><small>Jam Sekarang (WIB) ' + ikon('schedule', 's') + '</small><b id="dJam">--:--:--</b><span class="batas ok" id="dBatas">Batas Masuk ' + esc(set.BatasMasuk) + '</span></div></section>' +
        '<section class="aksi-cepat">' +
        aksiK('biru', 'qr_code_scanner', 'Scan Absensi', 'Pindai QR kartu', 'scan', 'Mulai Scan', 'utama') +
        aksiK('hijau', 'edit_note', 'Input Keterangan', 'Sakit, Izin, Tugas', 'scan?panel=ket', 'Catat Sekarang', 'hijau') +
        aksiK('ungu', 'assessment', 'Rekap Laporan', 'Harian & bulanan', 'rekap', 'Lihat Rekap', 'ungu') +
        aksiK('oranye', 'badge', 'Cetak Kartu', 'Format CR-80', 'kartu', 'Cetak Kartu', 'oranye') + '</section>' +
        '<div class="sec-h"><h2>Statistik Kehadiran Hari Ini</h2><small>Diperbarui ' + esc(wib().hm) + ' WIB · <a href="#" data-aksi="segarkan">' + ikon('refresh', 's') + ' Segarkan</a></small></div>' +
        '<section class="grid g4">' +
        kpi('Total Siswa Terdaftar', angka(d.total), d.rombel + ' rombel · ' + d.jk.L + ' L / ' + d.jk.P + ' P', 'groups', 'tint-biru', '') +
        kpi('Hadir Tepat Waktu', angka(c.Hadir), selisih == null ? persen(c.Hadir, d.total) + '% dari total' : '<span class="' + (selisih >= 0 ? 'naik' : 'turun') + '">' + (selisih >= 0 ? '↑ ' : '↓ ') + Math.abs(selisih) + '% vs hari sekolah sebelumnya</span>', 'check_circle', 'tint-hijau', 'color:var(--hadir-t)') +
        kpi('Terlambat', angka(c.Terlambat), 'Lewat ' + esc(set.BatasMasuk) + ' WIB', 'schedule', 'tint-oranye', 'color:var(--terlambat-t)') +
        kpi('Keterangan Lain', angka(lain), '<div class="mini-st"><span class="st-Sakit">S ' + c.Sakit + '</span><span class="st-Izin">I ' + c.Izin + '</span><span class="st-Tugas-Sekolah">T ' + c['Tugas Sekolah'] + '</span><span class="st-Alpa">A ' + c.Alpa + '</span></div>', 'checklist', 'tint-ungu', '') +
        '</section>' +
        '<section class="grid g2"><div class="kartu"><div class="kartu-h"><div><h3>Tren Kehadiran 30 Hari</h3><small>Persentase siswa hadir setiap hari efektif</small></div>' + (d.tren.length ? '<span class="badge polos tint-biru">' + d.persen + '% • hari ini</span>' : '') + '</div><div class="grafik" id="gTren"></div></div>' +
        '<div class="kartu"><div class="kartu-h"><div><h3>Komposisi Status Hari Ini</h3><small>Total ' + angka(d.total) + ' siswa · ' + angka(d.belum) + ' belum absen</small></div></div><div class="donat">' +
        Grafik.donat([{ l: 'Hadir', n: c.Hadir, w: WARNA_ST.Hadir }, { l: 'Terlambat', n: c.Terlambat, w: WARNA_ST.Terlambat }, { l: 'Sakit', n: c.Sakit, w: WARNA_ST.Sakit }, { l: 'Izin', n: c.Izin, w: WARNA_ST.Izin }, { l: 'Tugas Sekolah', n: c['Tugas Sekolah'], w: WARNA_ST['Tugas Sekolah'] }, { l: 'Alpa', n: c.Alpa, w: WARNA_ST.Alpa }, { l: 'Belum absen', n: d.belum, w: 'var(--surface-3)' }], d.persen + '%', 'Kehadiran') +
        '<div class="legenda">' + ['Hadir', 'Terlambat', 'Sakit', 'Izin', 'Tugas Sekolah', 'Alpa'].map(function (s) { return '<div><i style="background:' + WARNA_ST[s] + '"></i>' + s + '<b>' + c[s] + '</b></div>'; }).join('') + '<div><i style="background:var(--surface-3)"></i>Belum absen<b>' + d.belum + '</b></div></div></div></div></section>' +
        '<section class="kartu p0"><div class="kartu-h" style="padding:18px 20px 0"><div><h3>Aktivitas Scan Terbaru Hari Ini</h3><small>Log gerbang masuk sekolah</small></div><a href="#/rekap" class="kecil" style="font-weight:700">Lihat Semua →</a></div>' +
        (d.terbaru.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Siswa</th><th>Kelas</th><th>Status</th><th class="r">Aksi</th></tr></thead><tbody>' +
          d.terbaru.map(function (r) { return '<tr><td class="num">' + esc(r.jam) + '</td><td><div class="nama-sel">' + fotoSiswa(r.foto, r.nama) + '<div><b>' + esc(r.nama) + '</b><small>NISN ' + esc(r.nisn) + '</small></div></div></td><td><span class="chip kls">' + esc(r.kelas) + '</span></td><td>' + badgeSt(r.status) + '</td><td class="r">' + tombolWA(r.wa, pesanHarian(r)) + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : UI.kosong('Belum ada scan hari ini.', 'qr_code_scanner')) + '</section></div>' +
        '<aside class="tumpuk">' +
        '<section class="kartu"><div class="baris" style="margin-bottom:14px"><span class="ikk tint-biru" style="width:48px;height:48px;border-radius:12px;display:grid;place-items:center">' + (pr.IDLogoSekolah ? imgDrive(pr.IDLogoSekolah, 96, 'Logo').replace('<img', '<img style="width:40px;height:40px;object-fit:contain"') : ikon('school', 'l')) + '</span><div><h3 style="font-size:16px">' + esc(pr.NamaSekolah) + '</h3><small class="muted">' + esc(pr.NPSN ? 'NPSN ' + pr.NPSN : 'Profil Sekolah') + '</small></div></div>' +
        '<div class="info-sek"><div><span>Kepala Sekolah</span><b>' + esc(pr.NamaKepsek || '-') + '</b></div><div><span>Jam Masuk</span><b style="color:var(--primary)">' + esc(set.BatasMasuk) + ' WIB</b></div><div><span>Alamat</span><b>' + esc(pr.Alamat || '-') + '</b></div></div></section>' +
        '<section class="kartu"><div class="kartu-h"><h3>Kehadiran per Kelas</h3><span class="kecil muted">hari ini</span></div><div class="bar-kls">' +
        (d.perKelas.length ? d.perKelas.map(function (k) { var w = k.persen >= 90 ? 'var(--hadir)' : k.persen >= 75 ? 'var(--primary)' : k.persen >= 50 ? 'var(--terlambat)' : 'var(--alpa)'; return '<div><div class="r1"><span>Kelas ' + esc(k.kelas) + ' <span class="muted kecil">(' + k.hadir + '/' + k.total + ')</span></span><span class="num" style="color:' + w + '">' + k.persen + '%</span></div><div class="track"><i style="width:' + k.persen + '%;background:' + w + '"></i></div></div>'; }).join('') : UI.kosong('Belum ada data siswa.', 'groups')) + '</div></section>' +
        '<section class="kartu"><h3 style="font-size:16px;margin-bottom:10px">' + ikon('format_quote') + ' Mutiara Kata Pendidikan</h3><p class="kutipan">' + esc(mut[0]) + '</p><cite>— ' + esc(mut[1]) + '</cite><button class="btn" style="width:100%" data-aksi="mutiara">Mutiara Kata Lainnya</button></section>' +
        '</aside></div>';
      ctx.aksi('mutiara', function () { ctx.st.mutiara = (ctx.st.mutiara + 1) % MUTIARA.length; Router.tampilkan({ diam: true }); });
      ctx.aksi('segarkan', function (b, e) { e.preventDefault(); Q('dash.data', {}, { paksa: true }).then(function () { Router.tampilkan({ diam: true }); }); });
      ctx.nanti(function () {
        Grafik.garis($('#gTren', ctx.el), d.tren.map(function (t) { return { x: tglPendek(t.t), y: t.persen, label: tglPanjang(t.t, true) }; }), { label: 'Tren kehadiran 30 hari' });
        jalankanJam(ctx, set.BatasMasuk);
      });
    });
  }
});
function aksiK(warna, ik, judul, sub, ke, tombol, kelasBtn) {
  var bagian = ke.split('?'), id = bagian[0];
  if (!Sesi.akses(id) || ((id === 'scan') && Sesi.akses('scan') === 'lihat')) return '';
  return '<a class="aksi-k ' + warna + '" href="#/' + ke + '"><span class="ikk" style="color:var(--' + (warna === 'biru' ? 'primary' : warna === 'hijau' ? 'green' : warna === 'ungu' ? 'purple' : 'orange') + ')">' + ikon(ik, 'l') + '</span><div><b>' + judul + '</b><br><small>' + sub + '</small></div><span class="btn ' + kelasBtn + '">' + tombol + '</span></a>';
}
function kpi(lb, nilai, sub, ik, tint, gaya) { return '<div class="kartu kpi"><span class="lb">' + lb + '</span><span class="ikk ' + tint + '">' + ikon(ik) + '</span><b style="' + gaya + '">' + nilai + '</b><span class="sub">' + sub + '</span></div>'; }
function persen(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
function jalankanJam(ctx, batas) {
  var tik = function () {
    if (ctx.basi()) return clearInterval(t);
    var w = wib(), j = $('#dJam', ctx.el), b = $('#dBatas', ctx.el), s = $('#dSesi', ctx.el); if (!j) return;
    j.textContent = w.jam;
    var lewat = w.hm > batas, sisa = selisihMenit(w.hm, batas);
    b.className = 'batas ' + (lewat ? 'lewat' : 'ok');
    b.textContent = 'Batas Masuk ' + batas + (lewat ? ' · sudah lewat' : sisa <= 120 ? ' · ' + sisa + ' menit lagi' : '');
    if (s) s.textContent = w.hm < '10:00' ? 'Sesi Absensi Pagi Aktif' : 'Sesi Absensi Hari Ini';
  };
  var t = setInterval(tik, 1000); tik();
}
function selisihMenit(a, b) { var f = function (x) { return +x.slice(0, 2) * 60 + +x.slice(3, 5); }; return f(b) - f(a); }
