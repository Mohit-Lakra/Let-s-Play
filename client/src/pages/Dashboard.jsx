import { useEffect, useState, useCallback, useRef } from "react";
import { io } from "socket.io-client";
import { CalendarDays, Compass, Plus, LogOut, Trophy } from "lucide-react";
import api, { apiOrigin } from "../api";
import { credential, signOut } from "../sessionAuth";
import Area from "./Area";
import SessionCard from "./SessionCard";
const sports = [
  "football",
  "badminton",
  "tennis",
  "cricket",
  "basketball",
  "volleyball",
];
const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export default function Dashboard() {
  const [tab, setTab] = useState("Games"),
    [mine, setMine] = useState([]),
    [near, setNear] = useState([]),
    [players, setPlayers] = useState([]);
  const [coords, choose] = useState(null),
    [sport, setSport] = useState("football"),
    [radius, setRadius] = useState(15),
    [day, setDay] = useState(""),
    [skill, setSkill] = useState(0);
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState(null);
  const key = useRef(crypto.randomUUID()),
    generation = useRef(0);
  const refresh = useCallback(async () => {
    const seq = ++generation.current;
    const data = (await api.get("/sessions/mine")).data;
    if (seq === generation.current) {
      setMine(data);
      setLoaded(true);
    }
    if (coords) {
      const params = {
        lng: coords[0],
        lat: coords[1],
        sport,
        radius,
        day,
        minSkill: skill,
      };
      const [games, people] = await Promise.all([
        api.get("/sessions/nearby", { params }),
        api.get("/profile/nearby", { params }),
      ]);
      if (seq === generation.current) {
        setNear(games.data);
        setPlayers(people.data);
      }
    }
  }, [coords, sport, radius, day, skill]);
  const fail = (e) =>
    setMessage(
      e.response?.data?.error ||
        "Unable to connect. Check your connection and try again.",
    );
  useEffect(() => {
    let active = true;
    api
      .get("/profile/me")
      .then((r) => {
        if (active && r.data) {
          setProfile(r.data);
          if (r.data.preferredLocation)
            choose(r.data.preferredLocation.coordinates);
        }
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const update = () => refresh().catch(fail);
    update();
    const socket = io(apiOrigin, { auth: { token: credential() } });
    socket.on("connect", update);
    socket.on("session:changed", update);
    window.addEventListener("focus", update);
    const timer = setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      socket.close();
      window.removeEventListener("focus", update);
    };
  }, [refresh]);
  async function run(task) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await task();
      await refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  const tabs = [
    ["Games", CalendarDays],
    ["Discover", Compass],
    ["Organize", Plus],
  ];
  const gameCard = (s) => (
    <SessionCard key={s.id} s={s} players={players} run={run} />
  );
  const sportInput = (
    <label>
      Sport
      <select value={sport} onChange={(e) => setSport(e.target.value)}>
        {sports.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
  return (
    <main className="shell">
      <header>
        <span className="brand">
          <Trophy /> Let’s Play
        </span>
        <button className="quiet" onClick={() => signOut()}>
          <LogOut size={16} /> Sign out
        </button>
      </header>
      <nav className="tabs">
        {tabs.map(([label, Icon]) => (
          <button
            key={label}
            aria-current={tab === label ? "page" : undefined}
            onClick={() => {
              setTab(label);
              setMessage("");
            }}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>
      <h1>
        {tab === "Games"
          ? "Your games"
          : tab === "Discover"
            ? "Play nearby"
            : "Organize a game"}
      </h1>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {busy && <p role="status">Updating…</p>}
      {tab === "Games" && (
        <>
          {loaded && !mine.length && (
            <div className="panel">
              Your invites and games will appear here.{" "}
              <button onClick={() => setTab("Discover")}>Find a game</button>
            </div>
          )}
          <div className="cards">{mine.map(gameCard)}</div>
        </>
      )}
      {tab !== "Games" && (
        <div className="panel">
          <Area
            coords={coords}
            onChange={choose}
            players={tab === "Discover" ? players : []}
          />
        </div>
      )}
      {tab === "Discover" && (
        <>
          <div className="panel filters">
            {sportInput}
            <label>
              Radius (km)
              <input
                type="number"
                min="1"
                max="100"
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
              />
            </label>
            <label>
              Player availability
              <select value={day} onChange={(e) => setDay(e.target.value)}>
                <option value="">Any day</option>
                {days.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Minimum profile skill
              <input
                type="number"
                min="0"
                max="100"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
              />
            </label>
          </div>
          <h2>Nearby sessions</h2>
          {!near.length && (
            <p>
              {coords
                ? "No open games in this search."
                : "Select an area to search."}
            </p>
          )}
          <div className="cards">
            {near.map((s) => gameCard(mine.find((m) => m.id === s.id) || s))}
          </div>
          <h2>Players in this area</h2>
          {players.length ? (
            players.map((p) => (
              <div className="candidate" key={p.userId._id}>
                <b>{p.userId.name}</b> {p.sports.join(" · ")}
              </div>
            ))
          ) : (
            <p>No players in this search.</p>
          )}
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(async () => {
                if (!coords) throw Error("Location required");
                const saved = await api.post("/profile", {
                  preferredLocation: coords,
                  sports: f.getAll("sports"),
                  availability: [
                    {
                      day: f.get("available"),
                      startTime: f.get("from"),
                      endTime: f.get("until"),
                    },
                    ...(profile?.availability || []).filter(
                      (a) => a.day !== f.get("available"),
                    ),
                  ],
                });
                setProfile(saved.data);
                setMessage("Playing preferences saved.");
              });
            }}
          >
            <h2>My playing preferences</h2>
            <p>Save the selected area, sports and weekly availability.</p>
            {sports.map((s) => (
              <label key={s}>
                <input
                  type="checkbox"
                  name="sports"
                  value={s}
                  defaultChecked={
                    profile ? profile.sports.includes(s) : s === sport
                  }
                />
                {s}
              </label>
            ))}
            <div className="filters">
              <label>
                Day
                <select
                  name="available"
                  defaultValue={profile?.availability?.[0]?.day}
                >
                  {days.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label>
                From
                <input
                  required
                  type="time"
                  defaultValue={
                    profile?.availability?.[0]?.startTime || "17:00"
                  }
                  name="from"
                />
              </label>
              <label>
                Until
                <input
                  required
                  type="time"
                  defaultValue={profile?.availability?.[0]?.endTime || "19:00"}
                  name="until"
                />
              </label>
            </div>
            <button disabled={!coords}>Save preferences</button>
          </form>
        </>
      )}
      {tab === "Organize" && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            run(async () => {
              await api.post("/sessions", {
                key: key.current,
                sport,
                venue: f.get("venue"),
                location: coords,
                start: new Date(f.get("start")).toISOString(),
                end: new Date(f.get("end")).toISOString(),
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                capacity: Number(f.get("capacity")),
                weeks: Number(f.get("weeks")),
              });
              key.current = crypto.randomUUID();
              setTab("Games");
            });
          }}
        >
          {sportInput}
          <label>
            Public venue
            <input
              required
              maxLength={100}
              name="venue"
              placeholder="Court or ground name"
            />
          </label>
          <div className="filters">
            <label>
              Starts
              <input required name="start" type="datetime-local" />
            </label>
            <label>
              Ends
              <input required name="end" type="datetime-local" />
            </label>
            <label>
              Player capacity
              <input
                required
                name="capacity"
                type="number"
                min="2"
                max="40"
                step="2"
                defaultValue="4"
              />
            </label>
            <label>
              Weekly occurrences
              <input
                name="weeks"
                required
                type="number"
                min="1"
                max="12"
                defaultValue="1"
              />
            </label>
          </div>
          <button disabled={!coords || busy}>Create game</button>
        </form>
      )}
    </main>
  );
}
