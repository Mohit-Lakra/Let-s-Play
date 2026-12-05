const { Temporal } = require("@js-temporal/polyfill");
const { check } = require("./discovery");
const { create } = require("./sessions");
async function createSeries(id, body) {
  const count = body.weeks ?? 1;
  check(
    Number.isInteger(count) && count >= 1 && count <= 12,
    "Choose one to twelve weeks",
  );
  let first;
  try {
    first = Temporal.Instant.from(body.start).toZonedDateTimeISO(
      body.timezone || "UTC",
    );
  } catch {
    check(false, "Invalid start time or timezone");
  }
  const duration = new Date(body.end) - new Date(body.start);
  let session;
  for (let week = 0; week < count; week++) {
    const start = new Date(first.add({ weeks: week }).epochMilliseconds);
    const result = await create(id, {
      ...body,
      key: week ? body.key + "-" + week : body.key,
      series: count > 1 ? body.key : null,
      start,
      end: new Date(start.getTime() + duration),
    });
    if (!week) session = result;
  }
  return session;
}
module.exports = { createSeries };
