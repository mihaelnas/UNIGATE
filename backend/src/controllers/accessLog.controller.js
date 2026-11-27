import * as service from "../services/accessLog.service.js";
import { createCSV } from "../utils/csv.js";

export async function getAccessLogs(req, res) {
  const data = await service.getAccessLogs(req.query);

  res.json({
    success: true,
    count: data.length,
    data,
  });
}

export async function getAccessLog(req, res) {
  const data = await service.getAccessLog(req.params.id);

  res.json({
    success: true,
    data,
  });
}


export async function exportAccessLogs(req, res) {
  const data = await service.exportAccessLogs(req.query);

  const headers = [
    "ID",
    "Plaque",
    "Marque",
    "Modèle",
    "Catégorie",
    "Barrière",
    "Direction",
    "Date",
    "Décision",
    "Motif",
    "Agent",
    "OCR candidat",
    "OCR confirmé",
  ];

  const rows = data.map((item) => [
    item.access_log_id,
    item.plate_number,
    item.brand,
    item.model,
    item.category_name,
    item.barrier_name,
    item.direction,
    item.attempted_at,
    item.decision,
    item.reason_code,
    item.operator_name,
    item.ocr_candidate,
    item.ocr_confirmed,
  ]);

  const csv = createCSV(headers, rows);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="unigate-journaux-acces.csv"'
  );

  res.send(csv);
}
