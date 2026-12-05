const Session = require("../models/Session");
const { mutate } = require("./sessions");
async function sendDue(now = new Date()) {
  const due = await Session.find({
    status: "open",
    start: { $gt: now, $lte: new Date(+now + 24 * 3600000) },
    members: {
      $elemMatch: {
        status: { $in: ["invited", "confirmed"] },
        remindedAt: null,
      },
    },
  })
    .select("_id")
    .limit(200);
  for (const doc of due) {
    await mutate(doc.id, null, (s) => {
      if (s.status !== "open" || s.start <= now) return false;
      const pending = s.members.filter(
        (m) => ["confirmed", "invited"].includes(m.status) && !m.remindedAt,
      );
      if (!pending.length) return false;
      for (const m of pending) m.remindedAt = now;
    });
  }
}
function start() {
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      await sendDue();
    } catch {
      console.error("Reminder scan failed");
    } finally {
      busy = false;
    }
  };
  tick();
  return setInterval(tick, 60000).unref();
}
module.exports = { sendDue, start };
