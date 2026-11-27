import * as authService from "../services/auth.service.js";

export async function bootstrap(req, res, next) {
  try {
    const result = await authService.bootstrapAdmin(
      req.body,
      req.headers["x-bootstrap-token"]
    );

    res.status(201).json({
      success: true,
      message: "Compte administrateur initialisé.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);

    res.status(200).json({
      success: true,
      message: "Connexion réussie.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

export async function setPassword(req, res, next) {
  try {
    const result = await authService.setUserPassword(
      req.params.id,
      req.body.password
    );

    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
}
