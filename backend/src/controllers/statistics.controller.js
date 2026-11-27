
import * as service from "../services/statistics.service.js";

export async function getDashboardStatistics(req, res) {
  const data = await service.getDashboardStatistics();

  res.json({ success: true, data });
}

export async function getDailyReport(req, res) {
  const data = await service.getDailyReport(req.query);

  res.json({ success: true, data });
}

export async function getDecisionReport(req, res) {
  const data = await service.getDecisionReport(req.query);

  res.json({ success: true, data });
}

export async function getPeakHourReport(req, res) {
  const data = await service.getPeakHourReport(req.query);

  res.json({ success: true, data });
}

export async function getDenialReasonReport(req, res) {
  const data = await service.getDenialReasonReport(req.query);

  res.json({ success: true, data });
}
