const Session = require("../models/Session");
const User = require("../models/User");
const Profile = require("../models/PlayerProfile");
const { check, sports, point } = require("./discovery");
async function member(userId, status) {
  const [user, profile] = await Promise.all([
    User.findById(userId),
    Profile.findOne({ userId }),
  ]);
  check(user, "Player unavailable", 404);
  return {
    userId: String(user._id),
    name: user.name,
    skill: profile?.ratings?.skill ?? 70,
    status,
  };
}
function summary(s) {
  return {
    id: s.id,
    sport: s.sport,
    venue: s.venue,
    start: s.start,
    end: s.end,
    capacity: s.capacity,
    status: s.status,
    confirmed: s.members.filter((m) => m.status === "confirmed").length,
  };
}
function view(s, userId) {
  const mine = s.members.find((m) => m.userId === userId);
  const organizer = s.organizer === userId;
  const participant = organizer || mine?.status === "confirmed";
  return {
    ...summary(s),
    organizer,
    viewerId: userId,
    myStatus: mine?.status,
    invite: mine?.invite,
    members: participant
      ? s.members
          .filter((m) => organizer || m.status === "confirmed")
          .map(({ userId, name, status }) => ({ userId, name, status }))
      : [],
    roster: participant ? s.roster : null,
    rosterVersion: s.rosterVersion,
    outcome: participant ? s.outcome : null,
    remindedAt:
      s.status === "open" && ["invited", "confirmed"].includes(mine?.status)
        ? mine.remindedAt
        : null,
  };
}
async function create(userId, b) {
  const start = new Date(b.start),
    end = new Date(b.end);
  check(
    sports.includes(b.sport) &&
      typeof b.venue === "string" &&
      b.venue.trim() &&
      b.venue.length <= 100,
    "Choose a sport and venue",
  );
  check(
    start > Date.now() && end > start && end - start <= 86400000,
    "Choose a future session of up to one day",
  );
  check(
    Number.isInteger(b.capacity) &&
      b.capacity >= 2 &&
      b.capacity <= 40 &&
      b.capacity % 2 === 0,
    "Choose an even capacity from 2 to 40",
  );
  check(
    typeof b.key === "string" && /^[\w-]{8,100}$/.test(b.key),
    "Request key required",
  );
  const doc = {
    organizer: userId,
    creationKey: b.key,
    series: b.series,
    sport: b.sport,
    venue: b.venue.trim(),
    start,
    end,
    capacity: b.capacity,
    location: point(b.location),
    timezone: b.timezone || "UTC",
    members: [await member(userId, "confirmed")],
  };
  try {
    return await Session.create(doc);
  } catch (e) {
    if (e.code === 11000)
      return Session.findOne({ organizer: userId, creationKey: b.key });
    throw e;
  }
}
async function mutate(id, userId, action) {
  for (let i = 0; i < 12; i++) {
    const session = await Session.findById(id);
    check(session, "Session unavailable", 404);
    const changed = await action(
      session,
      session.members.find((m) => m.userId === userId),
    );
    if (changed === false) return session;
    if (session.status === "open")
      await require("./roster").updateRoster(session);
    try {
      await session.save();
      const io = require("./sockets").getIo();
      if (io)
        io.to(session.members.map((m) => "user:" + m.userId)).emit(
          "session:changed",
          { id: session.id, version: session.__v },
        );
      return session;
    } catch (e) {
      if (e.name !== "VersionError") throw e;
    }
  }
  check(false, "Session changed. Refresh and try again.", 409);
}
function open(s) {
  check(s.status === "open" && s.start > Date.now(), "Session is closed", 409);
}
function owner(s, id) {
  check(s.organizer === id, "Organizer access required", 403);
}
module.exports = { member, summary, view, create, mutate, open, owner };
