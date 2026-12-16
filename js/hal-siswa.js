/* hal-siswa.js — Data Siswa (cari, filter, tambah/edit + foto kamera, hapus, impor/ekspor Excel) dan Profil Sekolah */
'use strict';
var KOLOM_EXCEL = [['NIS', 'NIS'], ['NISN', 'NISN'], ['NamaLengkap', 'Nama Lengkap'], ['JK', 'JK (L/P)'], ['Kelas', 'Kelas'], ['Alamat', 'Alamat'], ['NamaOrangTua', 'Nama Orang Tua'], ['WA_OrangTua', 'WA Orang Tua'], ['TempatLahir', 'Tempat Lahir'], ['TanggalLahir', 'Tanggal Lahir (YYYY-MM-DD)']];

Router.daftar('siswa', {
  judul: 'Data Siswa', kerangka: 'tabel',
  muat: function () { return [['siswa.list', {}]]; },
  render: function (ctx) {
    return Q('siswa.list', {}).then(function (semua) {
      if (ctx.basi()) return;
      var st = ctx.st, admin = ctx.akses === 'penuh';
      st.hal = st.hal || 1; st.cari = st.cari || ''; st.kelas = st.kelas || ''; st.jk = st.jk || '';
      var kelas = []; semua.forEach(function (s) { if (kelas.indexOf(s.Kelas) === -1) kelas.push(s.Kelas); });
      kelas.sort(function (a, b) { return (parseInt(a) - parseInt(b)) || a.localeCompare(b); });
      ctx.el.innerHTML =
        '<section class="kartu"><div class="baris">' +
        '<div class="cari"><svg class="ik s"><use href="#i-search"/></svg><input id="sCari" placeholder="Cari nama, NIS, atau NISN…" value="' + esc(st.cari) + '" aria-label="Cari siswa"></div>' +
        '<select class="inp" id="sKelas" style="width:auto" aria-label="Filter kelas"><option value="">Semua Kelas</option>' + kelas.map(function (k) { return '<option' + (k === st.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select>' +
        '<select class="inp" id="sJk" style="width:auto" aria-label="Filter jenis kelamin"><option value="">Semua L/P</option><option value="L"' + (st.jk === 'L' ? ' selected' : '') + '>Laki-laki</option><option value="P"' + (st.jk === 'P' ? ' selected' : '') + '>Perempuan</option></select>' +
        (admin ? '<span class="dorong"></span><button class="btn garis-hijau" data-aksi="format">' + ikon('table_view') + ' <span class="sembunyi-hp">Download </span>Format Excel</button>' +
          '<button class="btn" data-aksi="impor">' + ikon('upload_file') + ' Import Excel</button><button class="btn utama" data-aksi="tambah">' + ikon('add') + ' Tambah Siswa</button>' : '<span class="dorong"></span>') +
        '<button class="btn" data-aksi="ekspor">' + ikon('download') + ' <span class="sembunyi-hp">Export</span></button></div></section>' +
        '<div class="baris"><span class="badge polos" id="sRingkas" style="background:var(--surface);border:1px solid var(--line);padding:6px 14px;font-size:13px">' + ikon('groups', 's') + ' <span></span></span>' +
        (ctx.akses === 'binaan' && Sesi.me.kelas ? '<span class="badge polos tint-biru">Kelas binaan: ' + esc(Sesi.me.kelas) + '</span>' : '') + '</div>' +
        '<section class="kartu p0"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>No</th><th>Foto</th><th>NIS</th><th>NISN</th><th>Nama Lengkap</th><th>L/P</th><th>Kelas</th><th class="sembunyi-hp">Alamat</th><th>WA Orang Tua</th>' + (admin ? '<th class="r">Aksi</th>' : '') + '</tr></thead><tbody id="sBody"></tbody></table></div><div class="halaman" id="sHal"></div></section>';
      var gambarTabel = function () {
        var q = st.cari.toLowerCase(), data = semua.filter(function (s) {
          return (!st.kelas || s.Kelas === st.kelas) && (!st.jk || s.JK === st.jk) && (!q || String(s.NamaLengkap).toLowerCase().indexOf(q) > -1 || String(s.NISN).indexOf(q) > -1 || String(s.NIS).indexOf(q) > -1);
        });
        var per = 20, nHal = Math.max(1, Math.ceil(data.length / per)); st.hal = Math.min(st.hal, nHal);
        var awal = (st.hal - 1) * per, isi = data.slice(awal, awal + per);
        $('#sRingkas span', ctx.el).textContent = data.length + ' siswa • ' + data.filter(function (s) { return s.JK === 'L'; }).length + ' L • ' + data.filter(function (s) { return s.JK === 'P'; }).length + ' P';
        $('#sBody', ctx.el).innerHTML = isi.length ? isi.map(function (s, i) {
          return '<tr' + (s.StatusAktif === 'Nonaktif' ? ' style="opacity:.55"' : '') + '><td class="num">' + (awal + i + 1) + '</td><td>' + fotoSiswa(s.IDFoto, s.NamaLengkap) + '</td><td class="mono">' + esc(s.NIS || '-') + '</td><td class="mono">' + esc(s.NISN) + '</td>' +
            '<td class="nama">' + esc(s.NamaLengkap) + (s.StatusAktif === 'Nonaktif' ? ' <span class="badge polos">Nonaktif</span>' : '') + '</td><td>' + (s.JK ? '<span class="chip jk-' + s.JK + '">' + s.JK + '</span>' : '-') + '</td><td><span class="chip kls">' + esc(s.Kelas) + '</span></td>' +
            '<td class="sembunyi-hp muted" style="max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(s.Alamat || '-') + '</td><td class="num">' + (s.WA_OrangTua ? esc(waTampil(s.WA_OrangTua)) : '<span class="muted">-</span>') + '</td>' +
            (admin ? '<td class="r" style="white-space:nowrap"><button class="ibtn" style="display:inline-grid;width:34px;height:34px" data-aksi="edit" data-n="' + esc(s.NISN) + '" aria-label="Edit">' + ikon('edit', 's') + '</button> <button class="ibtn" style="display:inline-grid;width:34px;height:34px;color:var(--alpa)" data-aksi="hapus" data-n="' + esc(s.NISN) + '" aria-label="Hapus">' + ikon('delete', 's') + '</button></td>' : '') + '</tr>';
        }).join('') : '<tr><td colspan="10">' + UI.kosong(semua.length ? 'Tidak ada siswa yang cocok dengan pencarian.' : 'Belum ada data siswa. ' + (admin ? 'Tambah satu per satu atau impor dari Excel.' : ''), 'person_search') + '</td></tr>';
        var nav = '';
        if (nHal > 1) {
          var tombol = [], dari = Math.max(1, st.hal - 2), sampai = Math.min(nHal, dari + 4);
          for (var n = dari; n <= sampai; n++) tombol.push('<button class="n' + (n === st.hal ? ' on' : '') + '" data-aksi="hal" data-h="' + n + '">' + n + '</button>');
          nav = '<div class="baris"><button class="btn kecil pil" data-aksi="hal" data-h="' + (st.hal - 1) + '"' + (st.hal === 1 ? ' disabled' : '') + '>Sebelumnya</button>' + tombol.join('') + '<button class="btn kecil pil" data-aksi="hal" data-h="' + (st.hal + 1) + '"' + (st.hal === nHal ? ' disabled' : '') + '>Berikutnya</button></div>';
        }
        $('#sHal', ctx.el).innerHTML = '<span>Menampilkan ' + (data.length ? awal + 1 : 0) + '–' + (awal + isi.length) + ' dari ' + data.length + '</span>' + nav;
      };
      gambarTabel();
      $('#sCari', ctx.el).addEventListener('input', debounce(function () { st.cari = this.value.trim(); st.hal = 1; gambarTabel(); }, 150));
      $('#sKelas', ctx.el).addEventListener('change', function () { st.kelas = this.value; st.hal = 1; gambarTabel(); });
      $('#sJk', ctx.el).addEventListener('change', function () { st.jk = this.value; st.hal = 1; gambarTabel(); });
      ctx.aksi('hal', function (b) { st.hal = +b.getAttribute('data-h'); gambarTabel(); ctx.el.scrollIntoView({ block: 'start' }); });
      ctx.aksi('tambah', function () { formSiswa(null, kelas); });
      ctx.aksi('edit', function (b) { formSiswa(semua.filter(function (s) { return s.NISN === b.getAttribute('data-n'); })[0], kelas); });
      ctx.aksi('hapus', function (b) {
        var s = semua.filter(function (x) { return x.NISN === b.getAttribute('data-n'); })[0];
        UI.konfirmasi('Hapus siswa?', 'Data <b>' + esc(s.NamaLengkap) + '</b> (NISN ' + esc(s.NISN) + ') akan dihapus. Riwayat absensinya tetap tersimpan.', { bahaya: true, ya: 'Hapus' }).then(function (ya) {
          if (!ya) return;
          T('siswa.hapus', { NISN: s.NISN }, { sesudah: [['siswa.list', {}]] }).then(function () { UI.toast('Siswa dihapus', 'ok'); Router.tampilkan({ diam: true }); }, UI.galat);
        });
      });
      ctx.aksi('format', unduhFormatExcel);
      ctx.aksi('impor', imporExcel);
      ctx.aksi('ekspor', function () {
        muatSkrip('js/vendor/xlsx.mini.min.js').then(function () {
          var rows = [KOLOM_EXCEL.map(function (k) { return k[1]; }).concat(['Status'])].concat(semua.map(function (s) { return KOLOM_EXCEL.map(function (k) { return s[k[0]] || ''; }).concat([s.StatusAktif]); }));
          var ws = XLSX.utils.aoa_to_sheet(rows); teksKolom(ws, [0, 1, 7, 9]); ws['!cols'] = [{ wch: 10 }, { wch: 13 }, { wch: 30 }, { wch: 7 }, { wch: 7 }, { wch: 36 }, { wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 14 }, { wch: 9 }];
          var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Siswa'); XLSX.writeFile(wb, 'data-siswa-' + hariIni() + '.xlsx');
        }, UI.galat);
      });
    });
  }
});

function teksKolom(ws, kolom) {
  var r = XLSX.utils.decode_range(ws['!ref']);
  for (var i = r.s.r + 1; i <= r.e.r; i++) kolom.forEach(function (c) { var a = XLSX.utils.encode_cell({ r: i, c: c }); if (ws[a]) { ws[a].t = 's'; ws[a].v = String(ws[a].v); ws[a].z = '@'; } });
}
function unduhFormatExcel() {
  muatSkrip('js/vendor/xlsx.mini.min.js').then(function () {
    var ws = XLSX.utils.aoa_to_sheet([KOLOM_EXCEL.map(function (k) { return k[1]; }),
      ['2024001', '0148291034', 'Ahmad Fauzan Pratama', 'L', '4A', 'Kp. Pondok Kelor RT 02/03', 'Bapak Fauzi', '081234567890', 'Tangerang', '2016-05-21'],
      ['2024002', '0148291035', 'Aisyah Putri Maharani', 'P', '4A', 'Perum Griya Asri Blok C2', 'Ibu Rahma', '081298765432', 'Jakarta', '2016-09-03']]);
    teksKolom(ws, [0, 1, 7, 9]); ws['!cols'] = [{ wch: 10 }, { wch: 13 }, { wch: 30 }, { wch: 9 }, { wch: 7 }, { wch: 36 }, { wch: 24 }, { wch: 16 }, { wch: 16 }, { wch: 24 }];
    var pt = XLSX.utils.aoa_to_sheet([['PETUNJUK PENGISIAN'], ['1. Isi mulai baris ke-2 pada sheet "Siswa". Jangan ubah judul kolom.'], ['2. NISN wajib, hanya angka, dan tidak boleh ganda (dipakai sebagai kode QR kartu).'],
      ['3. Nama Lengkap dan Kelas wajib diisi. Kelas ditulis tanpa spasi, contoh 4A.'], ['4. JK diisi L atau P.'], ['5. WA Orang Tua boleh 08xxx atau 62xxx; sistem mengubahnya ke format 62xxx.'], ['   Tanggal Lahir ditulis YYYY-MM-DD (2016-05-21) atau DD/MM/YYYY (21/05/2016). Tempat & Tanggal Lahir boleh dikosongkan.'],
      ['6. Bila NISN sudah ada di aplikasi, data siswa tersebut DIPERBARUI (tidak ditambah ganda).'], ['7. Hapus dua baris contoh sebelum mengimpor.']]);
    pt['!cols'] = [{ wch: 90 }];
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Siswa'); XLSX.utils.book_append_sheet(wb, pt, 'Petunjuk');
    XLSX.writeFile(wb, 'format-import-siswa-SIABSEN.xlsx');
  }, UI.galat);
}
function petaKolomExcel(head) {
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var alias = { NIS: ['nis', 'noinduk'], NISN: ['nisn'], NamaLengkap: ['namalengkap', 'nama', 'namasiswa'], JK: ['jklp', 'jk', 'lp', 'jeniskelamin'], Kelas: ['kelas', 'rombel'], Alamat: ['alamat'],
    NamaOrangTua: ['namaorangtua', 'namawali', 'wali', 'orangtua'], WA_OrangTua: ['waorangtua', 'nowa', 'wa', 'nohp', 'hp', 'nomorwa', 'whatsapp'],
    TempatLahir: ['tempatlahir', 'tmplahir', 'tempat'], TanggalLahir: ['tanggallahiryyyymmdd', 'tanggallahir', 'tgllahir', 'tanggal'] };
  var p = {}, h = head.map(norm);
  Object.keys(alias).forEach(function (k) { for (var i = 0; i < alias[k].length; i++) { var j = h.indexOf(alias[k][i]); if (j > -1) { p[k] = j; break; } } });
  return p;
}
function imporExcel() {
  var m = UI.modal({ judul: 'Import Data Siswa dari Excel', lebar: true, isi: '<div class="drop" id="iDrop">' + ikon('upload_file', 'xl') + '<b>Seret & lepas berkas .xlsx / .csv di sini</b><span class="kecil">atau klik untuk memilih berkas</span><input type="file" id="iFile" accept=".xlsx,.xls,.csv" hidden></div><div id="iHasil"></div>',
    kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="iJalan" disabled>' + ikon('upload') + ' Impor Sekarang</button>' });
  var rows = [], drop = $('#iDrop', m.el), inp = $('#iFile', m.el), hasil = $('#iHasil', m.el), btn = $('#iJalan', m.el);
  drop.addEventListener('click', function () { inp.click(); });
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('on'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('on'); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); drop.classList.remove('on'); if (e.dataTransfer.files[0]) baca(e.dataTransfer.files[0]); });
  inp.addEventListener('change', function () { if (this.files[0]) baca(this.files[0]); });
  function baca(file) {
    hasil.innerHTML = UI.sk(80);
    muatSkrip('js/vendor/xlsx.mini.min.js').then(function () {
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var wb = XLSX.read(new Uint8Array(rd.result), { type: 'array', raw: false, cellDates: true }), sh = wb.Sheets[wb.SheetNames.indexOf('Siswa') > -1 ? 'Siswa' : wb.SheetNames[0]];
          var aoa = XLSX.utils.sheet_to_json(sh, { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' }), peta = petaKolomExcel(aoa[0] || []);
          if (peta.NISN === undefined || peta.NamaLengkap === undefined) throw new Error('Kolom NISN dan Nama Lengkap tidak ditemukan. Gunakan Format Excel dari aplikasi.');
          rows = aoa.slice(1).map(function (r, i) { var o = { _baris: i + 2 }; Object.keys(peta).forEach(function (k) { o[k] = String(r[peta[k]] || '').trim(); }); return o; })
            .filter(function (o) { return o.NISN || o.NamaLengkap; });
          if (!rows.length) throw new Error('Berkas tidak berisi data siswa.');
          drop.innerHTML = ikon('description', 'l') + '<b>' + esc(file.name) + '</b><span class="kecil">' + rows.length + ' baris data · klik untuk ganti berkas</span>';
          pratinjau();
        } catch (er) { hasil.innerHTML = '<div class="catatan bahaya">' + ikon('error') + '<span>' + esc(er.message) + '</span></div>'; }
      };
      rd.readAsArrayBuffer(file);
    }, UI.galat);
  }
  function kirim(cek) {
    var potong = [], gabung = { tambah: 0, ubah: 0, sama: 0, gagal: [] };
    for (var i = 0; i < rows.length; i += 500) potong.push(rows.slice(i, i + 500));
    return potong.reduce(function (p, bag) { return p.then(function () { return T('siswa.impor', { rows: bag, cek: cek }, { tanpaEpoch: cek }).then(function (h) { gabung.tambah += h.tambah; gabung.ubah += h.ubah; gabung.sama += h.sama; gabung.gagal = gabung.gagal.concat(h.gagal); }); }); }, Promise.resolve()).then(function () { return gabung; });
  }
  function pratinjau() {
    hasil.innerHTML = '<div class="catatan">' + ikon('sync') + '<span>Memeriksa data di server…</span></div>';
    kirim(true).then(function (h) {
      hasil.innerHTML = '<div class="grid g4" style="gap:10px">' + [['Siswa baru', h.tambah, 'tint-hijau'], ['Diperbarui', h.ubah, 'tint-biru'], ['Tidak berubah', h.sama, ''], ['Gagal', h.gagal.length, 'tint-merah']].map(function (x) { return '<div class="kartu kpi" style="padding:14px"><span class="lb">' + x[0] + '</span><b style="font-size:24px">' + x[1] + '</b></div>'; }).join('') + '</div>' +
        (h.gagal.length ? '<div><b>Baris yang gagal (tidak diimpor):</b><div class="tbl-wrap" style="max-height:220px;margin-top:8px;border:1px solid var(--line);border-radius:12px"><table class="tbl"><thead><tr><th>Baris</th><th>Nama</th><th>Alasan</th></tr></thead><tbody>' + h.gagal.map(function (g) { return '<tr><td class="num">' + g.baris + '</td><td>' + esc(g.nama) + '</td><td style="color:var(--alpa-t)">' + esc(g.alasan) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' : '') +
        '<div class="catatan ok">' + ikon('info') + '<span>Siswa dengan NISN yang sudah ada akan <b>diperbarui</b>, bukan ditambah ganda.</span></div>';
      btn.disabled = !(h.tambah + h.ubah);
    }, function (er) { hasil.innerHTML = '<div class="catatan bahaya">' + ikon('error') + '<span>' + esc(er.message) + '</span></div>'; });
  }
  btn.addEventListener('click', function () {
    UI.tombolMuat(btn, kirim(false)).then(function (h) {
      m.tutup(); UI.toast(h.tambah + ' siswa ditambah, ' + h.ubah + ' diperbarui', 'ok');
      Q('siswa.list', {}, { paksa: true }).then(function () { Router.tampilkan({ diam: true }); });
    }, UI.galat);
  });
}

/* ---------- form tambah / edit siswa (foto: unggah atau kamera langsung) ---------- */
function formSiswa(s, kelas) {
  var baru = !s; s = s || { StatusAktif: 'Aktif', JK: 'L' };
  var fotoBaru = null;
  var m = UI.modal({ judul: baru ? 'Tambah Siswa' : 'Edit Siswa', lebar: true, isi:
    '<form id="fSiswa" class="grid g-7-5" style="gap:18px" autocomplete="off"><div class="grid g2" style="gap:12px;align-content:start">' +
    '<div class="fld"><label>NIS</label><input name="NIS" value="' + esc(s.NIS) + '" inputmode="numeric"></div>' +
    '<div class="fld"><label>NISN *</label><input name="NISN" value="' + esc(s.NISN) + '" inputmode="numeric" required><span class="bantu">Dipakai sebagai isi QR kartu</span></div>' +
    '<div class="fld" style="grid-column:1/-1"><label>Nama Lengkap *</label><input name="NamaLengkap" value="' + esc(s.NamaLengkap) + '" required></div>' +
    '<div class="fld"><label>Jenis Kelamin</label><select name="JK"><option value="L"' + (s.JK === 'L' ? ' selected' : '') + '>Laki-laki (L)</option><option value="P"' + (s.JK === 'P' ? ' selected' : '') + '>Perempuan (P)</option></select></div>' +
    '<div class="fld"><label>Kelas *</label><input name="Kelas" value="' + esc(s.Kelas) + '" list="dlKelas" placeholder="4A" required><datalist id="dlKelas">' + kelas.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</datalist></div>' +
    '<div class="fld"><label>Tempat Lahir</label><input name="TempatLahir" value="' + esc(s.TempatLahir) + '" placeholder="Tangerang"></div>' +
    '<div class="fld"><label>Tanggal Lahir</label><input type="date" name="TanggalLahir" value="' + esc(s.TanggalLahir) + '" min="1990-01-01" max="' + hariIni() + '"></div>' +
    '<div class="fld" style="grid-column:1/-1"><label>Alamat</label><textarea name="Alamat" rows="2">' + esc(s.Alamat) + '</textarea></div>' +
    '<div class="fld"><label>Nama Orang Tua / Wali</label><input name="NamaOrangTua" value="' + esc(s.NamaOrangTua) + '"></div>' +
    '<div class="fld"><label>No. WA Orang Tua</label><div class="inp-pre"><span>+62</span><input name="WA_OrangTua" value="' + esc(String(s.WA_OrangTua || '').replace(/^62/, '')) + '" inputmode="tel" placeholder="812-3456-7890"></div></div>' +
    '<div class="fld"><label>Status</label><select name="StatusAktif"><option' + (s.StatusAktif !== 'Nonaktif' ? ' selected' : '') + '>Aktif</option><option' + (s.StatusAktif === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div></div>' +
    '<div class="tumpuk" style="gap:10px"><div class="seg" style="justify-self:start"><button type="button" class="on" data-f="unggah">' + ikon('upload', 's') + ' Unggah Foto</button><button type="button" data-f="kamera">' + ikon('photo_camera', 's') + ' Kamera Langsung</button></div>' +
    '<div class="unggah foto" id="fWadah"><div class="pv" id="fPv">' + (s.IDFoto ? imgDrive(s.IDFoto, 300, s.NamaLengkap) : ikon('photo_camera', 'xl')) + '</div><small>Rasio 3:4 · otomatis dikompres ±60 KB</small><div class="baris" style="justify-content:center"><button type="button" class="btn kecil" id="fPilih">' + ikon('image', 's') + ' Pilih Foto</button>' + (s.IDFoto ? '<button type="button" class="btn kecil hantu" id="fHapus">Hapus foto</button>' : '') + '</div><input type="file" accept="image/*" id="fFile" hidden></div></div></form>',
    kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="sSimpan">' + ikon('save') + ' Simpan Data Siswa</button>',
    saatTutup: function () { matikanKameraForm(); } });
  var idFoto = s.IDFoto || '', pv = $('#fPv', m.el), stream = null;
  function matikanKameraForm() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
  function pasangFoto(url) { fotoBaru = url; matikanKameraForm(); pv.innerHTML = '<img src="' + url + '" alt="Foto baru">'; }
  $('#fPilih', m.el).addEventListener('click', function () { $('#fFile', m.el).click(); });
  $('#fFile', m.el).addEventListener('change', function () { if (this.files[0]) kompresGambar(this.files[0], { maxW: 360, maxH: 480, rasio: 3 / 4, tipe: 'image/jpeg', maksKB: 60 }).then(pasangFoto, UI.galat); });
  var hp = $('#fHapus', m.el); if (hp) hp.addEventListener('click', function () { idFoto = ''; fotoBaru = null; pv.innerHTML = ikon('photo_camera', 'xl'); });
  $$('[data-f]', m.el).forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-f]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); });
      if (b.getAttribute('data-f') === 'unggah') { matikanKameraForm(); if (!fotoBaru) pv.innerHTML = idFoto ? imgDrive(idFoto, 300, s.NamaLengkap) : ikon('photo_camera', 'xl'); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return UI.toast('Kamera tidak tersedia di peramban ini.', 'err');
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false }).then(function (st) {
        stream = st; pv.innerHTML = ''; var w = $('#fWadah', m.el);
        var v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; v.srcObject = st;
        pv.style.cssText = 'width:auto;height:auto;background:none;border:0'; pv.appendChild(v);
        var jepret = document.createElement('button'); jepret.type = 'button'; jepret.className = 'btn utama'; jepret.innerHTML = ikon('photo_camera') + ' Jepret';
        pv.appendChild(document.createElement('br')); pv.appendChild(jepret);
        jepret.addEventListener('click', function () { kompresGambar(v, { maxW: 360, maxH: 480, rasio: 3 / 4, tipe: 'image/jpeg', maksKB: 60 }).then(function (u) { pv.style.cssText = ''; pasangFoto(u); }); });
      }, function () { UI.toast('Izin kamera ditolak. Gunakan Unggah Foto.', 'err'); });
    });
  });
  $('#sSimpan', m.el).addEventListener('click', function () {
    var f = $('#fSiswa', m.el), d = UI.dataForm(f), btn = this;
    d.WA_OrangTua = d.WA_OrangTua ? normWA(d.WA_OrangTua.replace(/^\+?62/, '0')) : '';
    var janji = (fotoBaru ? T('berkas.unggah', { jenis: 'foto', dataUrl: fotoBaru, nisn: d.NISN }, { tanpaEpoch: true }).then(function (r) { idFoto = r.id; }) : Promise.resolve())
      .then(function () { d.IDFoto = idFoto; return T('siswa.simpan', { data: d, baru: baru, lamaNISN: s.NISN || '' }, { sesudah: [['siswa.list', {}]] }); });
    UI.tombolMuat(btn, janji).then(function () { fotoBaru = null; m.tutup(); UI.toast(baru ? 'Siswa ditambahkan' : 'Data siswa diperbarui', 'ok'); Router.tampilkan({ diam: true }); }, function (er) { UI.galat(er, f); });
  });
}

