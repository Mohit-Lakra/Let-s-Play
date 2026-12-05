const axios = require("axios");
const Session = require("../models/Session");
const Profile = require("../models/PlayerProfile");
async function internal(path, data) {
  return (
    await axios.post(
      (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000") +
        "/internal/" +
        path,
      data,
      {
        timeout: 6500,
        headers: { "x-internal-key": process.env.INTERNAL_API_KEY },
      },
    )
  ).data;
}
async function standings(sport) {
  const history = await Session.find({ sport, status: "completed" })
    .sort({ "outcome.confirmedAt": 1, _id: 1 })
    .lean();
  if (!history.length) return {};
  const events = history.map((s) => ({
    players: s.members
      .filter((m) => m.status === "confirmed")
      .map((m) => m.userId),
    teams: [s.roster?.a || [], s.roster?.b || []],
    winner: s.outcome.winner,
    present: s.outcome.present,
    feedback: Object.fromEntries(
      s.members.map((m) => [
        m.userId,
        (s.feedback || [])
          .filter((f) => f.player === m.userId)
          .map((f) => f.score),
      ]),
    ),
  }));
  return internal("standings", { events });
}
function localSlot(date, zone) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    day: parts.weekday.toLowerCase(),
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}
function overlap(slots, s) {
  if (!slots?.length) return 0;
  const a = localSlot(s.start, s.timezone),
    duration = (s.end - s.start) / 60000;
  const days = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const minute = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  let best = 0;
  for (const slot of slots) {
    const offset =
      ((days.indexOf(slot.day) - days.indexOf(a.day) + 7) % 7) * 1440;
    best = Math.max(
      best,
      Math.min(a.minute + duration, offset + minute(slot.endTime)) -
        Math.max(a.minute, offset + minute(slot.startTime)),
    );
  }
  return best / duration;
}
async function candidates(s) {
  const profiles = await Profile.aggregate([
    {
      $geoNear: {
        near: s.location.toObject(),
        distanceField: "meters",
        maxDistance: 50000,
        spherical: true,
        query: { sports: s.sport },
      },
    },
    { $limit: 150 },
  ]);
  const eligible = profiles.filter(
    (p) => !s.members.some((m) => m.userId === String(p.userId)),
  );
  if (!eligible.length) return [];
  await Profile.populate(eligible, { path: "userId", select: "name" });
  const ratings = await standings(s.sport);
  const skill = (id) =>
    Math.max(0, Math.min(100, 50 + ((ratings[id]?.elo ?? 1000) - 1000) / 10));
  const rows = eligible
    .filter((p) => p.userId)
    .map((p) => ({
      candidate_id: String(p.userId._id),
      distance_km: p.meters / 1000,
      rating_overall: skill(p.userId._id),
      behavior: ratings[p.userId._id]?.behavior ?? 50,
      reliability: ratings[p.userId._id]?.reliability ?? 67,
      availability_overlap: overlap(p.availability, s),
    }));
  const { ranked } = await internal("rank", {
    requester_id: s.organizer,
    requester_rating_overall: skill(s.organizer),
    candidates: rows,
  });
  return ranked
    .slice(0, 12)
    .map((r) => ({
      ...r,
      name: eligible.find((p) => String(p.userId?._id) === r.candidate_id)
        .userId.name,
      history: ratings[r.candidate_id] || null,
    }));
}
module.exports = { internal, standings, candidates, overlap };
