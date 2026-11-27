
import * as service from "../services/permission.service.js";

export async function getPermissions(req, res) {
  const data = await service.getPermissions(req.query);

  res.json({
    success: true,
    count: data.length,
    data,
  });
}

export async function getPermission(req, res) {
  const data = await service.getPermission(req.params.id);

  res.json({
    success: true,
    data,
  });
}

export async function createPermission(req, res) {
  const data = await service.createPermission(req.body);

  res.status(201).json({
    success: true,
    message: "Autorisation créée avec succès.",
    data,
  });
}

export async function updatePermission(req, res) {
  const data = await service.updatePermission(req.params.id, req.body);

  res.json({
    success: true,
    message: "Autorisation modifiée avec succès.",
    data,
  });
}
