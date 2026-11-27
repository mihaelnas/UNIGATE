
import { asyncHandler } from "../middlewares/asyncHandler.js";
import * as simulationService from "../services/simulation.service.js";

function getActorUserId(req) {
  if (!req.user?.user_id) {
    const error = new Error("Utilisateur authentifié introuvable.");
    error.statusCode = 401;
    throw error;
  }

  return req.user.user_id;
}

export const identifyVehicle = asyncHandler(async (req, res) => {
  const result = await simulationService.identifyVehicle(req.body);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const evaluateAccess = asyncHandler(async (req, res) => {
  const result = await simulationService.evaluateAccess(req.body);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const openBarrierController = asyncHandler(async (req, res) => {
  const result = await simulationService.openBarrier({
    ...req.body,
    operator_user_id: getActorUserId(req),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const confirmPassageController = asyncHandler(async (req, res) => {
  const result = await simulationService.confirmPassage({
    ...req.body,
    operator_user_id: getActorUserId(req),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const manualOpenBarrierController = asyncHandler(async (req, res) => {
  const result = await simulationService.manualOpenBarrier({
    ...req.body,
    operator_user_id: getActorUserId(req),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const manualCloseBarrierController = asyncHandler(async (req, res) => {
  const result = await simulationService.manualCloseBarrier({
    ...req.body,
    operator_user_id: getActorUserId(req),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const clearBarrierObstructionController = asyncHandler(
  async (req, res) => {
    const result = await simulationService.clearBarrierObstruction({
      ...req.body,
      operator_user_id: getActorUserId(req),
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }
);
