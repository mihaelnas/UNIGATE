
import * as service from "../services/unknownVehicle.service.js";

function actorId(req) {
    if (!req.user?.user_id) {
        throw Object.assign(
            new Error("Utilisateur authentifié introuvable."),
            { statusCode: 401 }
        );
    }

    return req.user.user_id;
}

export async function getRequests(req, res) {
    const data = await service.getRequests(req.query);

    res.status(200).json({
        success: true,
        count: data.length,
        data
    });
}

export async function getRequest(req, res) {
    const data = await service.getRequest(req.params.id);

    res.status(200).json({
        success: true,
        data
    });
}

export async function createRequest(req, res) {
    const data = await service.createRequest(req.body, actorId(req));

    res.status(201).json({
        success: true,
        message: "Demande de traitement créée.",
        data
    });
}

export async function decideRequest(req, res) {
    const data = await service.decideRequest(
        req.params.id,
        req.body,
        actorId(req)
    );

    res.status(200).json({
        success: true,
        message: "Décision enregistrée.",
        data
    });
}
