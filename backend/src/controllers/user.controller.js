
import * as service from "../services/user.service.js";

export async function getUsers(req, res) {
  const users = await service.getUsers(req.query);

  res.status(200).json({
    success: true,
    count: users.length,
    data: users
  });
}

export async function getUser(req, res) {
  const user = await service.getUser(req.params.id);

  res.status(200).json({
    success: true,
    data: user
  });
}

export async function createUser(req, res) {
  const user = await service.createUser(req.body);

  res.status(201).json({
    success: true,
    message: "Utilisateur créé avec succès.",
    data: user
  });
}

export async function updateUser(req, res) {
  const user = await service.updateUser(
    req.params.id,
    req.body
  );

  res.status(200).json({
    success: true,
    message: "Utilisateur modifié avec succès.",
    data: user
  });
}

export async function deactivateUser(req, res) {
  const result = await service.deactivateUser(req.params.id);

  res.status(200).json({
    success: true,
    ...result
  });
}
