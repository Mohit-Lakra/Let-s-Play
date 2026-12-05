// Older requests remain readable by their creator after migrating to sessions.
const router = require("express").Router();
const Request = require("../models/PlayRequest");
router.use(require("../middleware/authMiddleware"));
router.get("/", async (req, res) =>
  res.json(
    await Request.find({ requesterId: req.user.userId })
      .sort({ createdAt: -1 })
      .limit(100),
  ),
);
router.post("/", (req, res) =>
  res.status(410).json({ error: "Create a session at /api/sessions" }),
);
router.post("/:id/select", (req, res) =>
  res.status(410).json({ error: "Use session invitations and RSVPs" }),
);
module.exports = router;
