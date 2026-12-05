const router = require("express").Router();
const Profile = require("../models/PlayerProfile");
const auth = require("../middleware/authMiddleware");
const { check, point, nearby, sports } = require("../services/discovery");
router.use(auth);
router.get("/me", async (req, res) =>
  res.json(await Profile.findOne({ userId: req.user.userId })),
);
router.post("/", async (req, res) => {
  const body = req.body,
    updates = {};
  if (body.sports) {
    check(
      Array.isArray(body.sports) &&
        body.sports.every((s) => sports.includes(s)),
      "Unknown sport",
    );
    updates.sports = [...new Set(body.sports)];
  }
  if (body.preferredLocation)
    updates.preferredLocation = point(body.preferredLocation);
  if (body.availability) {
    check(
      Array.isArray(body.availability) &&
        body.availability.every(
          (a) =>
            [a.startTime, a.endTime].every((t) =>
              /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
            ) && a.startTime < a.endTime,
        ),
      "Invalid availability",
    );
    updates.availability = body.availability;
  }
  const existing = await Profile.findOne({ userId: req.user.userId });
  check(existing || updates.preferredLocation, "Set your location first");
  const profile = await Profile.findOneAndUpdate(
    { userId: req.user.userId },
    { $set: updates },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
  res.json(profile);
});
router.get("/nearby", async (req, res) => {
  const q = {
    preferredLocation: nearby(req.query),
    userId: { $ne: req.user.userId },
  };
  if (req.query.sport && req.query.sport !== "all") q.sports = req.query.sport;
  if (req.query.day) q["availability.day"] = req.query.day;
  if (req.query.minSkill)
    q["ratings.skill"] = { $gte: Number(req.query.minSkill) };
  const players = await Profile.find(q)
    .populate("userId", "name")
    .limit(50)
    .lean();
  res.json(
    players
      .filter((p) => p.userId)
      .map((p) => ({
        userId: p.userId,
        sports: p.sports,
        ratings: p.ratings,
        area: p.preferredLocation.coordinates.map(
          (v) => Math.round(v * 100) / 100,
        ),
      })),
  );
});
module.exports = router;
