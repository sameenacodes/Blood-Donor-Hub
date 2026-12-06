// Configurable weights. Acceptance probability joins the score once the ML model is wired in (Phase 5).
export const WEIGHTS = { distance: 0.6, reliability: 0.3, priority: 0.1 };
export const RADIUS_STEPS = [5, 10, 20, Infinity]; // Infinity = city-wide
export const GAP_DAYS_FEMALE = 120;
export const GAP_DAYS = 90; // basic donation-gap safety filter
export const WEIGHTS_ML = { distance: 0.4, reliability: 0.2, acceptance: 0.3, priority: 0.1 };
export function scoreDonor({ distanceKm, stepKm, successful, total, priority, acceptance }, w) {
  const cap = Number.isFinite(stepKm) ? stepKm : 50;
  const dist = Math.max(0, 1 - distanceKm / cap), rel = total > 0 ? successful / total : 0.5;
  const pr = priority === 'CRITICAL' ? 1 : priority === 'URGENT' ? 0.6 : 0.3;
  if (acceptance != null) { const m = w || WEIGHTS_ML; return +(m.distance * dist + m.reliability * rel + m.acceptance * acceptance + m.priority * pr).toFixed(3); }
  const r = w || WEIGHTS; return +(r.distance * dist + r.reliability * rel + r.priority * pr).toFixed(3);
}