/* ---------- Profil Sekolah ---------- */
var FIELD_PROFIL = [['KopBaris1', 'Kop baris 1 (instansi)', 'PEMERINTAH KABUPATEN TANGERANG'], ['KopBaris2', 'Kop baris 2 (dinas)', 'DINAS PENDIDIKAN'], ['NamaSekolah', 'Nama Sekolah *', ''], ['NPSN', 'NPSN', ''],
  ['Alamat', 'Alamat Lengkap', ''], ['Telepon', 'Telepon', ''], ['Email', 'Email', ''], ['Website', 'Website', ''], ['NamaKepsek', 'Nama Kepala Sekolah', ''], ['NIPKepsek', 'NIP Kepala Sekolah', ''], ['TahunAjaran', 'Tahun Ajaran', '2026/2027']];
Router.daftar('profil', {
  judul: 'Profil Sekolah', tanpaSegarDiam: true,
  muat: function () { return [['profil.gambar', {}]]; },
  render: function (ctx) {
    var pr = Object.assign({}, Sesi.boot.profil), edit = !!ctx.st.edit;
    return Q('profil.gambar', {}, { ttl: 300000 }).then(function (g) {
      if (ctx.basi()) return;
      var img = { IDLogoDinas: g.IDLogoDinas, IDLogoSekolah: g.IDLogoSekolah, IDTTD: g.IDTTD }, ubahId = {};
      ctx.el.innerHTML = '<div class="grid g-7-5"><section class="kartu"><div class="kartu-h"><div><h2>Profil Sekolah</h2><small>Data ini tampil di kop laporan dan kartu siswa</small></div>' +
        (edit ? '<div class="baris"><button class="btn" data-aksi="batal">Batal</button><button class="btn utama" data-aksi="simpan">' + ikon('save') + ' Simpan Profil</button></div>' : '<button class="btn utama" data-aksi="edit">' + ikon('edit') + ' Edit Profil</button>') + '</div>' +
        (edit ? '' : '<div class="terkunci" style="margin-bottom:16px">' + ikon('lock', 's') + ' Profil terkunci. Klik <b>Edit Profil</b> untuk mengubah.</div>') +
        '<div class="grid g3" style="gap:12px;margin-bottom:18px">' + [['IDLogoDinas', 'Logo Dinas (kiri)'], ['IDLogoSekolah', 'Logo Sekolah (kanan)'], ['IDTTD', 'Tanda Tangan Kepala Sekolah']].map(function (x) {
          return '<div class="unggah" data-g="' + x[0] + '"><span class="lbl">' + x[1] + '</span><div class="pv">' + (img[x[0]] ? '<img src="' + img[x[0]] + '" alt="">' : ikon(x[0] === 'IDTTD' ? 'draw' : 'image', 'xl')) + '</div>' +
            (edit ? '<div class="baris" style="justify-content:center"><button class="btn kecil" data-aksi="ganti" data-k="' + x[0] + '">Ganti</button>' + (pr[x[0]] ? '<button class="btn kecil hantu" data-aksi="hapusG" data-k="' + x[0] + '">Hapus</button>' : '') + '</div>' : '<small>' + (pr[x[0]] ? ikon('check_circle', 's') + ' Tersimpan' : 'Belum ada') + '</small>') + '</div>';
        }).join('') + '</div><input type="file" accept="image/*" id="pFile" hidden>' +
        '<form id="fProfil" class="grid g2" style="gap:12px">' + FIELD_PROFIL.map(function (f) {
          var lebar = f[0] === 'Alamat' || f[0] === 'NamaSekolah' ? ' style="grid-column:1/-1"' : '';
          return '<div class="fld"' + lebar + '><label>' + f[1] + '</label><input name="' + f[0] + '" value="' + esc(pr[f[0]]) + '" placeholder="' + esc(f[2]) + '"' + (edit ? '' : ' readonly') + '></div>';
        }).join('') + '</form></section>' +
        '<section class="kartu"><div class="kartu-h"><h3>Pratinjau Kop Surat Resmi</h3><span class="badge polos tint-hijau">Siap Cetak</span></div><div id="pKop"></div></section></div>';
      var kop = function () { var d = Object.assign({}, pr, UI.dataForm($('#fProfil', ctx.el))); $('#pKop', ctx.el).innerHTML = '<div class="lap">' + htmlKop(d, img) + '<div class="ttd-lap"><div>Kepala Sekolah,<div class="ruang">' + (img.IDTTD ? '<img src="' + img.IDTTD + '" alt="TTD">' : '') + '</div><b><u>' + esc(d.NamaKepsek || '................') + '</u></b><br>NIP. ' + esc(d.NIPKepsek || '-') + '</div></div></div>'; };
      kop();
      $('#fProfil', ctx.el).addEventListener('input', debounce(kop, 150));
      ctx.aksi('edit', function () { ctx.st.edit = true; Router.tampilkan({ diam: true }); });
      ctx.aksi('batal', function () { ctx.st.edit = false; Router.tampilkan({ diam: true }); });
      var target = null;
      ctx.aksi('ganti', function (b) { target = b.getAttribute('data-k'); $('#pFile', ctx.el).click(); });
      ctx.aksi('hapusG', function (b) { var k = b.getAttribute('data-k'); ubahId[k] = ''; img[k] = ''; $('[data-g="' + k + '"] .pv', ctx.el).innerHTML = ikon('image', 'xl'); kop(); });
      $('#pFile', ctx.el).addEventListener('change', function () {
        var file = this.files[0], k = target; this.value = ''; if (!file || !k) return;
        var jenis = { IDLogoDinas: 'logoDinas', IDLogoSekolah: 'logoSekolah', IDTTD: 'ttd' }[k], kotak = $('[data-g="' + k + '"] .pv', ctx.el);
        kotak.innerHTML = '<div class="sk" style="width:100%;height:100%"></div>';
        kompresGambar(file, { maxW: 400, maxH: 400, tipe: 'image/png', maksKB: 100 }).then(function (url) {
          return T('berkas.unggah', { jenis: jenis, dataUrl: url }, { tanpaEpoch: true }).then(function (r) {
            ubahId[k] = r.id; img[k] = url; kotak.innerHTML = '<img src="' + url + '" alt="">'; kop();
            UI.toast('Gambar diunggah (' + Math.round(r.ukuran / 1024) + ' KB). Klik Simpan Profil.', 'ok');
          });
        }).catch(function (er) { kotak.innerHTML = ikon('error', 'xl'); UI.galat(er); });
      });
      ctx.aksi('simpan', function (b) {
        var f = $('#fProfil', ctx.el), d = Object.assign(UI.dataForm(f), ubahId);
        UI.tombolMuat(b, T('profil.simpan', { data: d }, { sesudah: [['auth.boot', {}], ['profil.gambar', {}]] , lengkap: true })).then(function (res) {
          var boot = res.sesudah && res.sesudah[0]; if (boot && boot.ok) { Sesi.terapkanBoot(boot.data); Shell.gambar(); }
          ctx.st.edit = false; UI.toast('Profil sekolah tersimpan', 'ok'); Router.tampilkan({ diam: true });
        }, function (er) { UI.galat(er, f); });
      });
    });
  }
});
/* kop surat resmi (dipakai pratinjau profil & laporan) */
function htmlKop(pr, img) {
  img = img || {};
  var logo = function (u) { return u ? '<img src="' + u + '" alt="">' : '<span class="ph"></span>'; };
  return '<div class="kop-s">' + logo(img.IDLogoDinas) + '<div><p class="b1">' + esc(pr.KopBaris1 || '') + '</p><p class="b1">' + esc(pr.KopBaris2 || '') + '</p><p class="b2">' + esc(pr.NamaSekolah || '') + '</p>' +
    '<p class="b3">' + esc([pr.Alamat, pr.Telepon ? 'Telp. ' + pr.Telepon : '', pr.Email ? 'Email: ' + pr.Email : ''].filter(Boolean).join(' | ')) + (pr.NPSN ? ' | NPSN ' + esc(pr.NPSN) : '') + '</p></div>' + logo(img.IDLogoSekolah) + '</div>';
}
