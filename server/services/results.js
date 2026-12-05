const { check } = require("./discovery");
function record(s, id, b) {
  check(s.organizer === id, "Organizer access required", 403);
  check(
    s.end <= Date.now() && s.status !== "cancelled",
    "Record the result after play ends",
    409,
  );
  const players = s.members.filter((m) => m.status === "confirmed");
  check(
    Array.isArray(b.present) &&
      b.present.every((p) => players.some((m) => m.userId === p)),
    "Invalid attendance",
  );
  check(
    ["A", "B", "draw", "unplayed"].includes(b.winner),
    "Choose a valid outcome",
  );
  check(
    b.winner === "unplayed" || (s.roster && b.present.length >= 2),
    "A roster and attendance are required",
  );
  const present = [...new Set(b.present)].sort();
  if (
    s.outcome?.winner === b.winner &&
    JSON.stringify(s.outcome.present) === JSON.stringify(present)
  )
    return false;
  s.outcome = {
    revision: (s.outcome?.revision || 0) + 1,
    winner: b.winner,
    present,
    by: id,
    recordedAt: new Date(),
    confirmedBy: null,
  };
  s.status = "reported";
  s.outcomeLog.push({ ...s.outcome });
}
function confirm(s, id, body) {
  check(
    s.organizer !== id &&
      s.members.some((m) => m.userId === id && m.status === "confirmed"),
    "Another participant must confirm",
    403,
  );
  check(
    body.revision === s.outcome?.revision,
    "Result changed. Refresh before confirming.",
    409,
  );
  if (s.status === "completed") return false;
  check(s.status === "reported", "A result is required", 409);
  s.outcome = { ...s.outcome, confirmedBy: id, confirmedAt: new Date() };
  s.outcomeLog.push({ ...s.outcome });
  s.status = "completed";
}
module.exports = { record, confirm };
