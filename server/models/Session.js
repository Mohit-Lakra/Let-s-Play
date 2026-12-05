const mongoose = require("mongoose");
const { Schema } = mongoose;
const member = new Schema(
  {
    userId: { type: String, required: true },
    name: String,
    status: String,
    skill: Number,
    invite: String,
    queuedAt: Date,
    remindedAt: Date,
  },
  { _id: false },
);
const schema = new Schema(
  {
    organizer: { type: String, required: true },
    creationKey: { type: String, required: true },
    sport: String,
    venue: String,
    location: {
      type: { type: String, default: "Point" },
      coordinates: [Number],
    },
    start: Date,
    end: Date,
    timezone: String,
    capacity: Number,
    status: { type: String, default: "open" },
    members: [member],
    roster: { type: Schema.Types.Mixed, default: null },
    rosterVersion: { type: Number, default: 0 },
    outcome: { type: Schema.Types.Mixed, default: null },
    feedback: [Schema.Types.Mixed],
    outcomeLog: [Schema.Types.Mixed],
    series: String,
  },
  { timestamps: true, optimisticConcurrency: true },
);
schema.index({ location: "2dsphere" });
schema.index({ organizer: 1, creationKey: 1 }, { unique: true });
schema.index({ "members.userId": 1, start: 1 });
module.exports = mongoose.model("Session", schema);
