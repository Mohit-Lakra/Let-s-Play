require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");
const Profile = require("../models/PlayerProfile");
const bcrypt = require("bcrypt");

async function seed() {
  const uri =
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017/letsplay_demo";
  await mongoose.connect(uri);
  if (!mongoose.connection.name.endsWith("_demo"))
    throw Error("Use a dedicated database ending in _demo");
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 10)
    throw Error("Set DEMO_PASSWORD (10+ characters)");
  const Session = require("../models/Session");
  await Session.init();
  const passwordHash = await bcrypt.hash(password, 10);
  for (const [i, name] of [
    "Mira",
    "Dev",
    "Aman",
    "Nisha",
    "Kabir",
    "Tara",
  ].entries()) {
    const email = name.toLowerCase() + "@letsplay.example";
    const user = await User.findOneAndUpdate(
      { email },
      { $setOnInsert: { name, email, passwordHash } },
      { upsert: true, returnDocument: "after" },
    );
    await Profile.updateOne(
      { userId: user.id },
      {
        $setOnInsert: {
          sports: ["football", "badminton"],
          preferredLocation: {
            type: "Point",
            coordinates: [77.21 + i / 1000, 28.61],
          },
          availability: [{ day: "sat", startTime: "08:00", endTime: "19:00" }],
        },
      },
      { upsert: true },
    );
    if (i === 0) {
      const start = new Date();
      start.setUTCDate(start.getUTCDate() + (6 - start.getUTCDay() + 7) % 7);
      start.setUTCHours(10, 30, 0, 0);
      if (+start <= Date.now()) start.setUTCDate(start.getUTCDate()+7);
      await require("../services/sessions").create(user.id, {
        key: "demo-court-" + start.toISOString().slice(0,10),
        sport: "badminton", venue: "Community badminton court", capacity: 4,
        start, end: new Date(+start + 7200000), location: [77.21,28.61], timezone: "Asia/Kolkata"
      });
    }
  }
}
seed()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
