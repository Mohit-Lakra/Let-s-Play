// Place strongest players first on the lower-total team with a free spot.
function balance(players) {
  const ordered = [...players].sort(
    (a, b) => b.skill - a.skill || a.userId.localeCompare(b.userId),
  );
  const teams = [[], []],
    total = [0, 0],
    size = ordered.length / 2;
  for (const player of ordered) {
    const pick =
      teams[0].length >= size || (teams[1].length < size && total[1] < total[0])
        ? 1
        : 0;
    teams[pick].push(player.userId);
    total[pick] += player.skill;
  }
  return { a: teams[0], b: teams[1] };
}
async function updateRoster(s) {
  const confirmed = s.members.filter((m) => m.status === "confirmed");
  if (
    s.roster &&
    confirmed.length === s.capacity &&
    confirmed.every((m) => [...s.roster.a, ...s.roster.b].includes(m.userId))
  )
    return;
  if (confirmed.length !== s.capacity) {
    if (s.roster) {
      s.roster = null;
      s.rosterVersion++;
    }
    return;
  }
  const ratings = await require("./matching").standings(s.sport);
  const players = confirmed.map((m) => ({
    userId: m.userId,
    skill: ratings[m.userId]?.elo ?? 1000,
  }));
  s.roster = balance(players);
  s.rosterVersion++;
}
module.exports = { balance, updateRoster };
