import * as service from "../services/visit.service.js";

export async function getVisits(req, res) {
  const data = await service.getVisits(req.query);

  res.json({
    success: true,
    count: data.length,
    data,
  });
}

export async function getVisit(req, res) {
  const data = await service.getVisit(req.params.id);

  res.json({
    success: true,
    data,
  });
}

export async function createVisit(req, res) {
  const data = await service.createVisit(req.body);

  res.status(201).json({
    success: true,
    message: "Visite enregistrée avec succès.",
    data,
  });
}

export async function approveVisit(req, res) {
  const data = await service.approveVisit(req.params.id);

  res.json({
    success: true,
    message: "Visite approuvée avec succès.",
    data,
  });
}

export async function rejectVisit(req, res) {
  const data = await service.rejectVisit(req.params.id, req.body);

  res.json({
    success: true,
    message: "Visite refusée.",
    data,
  });
}

export async function checkInVisit(req, res) {
  const data = await service.checkInVisit(req.params.id);

  res.json({
    success: true,
    message: "Arrivée du visiteur enregistrée.",
    data,
  });
}

export async function checkOutVisit(req, res) {
  const data = await service.checkOutVisit(req.params.id);

  res.json({
    success: true,
    message: "Départ du visiteur enregistré.",
    data,
  });
}

export async function cancelVisit(req, res) {
  const data = await service.cancelVisit(req.params.id);

  res.json({
    success: true,
    message: "Visite annulée.",
    data,
  });
}
