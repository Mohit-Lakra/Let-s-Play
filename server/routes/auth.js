const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

// POST /api/auth/signup
// This route allows a new user to create an account
router.post("/signup", async (req, res) => {
  try {
    const { name, password } = req.body;
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 80 ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      return res
        .status(400)
        .json({
          error: "Enter a name, a valid email, and an 8–72 byte password",
        });

    // 1. Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res
        .status(400)
        .json({ error: "User with this email already exists" });
    }

    // 2. Hash the password for security
    // We never store plain text passwords. bcrypt turns "myPassword123" into an unreadable string.
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // 3. Create the new user in MongoDB
    const newUser = new User({
      name,
      email,
      passwordHash,
    });
    await newUser.save();

    // 4. Generate a JWT token
    // This token acts like a digital ID card. The user sends it with future requests to prove who they are.
    const token = jwt.sign(
      { userId: newUser._id }, // Payload (data inside the token)
      process.env.JWT_SECRET, // Secret key to sign the token
      { expiresIn: "7d" }, // Token expires in 7 days
    );

    res.status(201).json({ token, message: "User created successfully" });
  } catch (error) {
    if (error.code === 11000)
      return res.status(409).json({ error: "Email already registered" });
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/auth/login
// This route allows an existing user to log in and get a token
router.post("/login", async (req, res) => {
  try {
    const { password } = req.body;
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    if (typeof password !== "string")
      return res.status(400).json({ error: "Password required" });

    // 1. Find the user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // 2. Compare the provided password with the stored hash
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // 3. Generate a JWT token
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.status(200).json({ token, message: "Login successful" });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
