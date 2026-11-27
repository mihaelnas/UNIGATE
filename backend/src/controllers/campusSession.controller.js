import * as service from "../services/campusSession.service.js";
import { createCSV } from "../utils/csv.js";

export async function getCampusSessions(req, res) {
  const data = await service.getCampusSessions(req.query);

  res.json({
    success: true,
    count: data.length,
    data,
  });
}

export async function getCampusSession(req, res) {
  const data = await service.getCampusSession(req.params.id);

  res.json({
    success: true,
    data,
  });
}

export async function exportCampusSessions(req, res) {
  const data = await service.exportCampusSessions(req.query);

  const headers = [
    "ID session",
    "Plaque",
    "Marque",
    "Modèle",
    "Catégorie",
    "Entrée",
    "Sortie",
    "Durée autorisée (min)",
    "Durée écoulée (min)",
    "Temps restant (min)",
    "Dépassement",
    "Statut",
    "Décision entrée",
    "Motif entrée",
    "Décision sortie",
    "Motif sortie",
  ];

  const rows = data.map((item) => [
    item.session_id,
    item.plate_number,
    item.brand,
    item.model,
    item.category_name,
    item.entered_at,
    item.exited_at,
    item.allowed_minutes_snapshot,
    item.elapsed_minutes,
    item.remaining_minutes,
    item.is_overdue ? "Oui" : "Non",
    item.status,
    item.entry_decision,
    item.entry_reason,
    item.exit_decision,
    item.exit_reason,
  ]);

  const csv = createCSV(headers, rows);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="unigate-sessions-presence.csv"'
  );

  res.send(csv);
}