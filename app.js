// app.js - client logic
const apiBase = "";

const reportForm = document.getElementById("reportForm");
const msg = document.getElementById("msg");
const reportsList = document.getElementById("reportsList");
const getlocBtn = document.getElementById("getloc");
const latInput = document.getElementById("lat");
const lonInput = document.getElementById("lon");

async function loadReports(){
  reportsList.innerHTML = "Memuat...";
  try{
    const res = await fetch(apiBase + "/api/reports");
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      reportsList.innerHTML = "<p>Tidak ada laporan.</p>";
      return;
    }
    reportsList.innerHTML = "";
    data.forEach(r=>{
      const div = document.createElement("div");
      div.className = "item";
      div.innerHTML = `
        <img src="${r.photo_url}" alt="foto">
        <div class="meta">
          <div class="title">${r.description || "(tanpa deskripsi)"}</div>
          <div class="sub">Pelapor: ${r.reporter_name || "Anon"} • ${new Date(r.created_at).toLocaleString()}</div>
          <div class="sub">Prediksi: ${r.predicted_label} • Konfirmasi: ${r.confirmed_label || "-"}</div>
        </div>
      `;
      reportsList.appendChild(div);
    });
  }catch(e){
    reportsList.innerHTML = "<p>Gagal memuat laporan.</p>";
    console.error(e);
  }
}

reportForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  msg.textContent = "";
  const photo = document.getElementById("photo").files[0];
  if (!photo) { msg.textContent = "Pilih foto sampah."; return; }

  const form = new FormData();
  form.append("photo", photo);
  form.append("reporter_name", document.getElementById("reporter_name").value);
  form.append("class", document.getElementById("kelas").value);
  form.append("description", document.getElementById("description").value);
  if (latInput.value) form.append("lat", latInput.value);
  if (lonInput.value) form.append("lon", lonInput.value);

  try {
    const res = await fetch(apiBase + "/api/report", { method: "POST", body: form });
    const j = await res.json();
    if (j.success) {
      msg.textContent = "Laporan terkirim. Prediksi: " + (j.predicted.label || j.predicted_label || "—");
      reportForm.reset();
      loadReports();
    } else {
      msg.textContent = "Gagal: " + (j.error || "server error");
    }
  } catch (err) {
    console.error(err);
    msg.textContent = "Terjadi kesalahan saat mengirim laporan.";
  }
});

getlocBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    alert("Geolocation tidak didukung browser.");
    return;
  }
  getlocBtn.textContent = "Mencari...";
  navigator.geolocation.getCurrentPosition(pos => {
    latInput.value = pos.coords.latitude.toFixed(6);
    lonInput.value = pos.coords.longitude.toFixed(6);
    document.querySelector(".coords").classList.remove("hidden");
    getlocBtn.textContent = "Isi Lokasi Otomatis";
  }, err => {
    alert("Gagal mendapatkan lokasi: " + err.message);
    getlocBtn.textContent = "Isi Lokasi Otomatis";
  });
});

loadReports();
