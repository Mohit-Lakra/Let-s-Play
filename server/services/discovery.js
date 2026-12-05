const sports = [
  "football",
  "badminton",
  "tennis",
  "cricket",
  "basketball",
  "volleyball",
];
function check(value, message, status = 400) {
  if (!value) throw Object.assign(new Error(message), { status });
}
function point(coordinates) {
  check(
    Array.isArray(coordinates) &&
      coordinates.length === 2 &&
      coordinates.every(Number.isFinite) &&
      Math.abs(coordinates[0]) <= 180 &&
      Math.abs(coordinates[1]) <= 90,
    "Choose a valid location",
  );
  return { type: "Point", coordinates };
}
function nearby(query) {
  const radius = Number(query.radius ?? 15);
  check(radius > 0 && radius <= 100, "Radius must be within 100 km");
  check(
    query.lng !== undefined &&
      query.lat !== undefined &&
      query.lng !== "" &&
      query.lat !== "",
    "Location required",
  );
  return {
    $near: {
      $geometry: point([Number(query.lng), Number(query.lat)]),
      $maxDistance: radius * 1000,
    },
  };
}
module.exports = { sports, check, point, nearby };
