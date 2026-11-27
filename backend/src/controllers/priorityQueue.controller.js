
import * as priorityQueueService from "../services/priorityQueue.service.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

export const enqueue = asyncHandler(async (req, res) => {
  const result = await priorityQueueService.enqueue(req.body);

  return res.status(result.already_queued ? 200 : 201).json(result);
});

export const getQueue = asyncHandler(async (req, res) => {
  const result = await priorityQueueService.getQueue(
    req.query.direction
  );

  return res.status(200).json(result);
});

export const callNext = asyncHandler(async (req, res) => {
  const result = await priorityQueueService.callNext(
    req.body.direction
  );

  return res.status(200).json(result);
});

export const cancelQueueEntry = asyncHandler(async (req, res) => {
  const result = await priorityQueueService.cancelQueueEntry(
    req.params.queueId
  );

  return res.status(200).json(result);
});
