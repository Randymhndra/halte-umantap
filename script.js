const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

window.addEventListener("DOMContentLoaded", () => {
  $$('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.tab;
      $$('.tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      ['tab1', 'tab2', 'tab3'].forEach(id => {
        document.getElementById(id).classList.toggle('hidden', id !== t);
      });
    });
  });
});

async function sha256(t) {
  const e = new TextEncoder().encode(t);
  const b = await crypto.subtle.digest("SHA-256", e);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

let LOGGED_IN = false;

// ---------------------------
// LOGIN
// ---------------------------
$('#login-btn').addEventListener('click', async () => {
  const u = $('#login-user').value.trim();
  const p = $('#login-pass').value.trim();
  if (!u || !p) return alert('Isi username dan password');

  const userKey = await sha256('HU-Admin-' + u);
  const stored = USERS[userKey];
  if (!stored) return alert('Login salah');

  const passHash = await sha256(p);
  if (passHash === stored) {
    LOGGED_IN = true;
    $('#login-gate').classList.add('hidden');
    $('#tab3-content').classList.remove('hidden');
  } else alert('Login salah');
});

const USERS = {
  "e7ec0b2775f19c8e0ddd88c7f744d1ad04495b9ff02949229ca12bbd5cc0cd51":
  "20a769d21a5462e7c9573cb5f9ff1d35dfb11b702bf0fcf464dd52dab912b58e"
};

// ---------------------------
// SUBTAB SWITCH
// ---------------------------
const segBtns = document.querySelectorAll('.ios-seg-btn');
const subHalte = document.getElementById('subtab-halte');
const subBus = document.getElementById('subtab-bus');
const slider = document.querySelector('.seg-slider');

segBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    segBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    if (btn.dataset.subtab === 'halte') {
      slider.style.transform = 'translateX(0%)';
      subHalte.classList.remove('hidden');
      subBus.classList.add('hidden');
    } else {
      slider.style.transform = 'translateX(100%)';
      subBus.classList.remove('hidden');
      subHalte.classList.add('hidden');
    }
  });
});

// ===============================
// HASIL REPORT LOADER (FIXED)
// ===============================

const jenisSelect = $('#hasil-jenis');
const filterSelect = $('#hasil-filter');
const hasilEmpty = $('#hasil-empty');
const hasilStats = $('#hasil-stats');

// Dropdown loader
jenisSelect.addEventListener('change', async () => {
  const jenis = jenisSelect.value;

  hasilStats.classList.add('hidden');
  hasilEmpty.textContent = 'Pilih kategori wilayah.';
  filterSelect.innerHTML = '<option value="">-- Pilih --</option>';

  if (!jenis) return;

  if (jenis === 'halte') {
    $('#hasil-label').textContent = "Pilih Halte";
    filterSelect.innerHTML += `
      <option value="H001">H001</option>
      <option value="H002">H002</option>
      <option value="H003">H003</option>
    `;
  }

  if (jenis === 'bus') {
    $('#hasil-label').textContent = "Pilih Koridor";
    filterSelect.innerHTML += `
      <option value="1">Koridor 1</option>
      <option value="2">Koridor 2</option>
    `;
  }
});

// Fetch reports
filterSelect.addEventListener('change', async () => {
  const jenis = jenisSelect.value;
  const filterVal = filterSelect.value;

  hasilStats.classList.add('hidden');

  if (!jenis || !filterVal) {
    hasilEmpty.textContent = 'Pilih jenis dan lokasi.';
    return;
  }

  let query = supabaseClient.from('reports').select('*');

  // Halte reports
  if (jenis === 'halte') {
    query = query.overlaps('kategori', ['fisik', 'visual', 'fungsi']);
    query = query.like('halte_id', filterVal);
  }

  // Bus reports
  if (jenis === 'bus') {
    query = query.overlaps('kategori', ['bus_fisik', 'bus_pelayanan', 'bus_fungsi']);
    query = query.like('halte_id', filterVal);
  }

  const { data, error } = await query;

  if (error) {
    console.error(error);
    hasilEmpty.textContent = 'Error memuat data.';
    return;
  }

  if (!data || data.length === 0) {
    hasilEmpty.textContent = 'Tidak ada laporan.';
    return;
  }

  hasilEmpty.classList.add('hidden');
  hasilStats.classList.remove('hidden');

  hasilStats.innerHTML = data.map(r => `
    <div class="card" style="margin-top:12px">
      <b>ID Halte/Koridor:</b> ${r.halte_id}<br>
      <b>Kategori:</b> ${r.kategori.join(', ')}<br>
      <b>Subkategori:</b> ${r.subkategori.join(', ')}<br>
      <b>Bobot:</b> ${r.bobot_total}<br>
      <b>Deskripsi:</b> ${r.deskripsi}<br><br>
      <b>Foto:</b><br>
      ${r.foto_urls.map(u =>
        `<img src="${u}" style="width:100px;height:100px;object-fit:cover;margin:6px">`
      ).join('')}
    </div>
  `).join('');
});

// ========================================
// FINAL 360° IMAGE VIEWER (NO DUPLICATES)
// ========================================

// how many images you have in img/ folder
const TOTAL_FRAMES = 7;    // ← CHANGE THIS TO YOUR REAL NUMBER
let halteIndex = 1;

const halteImg = $('#halte-img');
const btnLeft = $('#rot-left');
const btnRight = $('#rot-right');

function showFrame(i){
  if(i < 1) i = TOTAL_FRAMES;
  if(i > TOTAL_FRAMES) i = 1;
  halteIndex = i;
  halteImg.src = `img/${halteIndex}.jpg`;
}

// BUTTON ROTATION
btnLeft.addEventListener('click', ()=> showFrame(halteIndex - 1));
btnRight.addEventListener('click', ()=> showFrame(halteIndex + 1));

// SWIPE CONTROLS (mobile + desktop)
let startX = 0;
let swiping = false;

halteImg.addEventListener('pointerdown', e=>{
  swiping = true;
  startX = e.clientX;
});

halteImg.addEventListener('pointerup', e=>{
  if(!swiping) return;
  swiping = false;

  const dx = e.clientX - startX;
  if(Math.abs(dx) < 20) return;

  if(dx < 0) showFrame(halteIndex + 1); // swipe left
  else showFrame(halteIndex - 1);      // swipe right
});

// Prevent vertical scroll while swiping image
halteImg.addEventListener('touchmove', e => e.preventDefault(), {passive:false});
