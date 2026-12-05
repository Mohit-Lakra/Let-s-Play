const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { once } = require("node:events");
const { io } = require("../../client/node_modules/socket.io-client");
const Session = require("../models/Session");
const base = process.env.TEST_API || "http://127.0.0.1:5000";
async function call(path, token, body, expected = 200) {
  const response = await fetch(base + "/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, expected, path + " " + JSON.stringify(data));
  return data;
}
async function main() {
  assert.ok(
    new URL(process.env.MONGO_URI).pathname.endsWith("_test"),
    "Use an isolated test database",
  );
  await mongoose.connect(process.env.MONGO_URI);
  const run = crypto.randomUUID(),
    accounts = [];
  for (const name of ["Host", "Player", "Reserve"]) {
    const email = name + run + "@example.test",
      password = "test-sports123";
    await call("/auth/signup", null, { name, email, password }, 201);
    const { token } = await call("/auth/login", null, { email, password });
    const id = JSON.parse(Buffer.from(token.split(".")[1], "base64url")).userId;
    accounts.push({ id, token });
    await call("/profile", token, {
      sports: ["football"],
      preferredLocation: [77.2, 28.6],
    });
  }
  const [host, player, reserve] = accounts;
  const nearby = await call(
    "/profile/nearby?lng=77.2&lat=28.6&radius=1",
    host.token,
  );
  assert.ok(nearby.some((p) => p.userId._id === player.id));
  assert.ok(nearby.every((p) => !p.preferredLocation && !p.userId.email));
  const start = new Date(Date.now() + 7200000),
    end = new Date(+start + 3600000);
  const body = {
    key: run,
    sport: "football",
    venue: "Test court",
    location: [77.2, 28.6],
    capacity: 2,
    start,
    end,
    weeks: 2,
    timezone: "Asia/Kolkata",
  };
  const s = await call("/sessions", host.token, body, 201),
    path = "/sessions/" + s.id;
  assert.equal((await call("/sessions", host.token, body, 201)).id, s.id);
  assert.equal((await call("/sessions/mine", host.token)).length, 2);
  assert.ok(
    (await call(path + "/candidates", host.token)).some(
      (p) => p.candidate_id === player.id,
    ),
  );
  const draft = await call(path + "/draft", host.token, {
    playerId: player.id,
  });
  assert.ok(draft.message.length > 0);
  assert.equal((await call("/sessions/mine", player.token)).length, 0);
  const socket = io(base, {
    auth: { token: player.token },
    timeout: 4000,
    reconnection: false,
  });
  try {
    await once(socket, "connect", { signal: AbortSignal.timeout(6000) });
    const notified = once(socket, "session:changed", {
      signal: AbortSignal.timeout(6000),
    });
    await call(path + "/invite", host.token, {
      playerId: player.id,
      message: draft.message,
    });
    assert.equal((await notified)[0].id, s.id);
  } finally {
    socket.close();
  }
  await call(path + "/cancel", reserve.token, {}, 403);
  const replies = await Promise.all(
    [player, reserve].map((m) =>
      call(path + "/rsvp", m.token, { answer: "confirmed" }),
    ),
  );
  assert.deepEqual(replies.map((r) => r.myStatus).sort(), [
    "confirmed",
    "waiting",
  ]);
  let current = (await call("/sessions/mine", host.token)).find(
    (x) => x.id === s.id,
  );
  assert.equal(current.confirmed, 2);
  assert.equal(current.rosterVersion, 1);
  const winner = replies[0].myStatus === "confirmed" ? player : reserve;
  const promoted = winner === player ? reserve : player;
  await call(path + "/rsvp", winner.token, { answer: "withdrawn" });
  current = (await call("/sessions/mine", host.token)).find(
    (x) => x.id === s.id,
  );
  assert.equal(current.confirmed, 2);
  assert.equal(current.rosterVersion, 2);
  assert.deepEqual(
    [...current.roster.a, ...current.roster.b].sort(),
    [host.id, promoted.id].sort(),
  );
  await require("../services/reminders").sendDue();
  assert.ok((await call("/sessions/mine", promoted.token))[0].remindedAt);
  await Session.updateOne(
    { _id: s.id },
    {
      $set: {
        start: new Date(Date.now() - 7200000),
        end: new Date(Date.now() - 3600000),
      },
    },
  );
  await call(path + "/outcome", host.token, {
    winner: "A",
    present: [host.id, promoted.id],
  });
  await call(path + "/verify", promoted.token, { revision: 1 });
  await call(path + "/verify", promoted.token, { revision: 1 });
  const table = await require("../services/matching").standings("football");
  assert.equal(table[host.id].games, 1);
  assert.notEqual(table[host.id].elo, 1000);
  console.log(
    "PASS accounts, geographic privacy, series retry, ranked draft, private event, RSVP race, promotion, roster, reminder, outcome and Elo",
  );
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
