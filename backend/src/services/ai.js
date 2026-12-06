// Optional ML helper: returns null when the AI service is down so matching still works (rule-based score).
export async function predictAcceptanceBatch(items) {
  try {
    const x = await fetch(process.env.AI_SERVICE_URL + '/api/predict-acceptance-batch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(3000), body: JSON.stringify({ items }) });
    if (!x.ok) return null; const j = await x.json();
    return Array.isArray(j.probabilities) && j.probabilities.length === items.length ? j.probabilities : null;
  } catch { return null; }
}
