const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
// cors() allows our React frontend (which will run on a different port) to communicate with this backend.
if (!process.env.JWT_SECRET || !process.env.INTERNAL_API_KEY)
  throw Error("JWT_SECRET and INTERNAL_API_KEY are required");
const allowed = (
  process.env.CLIENT_ORIGINS ||
  "http://localhost:5173,https://localhost,https://let-s-play-fa9i.vercel.app"
)
  .split(",")
  .map((origin) => origin.trim());
const corsOptions = { origin: allowed };
app.use(cors(corsOptions));
// express.json() allows us to read JSON data sent in the request body (e.g., when a user signs up).
app.use(express.json());

// Routes
const authRoutes = require("./routes/auth");
const profileRoutes = require("./routes/profile");
const requestRoutes = require("./routes/requests");

let indexed = false;
function ready() {
  return indexed && mongoose.connection.readyState === 1;
}
app.use("/api", (req, res, next) =>
  ready()
    ? next()
    : res.status(503).json({ error: "Database is starting. Please retry." }),
);
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/sessions", require("./routes/sessions"));
app.use((err, req, res, next) => {
  const status =
    err.status ||
    (["ValidationError", "CastError"].includes(err.name) ? 400 : 500);
  res
    .status(status)
    .json({
      error: status >= 500 ? "Service temporarily unavailable" : err.message,
    });
});

// Database Connection
// We connect to MongoDB using the URI stored in our .env file.
// (We will set up the .env file in the next step)
mongoose
  .connect(process.env.MONGO_URI || "mongodb://localhost:27017/letsplay")
  .then(async () => {
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.init()),
    );
    indexed = true;
    console.log("Connected to MongoDB");
    require("./services/reminders").start();
  })
  .catch(() => {
    console.error("Database startup failed");
    process.exit(1);
  });

app.get("/ready", (req, res) =>
  res.status(ready() ? 200 : 503).json({ database: ready() }),
);
// Basic route to test the server
app.get("/", (req, res) => {
  res.send("Lets Play API is running");
});

// Setup HTTP Server and Socket.io
const http = require("http");
const server = http.createServer(app);
const sockets = require("./services/sockets");
sockets.init(server, corsOptions);

// Start the server
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
