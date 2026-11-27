import { asyncHandler } from "../middlewares/asyncHandler.js";
import { recognizePlate } from "../services/ocr.service.js";

export const recognizePlateImage = asyncHandler(
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Veuillez fournir une image dans le champ image.",
      });
    }

    const result = await recognizePlate(req.file.buffer);

    return res.status(200).json({
      success: true,
      message: result.plate_number
        ? "Reconnaissance terminée. Confirmation manuelle requise."
        : "Aucune plaque n'a pu être reconnue.",
      data: result,
    });
  }
);