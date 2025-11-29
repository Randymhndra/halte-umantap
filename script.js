  // --- App config & helpers ---
  const SUPABASE_URL = "https://kedagvrwstpzadtpiyvx.supabase.co";
  const SUPABASE_KEY = "sb_publishable_80Wq8gi3upRQNrZ__C3Gqg_RjdwVQhH";
  const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const HALTES = [
    { id: "H001", name: "Halte Contoh" },
    { id: "H002", name: "Halte Utama" },
    { id: "H003", name: "Halte Sekunder" }
  ];

  const BOBOT = {
    fisik: { kursi: 6, atap: 8, lantai: 3 },
    visual: { debu: 1, vandalisme: 2 },
    fungsi: { jalur_disabilitas: 10, layar_info: 9 },

    /* BUS */
    bus_fisik: { kursi_rusak: 6, pintu_macet: 8, jendela_pecah: 9 },
    bus_visual: { debu: 1, vandalisme: 2 },
    bus_fungsi: { ac_tidak_nyala: 5, layar_info: 4 }
  };

  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  function uid() { return Math.random().toString(36).slice(2, 10); }

  // --- Tabs ---
  $$(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      $$(".tab").forEach(t => t.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.tab;
      ["tab1","tab2","tab3"].forEach(id => document.getElementById(id).classList.toggle('hidden', id !== target));
    });
  });

  // populate halte select
  const halteSelect = $("#select-halte");
  HALTES.forEach(h => { const opt = document.createElement('option'); opt.value = h.id; opt.textContent = `${h.id} — ${h.name}`; halteSelect.appendChild(opt); });

  // Subcategory renderer for dropdowns
  function renderSubcatsFor(categoryKey, targetContainer) {
    targetContainer.innerHTML = '';
    if (!categoryKey) return;
    const map = BOBOT[categoryKey];
    if (!map) return;

    Object.keys(map).forEach(k => {
      const label = document.createElement('label');
      label.className = 'chip';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.key = k;
      cb.dataset.cat = categoryKey;
      cb.addEventListener('change', updatePreviewAll);

      label.appendChild(cb);
      label.append(' ' + k.replaceAll('_', ' '));
      targetContainer.appendChild(label);
    });
  }

  // wire up kategori selects
  $('#kategori-halte').addEventListener('change', e => renderSubcatsFor(e.target.value, $('#subcontainer-halte')));
  $('#kategori-bus').addEventListener('change', e => renderSubcatsFor(e.target.value, $('#subcontainer-bus')));

  function updatePreviewAll() {
    // Halte preview
    const selHalte = $('#subcontainer-halte').querySelectorAll('input:checked');
    const namesH = Array.from(selHalte).map(i => i.dataset.key.replaceAll('_',' ')).join(', ') || '—';
    let totalH = 0; Array.from(selHalte).forEach(i => totalH += (BOBOT[i.dataset.cat] && BOBOT[i.dataset.cat][i.dataset.key]) || 0);
    // display (create preview elements if you want) - for now log
    // Bus preview
    const selBus = $('#subcontainer-bus').querySelectorAll('input:checked');
    const namesB = Array.from(selBus).map(i => i.dataset.key.replaceAll('_',' ')).join(', ') || '—';
    let totalB = 0; Array.from(selBus).forEach(i => totalB += (BOBOT[i.dataset.cat] && BOBOT[i.dataset.cat][i.dataset.key]) || 0);

    console.log('halte sub:', namesH, 'total', totalH, 'bus sub:', namesB, 'total', totalB);
  }

  // File preview handlers
  function wireFileInput(fileInputId, thumbsId) {
    const inp = $(fileInputId);
    const box = $(thumbsId);
    if (!inp) return;
    inp.addEventListener('change', () => {
      box.innerHTML = '';
      const files = Array.from(inp.files).slice(0,3);
      files.forEach(f => {
        const d = document.createElement('div'); d.className='thumb';
        const img = document.createElement('img'); img.src = URL.createObjectURL(f); img.style.width='100%'; img.style.height='100%'; img.style.objectFit='cover';
        d.appendChild(img); box.appendChild(d);
      });
    });
  }

  wireFileInput('#file-halte','#thumbs-halte');
  wireFileInput('#file-bus','#thumbs-bus');

  // Submit handlers (basic, uses supabase storage & reports table if available)
  async function submitReport(kind) {
    const isHalte = kind === 'halte';
    const kategori = isHalte ? $('#kategori-halte').value : $('#kategori-bus').value;
    const subElems = isHalte ? Array.from($('#subcontainer-halte').querySelectorAll('input:checked')) : Array.from($('#subcontainer-bus').querySelectorAll('input:checked'));
    if (!kategori) return alert('Pilih kategori terlebih dahulu');
    if (subElems.length === 0) return alert('Pilih minimal 1 subkategori');

    const subList = subElems.map(e=>e.dataset.key);
    let bobotTotal = 0; subElems.forEach(e => bobotTotal += (BOBOT[e.dataset.cat] && BOBOT[e.dataset.cat][e.dataset.key]) || 0);
    const desc = isHalte ? $('#desc-halte').value.trim() : $('#desc-bus').value.trim();
    const fileInput = isHalte ? $('#file-halte') : $('#file-bus');
    const files = fileInput ? Array.from(fileInput.files).slice(0,3) : [];

    const fotoUrls = [];
    for (const f of files) {
      const filename = `reports/${Date.now()}_${uid()}_${f.name}`;
      try {
        const { error: upErr } = await supabaseClient.storage.from('laporan-foto').upload(filename, f, { upsert: false });
        if (upErr) { console.error('upload error', upErr); continue; }
        const { data: pub } = supabaseClient.storage.from('laporan-foto').getPublicUrl(filename);
        if (pub?.publicUrl) fotoUrls.push(pub.publicUrl);
      } catch(err) { console.error('upload exception', err); }
    }

    const payload = {
      halte_id: isHalte ? (HALTES[0].id) : null,
      kategori: [kategori],
      subkategori: subList,
      bobot_total: bobotTotal,
      deskripsi: desc,
      foto_urls: fotoUrls
    };

    try {
      const { data, error } = await supabaseClient.from('reports').insert(payload).select();
      if (error) { console.error(error); alert('Gagal mengirim: '+error.message); return; }
      alert('Laporan berhasil. ID: '+(data && data[0] && data[0].id));
    } catch(err) { console.error(err); alert('Gagal mengirim.'); }
  }

  $('#submit-halte').addEventListener('click', () => submitReport('halte'));
  $('#submit-bus').addEventListener('click', () => submitReport('bus'));
  $('#clear-halte').addEventListener('click', () => { $('#kategori-halte').value=''; $('#subcontainer-halte').innerHTML=''; $('#desc-halte').value=''; $('#file-halte').value=''; $('#thumbs-halte').innerHTML=''; });
  $('#clear-bus').addEventListener('click', () => { $('#kategori-bus').value=''; $('#subcontainer-bus').innerHTML=''; $('#desc-bus').value=''; $('#file-bus').value=''; $('#thumbs-bus').innerHTML=''; });

  // --- Subtab segmented control ---
  document.querySelectorAll('.ios-seg-btn').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('.ios-seg-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const t = btn.dataset.subtab;
    document.getElementById('subtab-halte').classList.toggle('hidden', t!=='halte');
    document.getElementById('subtab-halte').classList.toggle('active', t==='halte');
    document.getElementById('subtab-bus').classList.toggle('hidden', t!=='bus');
    document.getElementById('subtab-bus').classList.toggle('active', t==='bus');
  }));