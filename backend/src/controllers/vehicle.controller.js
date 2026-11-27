
import * as service from "../services/vehicle.service.js";

export async function getVehicles(req, res) {
  const vehicles = await service.getVehicles(req.query);

  res.status(200).json({
    success: true,
    count: vehicles.length,
    data: vehicles
  });
}

export async function getVehicle(req, res) {
  const vehicle = await service.getVehicle(req.params.id);

  res.status(200).json({
    success: true,
    data: vehicle
  });
}

export async function createVehicle(req, res) {
  const vehicle = await service.createVehicle(req.body);

  res.status(201).json({
    success: true,
    message: "Véhicule créé avec succès.",
    data: vehicle
  });
}

export async function updateVehicle(req, res) {
  const vehicle = await service.updateVehicle(
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Véhicule modifié avec succès.",
    data: vehicle
  });
}

export async function deactivateVehicle(req, res) {
  const result = await service.deactivateVehicle(req.params.id);

  res.status(200).json({
    success: true,
    ...result
  });
}
