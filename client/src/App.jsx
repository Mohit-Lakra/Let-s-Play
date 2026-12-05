import { useState, useEffect } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { restore, credential } from "./sessionAuth";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import "./pages/Sessions.css";
export default function App() {
  const [auth, setAuth] = useState(undefined);
  useEffect(() => {
    const refresh = () => setAuth(credential());
    restore()
      .then(refresh)
      .catch(() => setAuth(null));
    window.addEventListener("identity", refresh);
    return () => window.removeEventListener("identity", refresh);
  }, []);
  if (auth === undefined)
    return <main className="shell">Opening Let’s Play…</main>;
  return (
    <HashRouter>
      <Routes>
        <Route
          path="/"
          element={auth ? <Navigate to="/dashboard" /> : <Landing />}
        />
        <Route
          path="/login"
          element={auth ? <Navigate to="/dashboard" /> : <Login />}
        />
        <Route
          path="/dashboard"
          element={auth ? <Dashboard /> : <Navigate to="/login" />}
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </HashRouter>
  );
}
