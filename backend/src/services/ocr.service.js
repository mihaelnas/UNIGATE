import { createWorker } from "tesseract.js";

let workerPromise = null;
let recognitionQueue = Promise.resolve();

async function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const worker = await createWorker("eng");

      await worker.setParameters({
        tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -",
        preserve_interword_spaces: "1",
      });

      return worker;
    })().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }

  return workerPromise;
}

function normalizePlate(text) {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractPlate(text) {
  const lines = text
    .split(/\r?\n/)
    .map(normalizePlate)
    .filter(Boolean);

  const candidates = lines.filter((line) => {
    const compact = line.replace(/[\s-]/g, "");

    return (
      compact.length >= 4 &&
      compact.length <= 12 &&
      /[A-Z]/.test(compact) &&
      /\d/.test(compact)
    );
  });

  return candidates[0] || normalizePlate(text).replace(/\s+/g, " ");
}

async function performRecognition(imageBuffer) {
  const worker = await getWorker();

  const {
    data: { text, confidence },
  } = await worker.recognize(imageBuffer);

  const plate = extractPlate(text);

  return {
    plate_number: plate || null,
    confidence: Number(confidence.toFixed(2)),
    raw_text: text.trim(),
    requires_manual_confirmation: true,
  };
}

export function recognizePlate(imageBuffer) {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    const error = new Error("Image invalide ou manquante.");
    error.statusCode = 400;
    return Promise.reject(error);
  }

  const task = recognitionQueue.then(() =>
    performRecognition(imageBuffer)
  );

  recognitionQueue = task.catch(() => {});

  return task;
}

export async function terminateOCRWorker() {
  await recognitionQueue;

  if (!workerPromise) return;

  try {
    const worker = await workerPromise;
    await worker.terminate();
  } finally {
    workerPromise = null;
  }
}