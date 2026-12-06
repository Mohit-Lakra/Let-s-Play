import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const require = createRequire(process.env.PLAYWRIGHT_MODULES + "/package.json");
const { _android } = require("playwright-core");
const origin = "https://lets-play-node-server.onrender.com";
const run = randomUUID(), venue = "Android release check " + run.slice(0, 8);
const location = [77.215, 28.613];

async function request(path, { token, body } = {}) {
  const response = await fetch(origin + "/api" + path, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body && { "Content-Type": "application/json" }),
      ...(token && { Authorization: "Bearer " + token }),
    },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw new Error(path + " returned HTTP " + response.status);
  return response.json();
}

async function player(role) {
  const email = role + "-" + run + "@example.test";
  const password = randomBytes(24).toString("hex");
  const { token } = await request("/auth/signup", {
    body: { name: role + " " + run.slice(0, 8), email, password },
  });
  await request("/profile", { token, body: { sports: ["tennis"], preferredLocation: location } });
  return { token, email, password };
}

const [device] = await _android.devices();
if (!device) throw new Error("An attached emulator is required");
let host, guest, session;
try {
  host = await player("Organizer");
  guest = await player("Participant");
  session = await request("/sessions", { token: host.token, body: {
    key: run, sport: "tennis", capacity: 2, venue, location, timezone: "UTC",
    start: new Date(Date.now() + 7200000), end: new Date(Date.now() + 10800000),
  } });
  const base = "/sessions/" + session.id;
  const { userId } = await request("/profile/me", { token: guest.token });
  let page;
  for (let attempt = 0; ; attempt++) {
    try {
      const view = await device.webView({ pkg: "dev.letsplay.sports", timeout: 60000 });
      page = await view.page();
      page.setDefaultTimeout(60000);
      if (!await page.getByPlaceholder("Email Address").isVisible())
        await page.getByRole("button", {name: "Start Playing Now"}).click();
      await page.getByPlaceholder("Email Address").waitFor();
      break;
    } catch (error) {
      if (attempt >= 2 || !/closed|detached/i.test(error.message)) throw error;
    }
  }
  await page.getByPlaceholder("Email Address").fill(guest.email);
  await page.getByPlaceholder("Password").fill(guest.password);
  await page.getByRole("button", {name: "Login", exact: true}).click();
  await page.getByRole("heading", {name: "Your games"}).waitFor();
  await page.getByRole("button", {name: "Discover", exact: true}).click();
  await page.locator("select").filter({has: page.getByRole("option", { name: "tennis", exact: true })}).selectOption("tennis");
  await page.getByRole("heading", {name: venue}).waitFor();
  console.log("Android signed in and discovered the hosted game.");
  await page.getByRole("button", {name: "Games", exact: true}).click();
  await request(base + "/invite", {token: host.token, body: {playerId: userId, message: "Join the release verification game?"}});
  await page.getByRole("button", {name: "Accept invite"}).click();
  await page.getByRole("button", {name: "Game details"}).click();
  await page.getByRole("heading", {name: "Teams · version 1"}).waitFor();
  const [saved] = await request("/sessions/mine", {token: guest.token});
  assert.equal(saved.confirmed, 2);
  assert.equal(new Set([...saved.roster.a, ...saved.roster.b]).size, 2);
  console.log("Android accepted the invitation and displayed the persisted two-player roster.");
} finally {
  try {
    if (session) await request("/sessions/" + session.id + "/cancel", {token: host.token, body: {}});
    for (const player of [host, guest].filter(Boolean))
      await request("/profile", {token: player.token, body: {sports: []}});
  } finally {
    execFileSync("adb", ["shell", "am", "force-stop", "dev.letsplay.sports"]);
    await device.close();
  }
}
