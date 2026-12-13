const {open} = require('node:fs/promises');

// A separate app-server can synthesize an interrupted turn when it replays
// an unfinished desktop rollout. Consult only lifecycle metadata for that
// exact turn. An abandoned rollout eventually stops counting as live.
async function observedTurn(thread, turn, now = Date.now()) {
  const status = turn?.status;
  if (status !== 'interrupted' || turn.completedAt != null || !thread.path || !turn.id) return turn;
  let file;
  try {
    file = await open(thread.path, 'r');
    const {size} = await file.stat();
    const offset = Math.max(0, size - 512 * 1024);
    const buffer = Buffer.alloc(size - offset);
    const {bytesRead} = await file.read(buffer, 0, buffer.length, offset);
    const lines = buffer.toString('utf8', 0, bytesRead).split('\n');
    let recentEvidence = false, lastResponse, owner;
    for (let i = lines.length - 1; i >= (offset ? 1 : 0); i--) {
      const line = lines[i];
      if (lastResponse && owner && !line.includes(turn.id)) continue;
      let record;
      try { record = JSON.parse(line); } catch { continue; }
      const event = record?.payload;
      if (!event) continue;
      // clock.sleep lacks a turn id. The adjacent usage record identifies its
      // owner. A result or later response supersedes the sleep immediately.
      if (!lastResponse && record.type === 'response_item') {
        lastResponse = record;
        continue;
      }
      if (!event.turn_id) continue;
      if (!owner) owner = event;
      if (event.turn_id !== turn.id || (event.thread_id && event.thread_id !== thread.id)) continue;
      if (record.type === 'event_msg' && event.type === 'turn_aborted') return turn;
      if (record.type === 'event_msg' && event.type === 'task_complete') return {...turn,status:'completed'};
      const age = now - Date.parse(record.timestamp);
      if (age >= 0 && age <= 120000 && (record.type === 'token_usage_record' ||
        (record.type === 'event_msg' && ['task_started','item_started','item_completed'].includes(event.type)))) recentEvidence = true;
    }
    const call = lastResponse?.payload;
    if (call?.type === 'function_call' && call.namespace === 'clock' && call.name === 'sleep' &&
        owner?.turn_id === turn.id && (!owner.thread_id || owner.thread_id === thread.id)) {
      const start = Date.parse(lastResponse.timestamp);
      let duration;
      try { duration = JSON.parse(call.arguments)?.duration_ms; } catch { /* Incomplete record. */ }
      if (Number.isSafeInteger(duration) && duration > 0 && duration <= 43200000 &&
          start <= now && start >= (turn.startedAt || 0) * 1000 && now < start + duration) {
        return {...turn,status:'inProgress',waitUntil:start + duration};
      }
    }
    if (recentEvidence) return {...turn,status:'inProgress'};
  } catch { /* Use the app-server status when local evidence is unavailable. */ }
  finally { if (file) await file.close(); }
  return turn;
}

async function observedTurnStatus(thread, turn, now) {
  return (await observedTurn(thread, turn, now))?.status;
}

module.exports = {observedTurn, observedTurnStatus};
