/* hal-rekap.js — Rekap laporan harian/bulanan: filter, statistik, grafik, tabel berkop, Export Excel,
 * Cetak/Save PDF, Kirim WA per baris & Kirim Semua WA (antrean berjeda atau lewat gateway Fonnte) */
'use strict';
var URUT_ST = ['Hadir', 'Terlambat', 'Sakit', 'Izin', 'Tugas Sekolah', 'Alpa'];
var KODE_ST = { 'Hadir': 'H', 'Terlambat': 'T', 'Sakit': 'S', 'Izin': 'I', 'Tugas Sekolah': 'TS', 'Alpa': 'A' };

Router.daftar('rekap', {
  judul: 'Rekap Laporan Absensi', kerangka: 'dashboard',
  muat: function () { var st = HST.rekap || {}; return [['rekap.data', rekapParam(st)], ['profil.gambar', {}]]; },
  render: function (ctx) {
    var st = ctx.st; st.mode = st.mode || 'harian'; st.tanggal = st.tanggal || hariIni(); st.bulan = st.bulan || bulanIni(); st.kelas = st.kelas || ''; st.status = st.status || '';
    if (ctx.q.mode) st.mode = ctx.q.mode;
    return Promise.all([Q('rekap.data', rekapParam(st)), Q('profil.gambar', {}, { ttl: 300000 })]).then(function (h) {
      if (ctx.basi()) return;
      var d = h[0], g = h[1], kelasList = (Sesi.boot.kelas || []).map(function (k) { return k.kelas; }), bisaCatat = Sesi.akses('scan') && Sesi.akses('scan') !== 'lihat';
      if (Sesi.me.role === 'guru' && Sesi.me.kelas) kelasList = kelasList.filter(function (k) { return Sesi.me.kelas.split(',').indexOf(k) > -1; });
      var harian = d.mode === 'harian', c = d.hitung;
      var judul = 'REKAP ABSENSI SISWA – ' + (harian ? 'HARIAN, ' + tglPanjang(d.tanggal, true).toUpperCase() : 'BULANAN, ' + namaBulan(d.bulan).toUpperCase()) + ' – ' + (d.kelas ? 'KELAS ' + d.kelas : 'SEMUA KELAS');
      ctx.el.innerHTML =
        '<section class="kartu"><div class="baris" style="align-items:flex-end;gap:14px">' +
        '<div class="fld"><span class="lbl">Periode Laporan</span><div class="seg"><button data-aksi="mode" data-m="harian" class="' + (st.mode === 'harian' ? 'on' : '') + '">Harian</button><button data-aksi="mode" data-m="bulanan" class="' + (st.mode === 'bulanan' ? 'on' : '') + '">Bulanan</button></div></div>' +
        (st.mode === 'harian' ? '<div class="fld"><label for="rTgl">Pilih Tanggal</label><input type="date" class="inp" id="rTgl" value="' + st.tanggal + '" max="' + hariIni() + '"></div>' : '<div class="fld"><label for="rBln">Pilih Bulan</label><input type="month" class="inp" id="rBln" value="' + st.bulan + '" max="' + bulanIni() + '"></div>') +
        '<div class="fld"><label for="rKelas">Pilih Kelas</label><select class="inp" id="rKelas">' + (Sesi.me.role === 'guru' && kelasList.length === 1 ? '' : '<option value="">Semua Kelas</option>') + kelasList.map(function (k) { return '<option' + (k === st.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div>' +
        '<button class="btn utama" data-aksi="tampil" style="min-width:140px">' + ikon('filter_alt') + ' Tampilkan</button><button class="btn hantu" data-aksi="segar" title="Ambil data terbaru">' + ikon('refresh') + '</button></div>' +
        '<div class="baris" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><span class="lbl">Filter Status:</span>' + ['', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Tugas Sekolah', 'Alpa', 'Belum Absen'].map(function (s) { return '<button class="chip ' + (s ? kelasCss(s) : '') + (st.status === s ? ' on' : '') + '" data-aksi="fst" data-s="' + s + '">' + (s || 'Semua') + '</button>'; }).join('') + '</div></section>' +
        (harian && !d.hariSekolah ? '<div class="catatan warn">' + ikon('event') + '<span>' + tglPanjang(d.tanggal, true) + ' bukan hari sekolah menurut Pengaturan.</span></div>' : '') +
        '<section class="grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px">' + URUT_ST.concat(harian ? ['Belum Absen'] : []).map(function (s) {
          return '<div class="kartu" style="padding:14px 16px;border-left:4px solid ' + WARNA_ST[s] + '"><span class="kecil muted" style="font-weight:600">' + s + '</span><b style="display:block;font-size:26px;font-weight:800" class="num">' + angka(c[s] || 0) + '</b></div>';
        }).join('') + '</section>' +
        '<section class="grid g3"><div class="kartu"><div class="kartu-h"><h3>Tren Kehadiran</h3><span class="kecil" style="color:var(--primary);font-weight:700">' + (harian ? '7 hari efektif' : namaBulan(d.bulan)) + '</span></div><div class="grafik" id="rTren" style="height:190px"></div></div>' +
        '<div class="kartu"><div class="kartu-h"><h3>Persentase Status</h3><span class="kecil muted">' + angka(d.total) + ' siswa</span></div><div class="donat">' +
        Grafik.donat(URUT_ST.map(function (s) { return { l: s, n: c[s] || 0, w: WARNA_ST[s] }; }).concat(harian ? [{ l: 'Belum Absen', n: c['Belum Absen'] || 0, w: 'var(--surface-3)' }] : []), d.persen + "%", "Kehadiran") +
        '<div class="legenda">' + URUT_ST.map(function (s) { var tot = URUT_ST.reduce(function (a, x) { return a + (c[x] || 0); }, 0) + (harian ? c['Belum Absen'] || 0 : 0); return '<div><i style="background:' + WARNA_ST[s] + '"></i>' + s + '<b>' + (tot ? Math.round((c[s] || 0) / tot * 100) : 0) + '%</b></div>'; }).join('') + '</div></div></div>' +
        '<div class="kartu"><div class="kartu-h"><h3>Perbandingan Antar Kelas</h3><span class="kecil muted">% kehadiran</span></div><div class="bar-kls">' + (d.perKelas.length ? d.perKelas.map(function (k) { var w = k.persen >= 90 ? 'var(--hadir)' : k.persen >= 75 ? 'var(--primary)' : k.persen >= 50 ? 'var(--terlambat)' : 'var(--alpa)'; return '<div><div class="r1"><span>Kelas ' + esc(k.kelas) + '</span><span class="num">' + k.persen + '%</span></div><div class="track"><i style="width:' + k.persen + '%;background:' + w + '"></i></div></div>'; }).join('') : UI.kosong('Belum ada data.', 'groups')) + '</div></div></section>' +
        '<div class="baris"><button class="btn hijau" data-aksi="excel">' + ikon('table_view') + ' Export Excel</button><button class="btn utama" data-aksi="pdf" style="background:#0EA5E9;border-color:#0EA5E9">' + ikon('print') + ' Cetak / Save PDF</button>' +
        (harian && bisaCatat && (c['Belum Absen'] || 0) > 0 ? '<button class="btn" data-aksi="alpa">' + ikon('cancel') + ' Tandai Alpa yang belum absen</button>' : '') +
        '<span class="dorong"></span><button class="btn hijau besar" data-aksi="waSemua">' + ikon('send') + ' Kirim Semua WA</button></div>' +
        '<section class="lap" id="rLap">' + htmlKop(Sesi.boot.profil, g) + '<h3 class="jdl-lap">' + esc(judul) + '</h3>' + (d.rows.length ? tabelRekap(d, true) : UI.kosong('Tidak ada data untuk filter ini.', 'search')) + ttdLaporan(g, harian ? d.tanggal : null) + '</section>';
      ctx.nanti(function () { Grafik.garis($('#rTren', ctx.el), d.tren.map(function (t) { return { x: harian ? NAMA_HARI[new Date(t.t + 'T12:00:00+07:00').getUTCDay()].slice(0, 3) : String(+t.t.slice(8)), y: t.persen, label: tglPanjang(t.t, true) }; }), { label: 'Tren kehadiran' }); });
      var ambil = function () { var t = $('#rTgl', ctx.el), b = $('#rBln', ctx.el); if (t) st.tanggal = t.value || hariIni(); if (b) st.bulan = b.value || bulanIni(); st.kelas = $('#rKelas', ctx.el).value; };
      ctx.aksi('mode', function (b) { ambil(); st.mode = b.getAttribute('data-m'); st.status = ''; if (ctx.q.mode) return Router.ke('rekap'); Router.tampilkan({ redup: true }); });
      ctx.aksi('tampil', function () { ambil(); Router.tampilkan({ redup: true }); });
      ctx.aksi('segar', function () { ambil(); Q('rekap.data', rekapParam(st), { paksa: true }).then(function () { Router.tampilkan({ diam: true }); }, UI.galat); });
      ctx.aksi('fst', function (b) { ambil(); st.status = b.getAttribute('data-s'); Router.tampilkan({ redup: true }); });
      ctx.aksi('excel', function () { eksporRekap(d); });
      ctx.aksi('pdf', function () { var a = $('#area-cetak'); a.innerHTML = '<div class="lap">' + htmlKop(Sesi.boot.profil, g) + '<h3 class="jdl-lap">' + esc(judul) + '</h3>' + tabelRekap(d, false) + ttdLaporan(g, harian ? d.tanggal : null) + '</div>'; document.title = judul; setTimeout(function () { window.print(); }, 250); });
      ctx.aksi('alpa', function (b) {
        UI.konfirmasi('Tandai Alpa?', '<b>' + c['Belum Absen'] + ' siswa</b> yang belum absen pada ' + tglPanjang(d.tanggal, true) + (d.kelas ? ' (Kelas ' + esc(d.kelas) + ')' : '') + ' akan dicatat <b>Alpa</b>.', { ya: 'Tandai Alpa', bahaya: true }).then(function (ya) {
          if (!ya) return;
          UI.tombolMuat(b, T('absen.alpaMassal', { tanggal: d.tanggal, kelas: d.kelas }, { sesudah: [['rekap.data', rekapParam(st)]] })).then(function (r) { UI.toast(r.jumlah + ' siswa ditandai Alpa', 'ok'); Router.tampilkan({ diam: true }); }, UI.galat);
        });
      });
      ctx.aksi('ubahSt', function (b) { ubahStatusRekap(d, b.getAttribute('data-n'), st); });
      ctx.aksi('waSemua', function () { kirimSemuaWA(d); });
    });
  }
});
function rekapParam(st) { st = st || {}; var m = st.mode || 'harian'; return m === 'harian' ? { mode: m, tanggal: st.tanggal || hariIni(), kelas: st.kelas || '', status: st.status || '' } : { mode: m, bulan: st.bulan || bulanIni(), kelas: st.kelas || '', status: st.status || '' }; }
function ttdLaporan(g, tanggal) {
  var pr = Sesi.boot.profil, kota = (String(pr.Alamat || '').match(/Kec(?:amatan|\.)\s*([^,]+)/i) || [])[1] || 'Pondok Kelor';
  return '<div class="ttd-lap"><div>' + esc(kota.trim()) + ', ' + tglPanjang(tanggal || hariIni()) + '<br><b>Kepala ' + esc(pr.NamaSekolah) + '</b><div class="ruang">' + (g.IDTTD ? '<img src="' + g.IDTTD + '" alt="TTD">' : '') + '</div><b><u>' + esc(pr.NamaKepsek || '..............................') + '</u></b><br>NIP. ' + esc(pr.NIPKepsek || '-') + '</div></div>';
}
function tabelRekap(d, layar) {
  var bisaUbah = layar && Sesi.akses('scan') && Sesi.akses('scan') !== 'lihat';
  if (d.mode === 'harian') {
    return '<div class="tbl-wrap"><table><thead><tr><th>No</th><th>NISN</th><th>Nama</th><th>Kelas</th><th>Jam Masuk</th><th>Status</th><th>Keterangan</th>' + (layar ? '<th class="aksi-baris" style="text-align:center">Aksi</th>' : '') + '</tr></thead><tbody>' +
      d.rows.map(function (r, i) {
        return '<tr><td>' + (i + 1) + '</td><td style="font-family:ui-monospace,monospace;font-size:11.5px">' + esc(r.nisn) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.kelas) + '</td><td>' + (r.jam ? esc(String(r.jam).slice(0, 5)) + ' WIB' : '-') + '</td><td>' + badgeSt(r.status) + '</td><td>' + esc(r.ket || '-') + '</td>' +
          (layar ? '<td class="aksi-baris" style="text-align:center;white-space:nowrap">' + (bisaUbah ? '<button class="btn kecil hantu" data-aksi="ubahSt" data-n="' + esc(r.nisn) + '" title="Ubah status">' + ikon('edit', 's') + '</button> ' : '') + (r.status !== 'Belum Absen' ? tombolWA(r.wa, pesanHarian(r, d.tanggal)) : '') + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  return '<div class="tbl-wrap"><table class="kompak"><thead><tr><th>No</th><th>Nama</th><th>Kelas</th><th>H</th><th>T</th><th>S</th><th>I</th><th>TS</th><th>A</th><th>Kosong</th><th>% Hadir</th>' + (layar ? '<th class="aksi-baris">Aksi</th>' : '') + '</tr></thead><tbody>' +
    d.rows.map(function (r, i) {
      var h = r.hitung;
      return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.nama) + '<br><span style="font-size:10px;color:#5B6B8C">' + esc(r.nisn) + '</span></td><td>' + esc(r.kelas) + '</td><td>' + h.Hadir + '</td><td>' + h.Terlambat + '</td><td>' + h.Sakit + '</td><td>' + h.Izin + '</td><td>' + h['Tugas Sekolah'] + '</td><td>' + h.Alpa + '</td><td>' + r.kosong + '</td>' +
        '<td class="sel-st" style="color:' + (r.persen >= 90 ? '#15803D' : r.persen >= 75 ? '#1E4FD8' : '#B91C1C') + '">' + r.persen + '%</td>' + (layar ? '<td class="aksi-baris">' + tombolWA(r.wa, pesanBulanan(r, d.bulan), 'WA') + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div><p style="font-size:11px;color:#5B6B8C;margin:8px 0 0">Hari efektif: ' + d.hariEfektif.length + ' hari (tanggal yang memiliki catatan absensi). H=Hadir, T=Terlambat, S=Sakit, I=Izin, TS=Tugas Sekolah, A=Alpa.</p>';
}
function ubahStatusRekap(d, nisn, st) {
  var r = d.rows.filter(function (x) { return x.nisn === nisn; })[0]; if (!r) return;
  var pilih = r.status === 'Belum Absen' ? '' : r.status;
  var m = UI.modal({ judul: 'Ubah Status · ' + r.nama, isi: '<p class="muted" style="margin:0">' + tglPanjang(d.tanggal, true) + ' · Kelas ' + esc(r.kelas) + ' · status saat ini ' + badgeSt(r.status) + '</p>' +
    '<div class="pilih-st" style="grid-template-columns:repeat(3,1fr)">' + URUT_ST.map(function (s) { return '<button type="button" data-st="' + s + '" style="color:' + WARNA_ST[s] + '" class="' + (s === pilih ? 'on' : '') + '">' + ikon(IKON_ST[s], 'l') + '<span style="color:var(--ink)">' + s + '</span></button>'; }).join('') + '</div>' +
    '<div class="fld"><label>Keterangan</label><input name="ket" class="inp" value="' + esc(r.ket) + '"></div>' + (Sesi.peran() === 'admin' && r.status !== 'Belum Absen' ? '<button class="btn kecil hantu" style="justify-self:start;color:var(--alpa-t)" id="uHapus">' + ikon('delete', 's') + ' Hapus catatan absensi ini</button>' : ''),
    kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="uSimpan">' + ikon('save') + ' Simpan</button>' });
  $$('[data-st]', m.el).forEach(function (b) { b.addEventListener('click', function () { pilih = b.getAttribute('data-st'); $$('[data-st]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); x.style.borderColor = x === b ? WARNA_ST[pilih] : ''; }); }); });
  var sesudah = [['rekap.data', rekapParam(st)]];
  $('#uSimpan', m.el).addEventListener('click', function () {
    if (!pilih) return UI.toast('Pilih status.', 'warn');
    UI.tombolMuat(this, T('absen.keterangan', { nisn: nisn, tanggal: d.tanggal, status: pilih, keterangan: $('[name=ket]', m.el).value, timpa: true }, { sesudah: sesudah })).then(function (res) {
      var h = res.hasil[0]; if (!h.ok) return UI.toast(h.pesan, 'err');
      m.tutup(); UI.toast('Status ' + r.nama + ' → ' + pilih, 'ok'); Router.tampilkan({ diam: true });
    }, UI.galat);
  });
  var hp = $('#uHapus', m.el); if (hp) hp.addEventListener('click', function () {
    UI.tombolMuat(hp, T('absen.hapus', { nisn: nisn, tanggal: d.tanggal }, { sesudah: sesudah })).then(function () { m.tutup(); UI.toast('Catatan dihapus', 'ok'); Router.tampilkan({ diam: true }); }, UI.galat);
  });
}
function eksporRekap(d) {
  muatSkrip('js/vendor/xlsx.mini.min.js').then(function () {
    var pr = Sesi.boot.profil, wb = XLSX.utils.book_new(), kepala = [[pr.NamaSekolah], ['Rekap Absensi ' + (d.mode === 'harian' ? 'Harian ' + tglPanjang(d.tanggal, true) : 'Bulanan ' + namaBulan(d.bulan)) + ' — ' + (d.kelas ? 'Kelas ' + d.kelas : 'Semua Kelas')], []];
    if (d.mode === 'harian') {
      var ws = XLSX.utils.aoa_to_sheet(kepala.concat([['No', 'NIS', 'NISN', 'Nama', 'Kelas', 'Jam Masuk', 'Status', 'Keterangan', 'WA Orang Tua']]).concat(d.rows.map(function (r, i) { return [i + 1, r.nis, r.nisn, r.nama, r.kelas, r.jam, r.status, r.ket, r.wa]; })));
      ws['!cols'] = [{ wch: 5 }, { wch: 10 }, { wch: 13 }, { wch: 30 }, { wch: 7 }, { wch: 10 }, { wch: 14 }, { wch: 28 }, { wch: 16 }];
      XLSX.utils.book_append_sheet(wb, ws, 'Rekap Harian');
    } else {
      var ws1 = XLSX.utils.aoa_to_sheet(kepala.concat([['No', 'NISN', 'Nama', 'Kelas', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Tugas Sekolah', 'Alpa', 'Tanpa Catatan', '% Kehadiran']]).concat(d.rows.map(function (r, i) { var h = r.hitung; return [i + 1, r.nisn, r.nama, r.kelas, h.Hadir, h.Terlambat, h.Sakit, h.Izin, h['Tugas Sekolah'], h.Alpa, r.kosong, r.persen]; })));
      ws1['!cols'] = [{ wch: 5 }, { wch: 13 }, { wch: 30 }, { wch: 7 }].concat([1, 2, 3, 4, 5, 6, 7, 8].map(function () { return { wch: 10 }; }));
      XLSX.utils.book_append_sheet(wb, ws1, 'Rekap Bulanan');
      var hari = d.hariEfektif, ws2 = XLSX.utils.aoa_to_sheet([['Nama', 'Kelas'].concat(hari.map(function (t) { return +t.slice(8); }))].concat(d.rows.map(function (r) { return [r.nama, r.kelas].concat(hari.map(function (t) { return KODE_ST[r.harian[t]] || '-'; })); })));
      ws2['!cols'] = [{ wch: 30 }, { wch: 7 }].concat(hari.map(function () { return { wch: 4 }; }));
      XLSX.utils.book_append_sheet(wb, ws2, 'Matriks Harian');
    }
    XLSX.writeFile(wb, 'rekap-absensi-' + (d.mode === 'harian' ? d.tanggal : d.bulan) + (d.kelas ? '-' + d.kelas : '') + '.xlsx');
  }, UI.galat);
}

/* ---------- Kirim Semua WA: antrean satu per satu berjeda, bisa dijeda/batal; atau lewat gateway ---------- */
function kirimSemuaWA(d) {
  var harian = d.mode === 'harian';
  var semua = d.rows.filter(function (r) { return waValid(r.wa) && (!harian || r.status !== 'Belum Absen'); });
  var m = UI.modal({ judul: 'Kirim Semua WA', lebar: true, isi:
    '<div class="catatan">' + ikon('info') + '<span>' + semua.length + ' dari ' + d.rows.length + ' siswa memiliki nomor WA orang tua yang valid' + (harian ? ' dan sudah punya status' : '') + '.</span></div>' +
    (harian ? '<label class="cek"><input type="checkbox" id="wHanya"> Hanya siswa yang <b>tidak Hadir tepat waktu</b> (Terlambat, Sakit, Izin, Tugas, Alpa)</label>' : '') +
    '<div class="tabs"><button class="on" data-t="wa">' + ikon('chat', 's') + ' WhatsApp (satu per satu)</button>' + (Sesi.peran() !== 'kepsek' ? '<button data-t="gw">' + ikon('bolt', 's') + ' WA Gateway otomatis</button>' : '') + '</div><div id="wIsi"></div>', kaki: false,
    saatTutup: function () { berhenti = true; clearInterval(timer); } });
  var berhenti = false, timer = null, jedaDetik = +Sesi.setel('JedaKirimWA') || 7;
  var daftar = function () { var hanya = $('#wHanya', m.el); return semua.filter(function (r) { return !(hanya && hanya.checked && r.status === 'Hadir'); }); };
  var pesan = function (r) { return harian ? pesanHarian(r, d.tanggal) : pesanBulanan(r, d.bulan); };
  var tabWA = function () {
    var l = daftar(), i = 0, jalan = false;
    $('#wIsi', m.el).innerHTML = '<div class="grid g2" style="gap:16px;align-items:start"><div class="tumpuk" style="gap:10px"><div class="prog"><i id="wProg" style="width:0"></i></div><div class="baris jarak"><b id="wPos"></b><span class="kecil muted">Jeda ' + jedaDetik + ' detik</span></div>' +
      '<div class="kartu" style="padding:14px"><div class="nama-sel"><span class="avatar" id="wAv"></span><div><b id="wNama"></b><small id="wNo"></small></div></div><div class="kode" id="wPesan" style="margin-top:10px"></div></div>' +
      '<div class="hitung-mundur" id="wHitung"></div><div class="baris"><button class="btn hijau besar" id="wBuka" style="flex:1">' + ikon('open_in_new') + ' Buka WhatsApp</button></div>' +
      '<div class="baris"><button class="btn" id="wMulai">' + ikon('play_arrow') + ' Mulai otomatis</button><button class="btn" id="wLewati">Lewati</button><button class="btn merah" data-tutup>' + ikon('stop') + ' Batal</button></div>' +
      '<p class="kecil muted" style="margin:0">Mode otomatis membuka satu tab tiap ' + jedaDetik + ' detik. Bila peramban memblokir jendela baru, tekan <b>Buka WhatsApp</b> untuk tiap penerima.</p></div>' +
      '<div class="riwayat" id="wDaftar" style="max-height:420px;border:1px solid var(--line);border-radius:12px;padding:4px 10px"></div></div>';
    var gambar = function () {
      $('#wProg', m.el).style.width = (l.length ? i / l.length * 100 : 100) + '%';
      $('#wPos', m.el).textContent = i < l.length ? 'Penerima ' + (i + 1) + ' dari ' + l.length : 'Selesai — ' + l.length + ' pesan dibuka';
      var r = l[i];
      $('#wNama', m.el).textContent = r ? r.nama + ' (' + r.kelas + ')' : 'Semua pesan sudah dibuka ✓';
      $('#wNo', m.el).textContent = r ? (r.wali ? r.wali + ' · ' : '') + waTampil(r.wa) : '';
      $('#wAv', m.el).textContent = r ? inisial(r.nama) : '✓';
      $('#wPesan', m.el).textContent = r ? pesan(r) : '';
      $('#wBuka', m.el).disabled = !r; $('#wLewati', m.el).disabled = !r;
      $('#wDaftar', m.el).innerHTML = l.map(function (x, j) { return '<div class="it"><span class="num kecil muted" style="width:22px">' + (j + 1) + '</span><div class="tx"><b>' + esc(x.nama) + '</b><small>' + esc(waTampil(x.wa)) + '</small></div>' + (harian ? badgeSt(x.status) : '') + (j < i ? '<span style="color:var(--hadir)">' + ikon('check_circle', 's') + '</span>' : j === i ? '<span style="color:var(--primary)">' + ikon('arrow_forward', 's') + '</span>' : '') + '</div>'; }).join('') || UI.kosong('Tidak ada penerima.', 'chat');
      if (!r) { jalan = false; clearInterval(timer); $('#wHitung', m.el).textContent = ''; $('#wMulai', m.el).disabled = true; }
    };
    var buka = function () { var r = l[i]; if (!r) return true; var w = window.open(linkWA(r.wa, pesan(r)), '_blank', 'noopener'); i++; gambar(); return !!w || true; };
    var hitung = function () {
      var n = jedaDetik; $('#wHitung', m.el).textContent = n;
      clearInterval(timer);
      timer = setInterval(function () {
        if (berhenti || !jalan) return clearInterval(timer);
        n--; $('#wHitung', m.el).textContent = Math.max(0, n);
        if (n <= 0) { clearInterval(timer); var w = window.open(linkWA(l[i].wa, pesan(l[i])), '_blank'); if (!w) { jalan = false; $('#wMulai', m.el).innerHTML = ikon('play_arrow') + ' Lanjut otomatis'; $('#wHitung', m.el).textContent = ''; UI.toast('Peramban memblokir jendela otomatis. Tekan Buka WhatsApp.', 'warn', 5000); return; } i++; gambar(); if (l[i]) hitung(); }
      }, 1000);
    };
    $('#wBuka', m.el).addEventListener('click', function () { buka(); if (jalan && l[i]) hitung(); });
    $('#wLewati', m.el).addEventListener('click', function () { i++; gambar(); if (jalan && l[i]) hitung(); });
    $('#wMulai', m.el).addEventListener('click', function () {
      jalan = !jalan; this.innerHTML = jalan ? ikon('pause') + ' Jeda' : ikon('play_arrow') + ' Lanjut otomatis';
      if (jalan) { buka(); if (l[i]) hitung(); } else { clearInterval(timer); $('#wHitung', m.el).textContent = ''; }
    });
    gambar();
  };
  var tabGW = function () {
    var l = daftar();
    $('#wIsi', m.el).innerHTML = '<div class="catatan">' + ikon('bolt') + '<span>Pesan dikirim otomatis oleh server lewat Fonnte (antrean, ±1 menit). Perlu token Fonnte di menu <b>WhatsApp &amp; CRM</b>.</span></div>' +
      '<p style="margin:0"><b>' + l.length + ' pesan</b> akan diantrekan.</p><div class="kode">' + esc(l[0] ? pesan(l[0]) : '-') + '</div><div class="baris"><button class="btn" data-tutup>Batal</button><button class="btn hijau" id="gKirim"' + (l.length ? '' : ' disabled') + '>' + ikon('send') + ' Antrekan ' + l.length + ' pesan</button></div>';
    $('#gKirim', m.el).addEventListener('click', function () {
      UI.tombolMuat(this, T('notif.antre', { items: l.map(function (r) { return { tujuan: r.wa, nama: r.wali || r.nama, pesan: pesan(r), ref: r.nisn }; }) }, { tanpaEpoch: true })).then(function (r) { m.tutup(); UI.toast(r.diantre + ' pesan masuk antrean WA Gateway', 'ok'); kurasNotif(); }, UI.galat);
    });
  };
  $$('[data-t]', m.el).forEach(function (b) { b.addEventListener('click', function () { berhenti = false; clearInterval(timer); $$('[data-t]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); (b.getAttribute('data-t') === 'wa' ? tabWA : tabGW)(); }); });
  var hanya = $('#wHanya', m.el); if (hanya) hanya.addEventListener('change', function () { var t = $('[data-t].on', m.el); (t && t.getAttribute('data-t') === 'gw' ? tabGW : tabWA)(); });
  tabWA();
}
