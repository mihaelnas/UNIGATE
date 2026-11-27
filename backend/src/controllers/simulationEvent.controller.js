
import * as service from "../services/simulationEvent.service.js";
import { createCSV } from "../utils/csv.js";

export async function getAll(req, res, next) {
  try {
    const result = await service.getAllEvents(req.query);

    res.status(200).json({
      success: true,
      count: result.count,
      limit: result.limit,
      offset: result.offset,
      data: result.data,
    });
  } catch (error) {
    next(error);
  }
}

export async function getOne(req, res, next) {
  try {
    const event = await service.getEventById(req.params.id);

    res.status(200).json({
      success: true,
      data: event,
    });
  } catch (error) {
    next(error);
  }
}


export async function exportCSV(req, res, next) {
  try {
    const events = await service.exportAllEvents(req.query);

    const headers = [
      "ID",
      "Barrière",
      "Type",
      "Données",
      "Date",
      "Agent ID",
    ];

    const rows = events.map((event) => [
      event.event_id,
      event.barrier_id,
      event.event_type,
      JSON.stringify(event.event_data),
      event.occurred_at,
      event.actor_user_id,
    ]);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="unigate-evenements.csv"'
    );

    res.send(createCSV(headers, rows));
  } catch (error) {
    next(error);
  }
}
