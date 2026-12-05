const router = require("express").Router();
const Session = require("../models/Session");
const S = require("../services/sessions");
const { check, nearby } = require("../services/discovery");
router.use(require("../middleware/authMiddleware"));
router.get("/mine", async (req, res) => {
  const id = req.user.userId;
  res.json(
    (
      await Session.find({ "members.userId": id })
        .sort({ start: -1 })
        .limit(150)
    ).map((s) => S.view(s, id)),
  );
});
router.get("/nearby", async (req, res) => {
  const q = {
    location: nearby(req.query),
    status: "open",
    start: { $gt: new Date() },
  };
  if (req.query.sport && req.query.sport !== "all") q.sport = req.query.sport;
  res.json((await Session.find(q).limit(50)).map(S.summary));
});
router.post("/", async (req, res) =>
  res
    .status(201)
    .json(
      S.view(
        await require("../services/series").createSeries(
          req.user.userId,
          req.body,
        ),
        req.user.userId,
      ),
    ),
);
router.post("/:id/invite", async (req, res) => {
  const id = req.user.userId,
    { playerId, message } = req.body;
  check(
    typeof message === "string" && message.trim() && message.length <= 500,
    "Write an invite of up to 500 characters",
  );
  const s = await S.mutate(req.params.id, id, async (s) => {
    S.owner(s, id);
    S.open(s);
    const existing = s.members.find((m) => m.userId === playerId);
    if (existing) return false;
    s.members.push({
      ...(await S.member(playerId, "invited")),
      invite: message.trim(),
    });
  });
  res.json(S.view(s, id));
});
router.post("/:id/rsvp", async (req, res) => {
  const id = req.user.userId,
    answer = req.body.answer;
  check(
    ["confirmed", "declined", "withdrawn"].includes(answer),
    "Invalid RSVP",
  );
  const s = await S.mutate(req.params.id, id, async (s, m) => {
    if (m?.status === answer) return false;
    S.open(s);
    check(id !== s.organizer, "Cancel the session as organizer", 409);
    if (answer === "confirmed") {
      const full =
        s.members.filter((p) => p.status === "confirmed").length >= s.capacity;
      if (full && m?.status === "waiting") return false;
      const status = full ? "waiting" : answer;
      if (!m) {
        s.members.push(await S.member(id, status));
        m = s.members[s.members.length - 1];
      }
      m.status = status;
      if (full) m.queuedAt = new Date();
    } else {
      check(
        m &&
          (answer === "declined"
            ? m.status === "invited"
            : ["confirmed", "waiting"].includes(m.status)),
        "Invalid transition",
        409,
      );
      const freed = m.status === "confirmed";
      m.status = answer;
      if (freed) {
        const next = s.members
          .filter((p) => p.status === "waiting")
          .sort((a, b) => a.queuedAt - b.queuedAt)[0];
        if (next) next.status = "confirmed";
      }
    }
  });
  res.json(S.view(s, id));
});
router.post("/:id/cancel", async (req, res) => {
  const id = req.user.userId;
  const s = await S.mutate(req.params.id, id, (s) => {
    S.owner(s, id);
    if (s.status === "cancelled") return false;
    S.open(s);
    s.status = "cancelled";
  });
  res.json(S.view(s, id));
});
const results = require("../services/results");
for (const [route, apply] of [
  ["outcome", results.record],
  ["verify", results.confirm],
]) {
  router.post("/:id/" + route, async (req, res) => {
    const id = req.user.userId;
    const session = await S.mutate(req.params.id, id, (s) =>
      apply(s, id, req.body),
    );
    res.json(S.view(session, id));
  });
}
const matching = require("../services/matching");
router.get("/:id/candidates", async (req, res) => {
  const s = await Session.findById(req.params.id);
  check(s, "Session unavailable", 404);
  S.owner(s, req.user.userId);
  try {
    res.json(await matching.candidates(s));
  } catch {
    res
      .status(503)
      .json({
        error:
          "Ranking is temporarily unavailable. Nearby players can still join.",
      });
  }
});
router.post("/:id/feedback", async (req, res) => {
  const id = req.user.userId,
    { player, score } = req.body;
  const s = await S.mutate(req.params.id, id, (s) => {
    check(
      s.status === "completed" &&
        player !== id &&
        [player, id].every((p) => s.outcome.present.includes(p)),
      "Only attending peers can give feedback",
      403,
    );
    check([25, 50, 75, 100].includes(score), "Choose a sportsmanship rating");
    s.feedback = s.feedback.filter((f) => f.by !== id || f.player !== player);
    s.feedback.push({ by: id, player, score });
  });
  res.json(S.view(s, id));
});
router.post("/:id/draft", async (req, res) => {
  const s = await Session.findById(req.params.id);
  check(s, "Session unavailable", 404);
  S.owner(s, req.user.userId);
  S.open(s);
  const target = await S.member(req.body.playerId, "invited");
  let factors = [];
  try {
    factors =
      (await matching.candidates(s)).find(
        (c) => c.candidate_id === target.userId,
      )?.top_factors || [];
  } catch {}
  const time = s.start.toISOString();
  let message =
    "Hi " +
    target.name +
    ", would you like to play " +
    s.sport +
    " at " +
    s.venue +
    " on " +
    time +
    "?";
  try {
    ({ message } = await matching.internal("generate-invite", {
      candidate_name: target.name,
      sport: s.sport,
      proposed_time: time,
      top_factors: factors,
    }));
  } catch {}
  res.json({ message, factors });
});
module.exports = router;
