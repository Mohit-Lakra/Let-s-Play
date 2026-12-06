import { useState } from "react";
import { signIn } from "../sessionAuth";
import { useSearchParams } from "react-router-dom";
import api from "../api";

function Login() {
  const [isLogin, setIsLogin] = useState(
    useSearchParams()[0].get("mode") !== "signup",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const [pending, setPending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");

    try {
      const res = await api.post(
        isLogin ? "/auth/login" : "/auth/signup",
        isLogin ? { email, password } : { name, email, password },
        { timeout: 90000 },
      );
      await signIn(res.data.token);
    } catch (err) {
      setError(err.response?.data?.error || "Could not reach the sign-in service. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      style={{ maxWidth: "400px", margin: "4rem auto" }}
      className="glass-card animate-fade-in"
    >
      <h2 style={{ textAlign: "center", marginBottom: "2rem" }}>
        {isLogin ? "Welcome Back" : "Join the Game"}
      </h2>

      {error && (
        <div
          style={{
            color: "var(--danger)",
            marginBottom: "1rem",
            textAlign: "center",
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {!isLogin && (
          <input
            type="text"
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        )}
        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          minLength={isLogin ? 1 : 8}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button type="submit" disabled={pending}>{pending ? "Please wait…" : isLogin ? "Login" : "Sign Up"}</button>
      </form>

      <p
        style={{
          textAlign: "center",
          marginTop: "1.5rem",
          fontSize: "0.9rem",
          color: "var(--text-muted)",
        }}
      >
        {isLogin ? "Don't have an account? " : "Already have an account? "}
        <span
          style={{
            color: "var(--primary)",
            cursor: "pointer",
            fontWeight: 600,
          }}
          onClick={() => setIsLogin(!isLogin)}
        >
          {isLogin ? "Sign Up" : "Login"}
        </span>
      </p>
    </div>
  );
}

export default Login;
