const SUPABASE_URL = "https://kedagvrwstpzadtpiyvx.supabase.co";
const SUPABASE_KEY = "sb_publishable_80Wq8gi3upRQNrZ__C3Gqg_RjdwVQhH";
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// BOBOT DEFINITIONS
const BOBOT = {
  fisik:{Kursi:6,Atap:8,Lantai:3},
  visual:{Debu:1,Vandalisme:2},
  fungsi:{Jalur_disabilitas:10,Layar_info:9},
  bus_fisik:{Kursi_rusak:6,Pintu_macet:8,Jendela_pecah:9},
  bus_pelayanan:{Ugal_ugalan:8,Berhenti_di_luar_halte:6,Tidak_mengikuti_rute:7,Menggunakan_ponsel:9},
  bus_fungsi:{Ac_tidak_nyala:5,Layar_info:4}
};

// RENDER SUBCATEGORIES
function renderSubcats(cat, target){
  target.innerHTML='';
  if(!cat) return;
  const map=BOBOT[cat];
  if(!map) return;
  Object.keys(map).forEach(k=>{
    const label=document.createElement('label');
    label.className='chip';
    const cb=document.createElement('input');
    cb.type='checkbox';
    cb.dataset.cat=cat;
    cb.dataset.key=k;
    label.appendChild(cb);
    label.append(' '+k.replaceAll('_',' '));
    target.appendChild(label);
  });
}

$('#kategori-halte').addEventListener('change',e=>renderSubcats(e.target.value,$('#subcontainer-halte')));
$('#kategori-bus').addEventListener('change',e=>renderSubcats(e.target.value,$('#subcontainer-bus')));

// FILE PREVIEW
function wireFile(inputSel, boxSel){
  const inp=$(inputSel), box=$(boxSel);
  inp.addEventListener('change',()=>{
    box.innerHTML='';
    [...inp.files].slice(0,3).forEach(f=>{
      const d=document.createElement('div');d.className='thumb';
      const img=document.createElement('img');img.src=URL.createObjectURL(f);
      img.style.width='100%';img.style.height='100%';img.style.objectFit='cover';
      d.appendChild(img);box.appendChild(d);
    });
  });
}
wireFile('#file-halte','#thumbs-halte');
wireFile('#file-bus','#thumbs-bus');

// --- SUBMIT REPORT ---
async function submitReport(kind){
  const isHalte = kind==='halte';
  const kategori = isHalte ? $('#kategori-halte').value : $('#kategori-bus').value;
  const halteID = isHalte ? $('#select-halte-report').value : $('#select-koridor-bus').value;
  const subElems = isHalte ? $$('#subcontainer-halte input:checked') : $$('#subcontainer-bus input:checked');
  const desc = isHalte ? $('#desc-halte').value.trim() : $('#desc-bus').value.trim();
  const files = isHalte ? [...$('#file-halte').files] : [...$('#file-bus').files];

  if(!kategori) return alert('Pilih kategori');
  if(!halteID) return alert('Pilih halte/koridor');
  if(subElems.length===0) return alert('Pilih subkategori');

  const subList=subElems.map(e=>e.dataset.key);
  let total=0;subElems.forEach(e=>total+=BOBOT[e.dataset.cat][e.dataset.key]);

  const fotoUrls=[];
  for(const f of files.slice(0,3)){
    const filename=`reports/${Date.now()}_${f.name}`;
    const {error} = await supabaseClient.storage.from('laporan-foto').upload(filename,f);
    if(!error){
      const {data} = supabaseClient.storage.from('laporan-foto').getPublicUrl(filename);
      if(data?.publicUrl) fotoUrls.push(data.publicUrl);
    }
  }

  const payload={ halte_id:halteID, kategori:[kategori], subkategori:subList, bobot_total:total, deskripsi:desc, foto_urls:fotoUrls };
  const {error} = await supabaseClient.from('reports').insert(payload);
  if(error){ console.error(error); return alert('Gagal mengirim'); }

  alert('Laporan terkirim');
  if(isHalte){ $('#kategori-halte').value=''; $('#select-halte-report').value=''; $('#subcontainer-halte').innerHTML=''; $('#desc-halte').value=''; $('#file-halte').value=''; $('#thumbs-halte').innerHTML=''; }
  else { $('#kategori-bus').value=''; $('#select-koridor-bus').value=''; $('#subcontainer-bus').innerHTML=''; $('#desc-bus').value=''; $('#file-bus').value=''; $('#thumbs-bus').innerHTML=''; }
}

$('#submit-halte').addEventListener('click',()=>submitReport('halte'));
$('#submit-bus').addEventListener('click',()=>submitReport('bus'));