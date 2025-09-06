// server.js
import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import { nanoid } from "nanoid";
import bodyParser from "body-parser";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public")));

// ensure uploads folder exists
const UPLOAD_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

// multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${nanoid(8)}${ext}`);
  }
});
const upload = multer({ storage });

// sqlite init
let db;
async function initDb() {
  db = await open({
    filename: path.join(__dirname, "ecotrack.db"),
    driver: sqlite3.Database
  });

  const initSql = fs.readFileSync(path.join(__dirname, "init_db.sql"), "utf8");
  await db.exec(initSql);
}
await initDb();

// Simple "fake detection" function (placeholder)
// This is a naive heuristic: checks filename for keywords; you can replace with ML later.
function fakeDetect(filename) {
  const lower = filename.toLowerCase();
  if (lower.match(/plastic|botol|bottle|plastik/)) return { label: "Plastik", confidence: 0.86 };
  if (lower.match(/kertas|paper|karton/)) return { label: "Kertas", confidence: 0.82 };
  if (lower.match(/makanan|organic|sayur|buah/)) return { label: "Organik", confidence: 0.80 };
  return { label: "Lainnya", confidence: 0.6 };
}

// API: submit report
app.post("/api/report", upload.single("photo"), async (req, res) => {
  try {
    const id = nanoid(12);
    const { reporter_name = "Anon", class: kelas = "", description = "", lat, lon } = req.body;
    if (!req.file) return res.status(400).json({ error: "Photo required" });

    // fake detection based on filename (placeholder)
    const detect = fakeDetect(req.file.originalname || req.file.filename);

    const created_at = new Date().toISOString();
    await db.run(
      `INSERT INTO reports (id, reporter_name, class, description, predicted_label, confirmed_label, confidence, photo_filename, lat, lon, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, reporter_name, kelas, description, detect.label, null, detect.confidence, req.file.filename, lat ? parseFloat(lat) : null, lon ? parseFloat(lon) : null, created_at]
    );

    res.json({ success: true, id, predicted: detect });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// API: list reports (public summary)
app.get("/api/reports", async (req, res) => {
  try {
    const rows = await db.all(`SELECT id, reporter_name, class, description, predicted_label, confirmed_label, confidence, photo_filename, lat, lon, created_at FROM reports ORDER BY created_at DESC LIMIT 500`);
    // map photo url
    const mapped = rows.map(r => ({
      ...r,
      photo_url: `/uploads/${r.photo_filename}`
    }));
    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Serve uploaded images
app.use("/uploads", express.static(UPLOAD_DIR));

// API: admin - confirm label & update
app.post("/api/report/:id/confirm", async (req, res) => {
  try {
    const { id } = req.params;
    const { confirmed_label } = req.body;
    await db.run(`UPDATE reports SET confirmed_label = ? WHERE id = ?`, [confirmed_label || null, id]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// API: stats
app.get("/api/stats", async (req, res) => {
  try {
    const counts = await db.all(`SELECT COALESCE(confirmed_label, predicted_label) AS label, COUNT(*) AS cnt FROM reports GROUP BY COALESCE(confirmed_label, predicted_label)`);
    res.json({ counts });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`EcoTrack server running on http://localhost:${PORT}`));
