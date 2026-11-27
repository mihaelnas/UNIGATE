
import * as service from "../services/barrier.service.js";

export async function listBarriers(req, res) {
  const data = await service.listBarriers();

  res.json({
    success: true,
    data,
  });
}

export async function changeBarrierStatus(req, res) {
  const barrier = await service.changeBarrierStatus(
    req.params.barrierId,
    req.body.is_enabled,
    req.user.user_id
  );

  res.json({
    success: true,
    message: "Configuration de la barrière mise à jour.",
    data: barrier,
  });
}
