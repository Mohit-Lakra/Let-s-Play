const { Server } = require("socket.io");
const { verify } = require("../middleware/authMiddleware");
let io;
function init(server, cors) {
  io = new Server(server, { cors });
  io.use((socket, next) => {
    try {
      socket.data.identity = verify(socket.handshake.auth.token);
      next();
    } catch {
      next(new Error("Sign in to continue"));
    }
  });
  io.on("connection", (socket) => {
    const { userId, exp } = socket.data.identity;
    socket.join("user:" + userId);
    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, exp * 1000 - Date.now()),
    );
    socket.on("disconnect", () => clearTimeout(timer));
  });
}
module.exports = { init, getIo: () => io };
