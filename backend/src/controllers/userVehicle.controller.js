
import * as service from "../services/userVehicle.service.js";

export async function getAssociations(req, res) {
  const associations = await service.getAssociations(req.query);

  res.status(200).json({
    success: true,
    count: associations.length,
    data: associations
  });
}

export async function getAssociation(req, res) {
  const association = await service.getAssociation(req.params.id);

  res.status(200).json({
    success: true,
    data: association
  });
}

export async function createAssociation(req, res) {
  const association = await service.createAssociation(req.body);

  res.status(201).json({
    success: true,
    message: "Association créée avec succès.",
    data: association
  });
}

export async function updateAssociation(req, res) {
  const association = await service.updateAssociation(
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Association modifiée avec succès.",
    data: association
  });
}
