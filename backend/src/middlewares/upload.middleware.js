import multer from "multer";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function hasValidSignature(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer)) return false;

  if (mimetype === "image/jpeg") {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimetype === "image/png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    );
  }

  if (mimetype === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

const multerUpload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
  },

  fileFilter(req, file, callback) {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      const error = new Error(
        "Format image non accepté. Utilisez JPG, PNG ou WEBP."
      );
      error.statusCode = 400;
      return callback(error);
    }

    callback(null, true);
  },
}).single("image");

export function uploadPlateImage(req, res, next) {
  multerUpload(req, res, (error) => {
    if (error) return next(error);
    if (!req.file) return next();

    if (!hasValidSignature(req.file.buffer, req.file.mimetype)) {
      const invalidImage = new Error(
        "Le contenu du fichier ne correspond pas à son format déclaré."
      );
      invalidImage.statusCode = 400;
      return next(invalidImage);
    }

    next();
  });
}