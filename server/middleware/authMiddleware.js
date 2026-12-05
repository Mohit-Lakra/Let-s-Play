const jwt = require("jsonwebtoken");
function verify(token) {
  const claims = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ["HS256"],
  });
  if (!/^[a-f0-9]{24}$/.test(claims.userId)) throw Error("Invalid identity");
  return claims;
}
function authenticate(req, res, next) {
  try {
    req.user = verify((req.get("Authorization") || "").replace(/^Bearer /, ""));
    next();
  } catch {
    res.status(401).json({ error: "Sign in to continue" });
  }
}
module.exports = Object.assign(authenticate, { verify });
