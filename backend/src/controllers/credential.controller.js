
import * as service from "../services/credential.service.js";

export async function getCredentials(req, res) {
  const data = await service.getCredentials(req.query);

  res.json({
    success: true,
    count: data.length,
    data,
  });
}

export async function getCredential(req, res) {
  const data = await service.getCredential(req.params.id);

  res.json({
    success: true,
    data,
  });
}

export async function createCredential(req, res) {
  const data = await service.createCredential(req.body);

  res.status(201).json({
    success: true,
    message: "Identifiant créé avec succès.",
    data,
  });
}

export async function updateCredential(req, res) {
  const data = await service.updateCredential(req.params.id, req.body);

  res.json({
    success: true,
    message: "Identifiant modifié avec succès.",
    data,
  });
}
