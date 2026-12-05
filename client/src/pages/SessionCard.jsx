import { useState } from "react";
import api from "../api";
const time = (value) =>
  new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
export default function SessionCard({ s, run, players = [] }) {
  const [expanded, expand] = useState(false),
    [ranked, rank] = useState([]),
    [draft, setDraft] = useState(null);
  const [present, setPresent] = useState(null),
    [winner, setWinner] = useState("draw");
  const base = "/sessions/" + s.id,
    confirmed = (s.members || []).filter((m) => m.status === "confirmed");
  const attending =
    present ?? s.outcome?.present ?? confirmed.map((m) => m.userId);
  const name = (id) =>
    s.members?.find((m) => m.userId === id)?.name || "Player";
  const post = (action, data) => run(() => api.post(base + "/" + action, data));
  const open = s.status === "open" && new Date(s.start) > new Date();
  const options = [
    ...ranked,
    ...players
      .filter(
        (p) =>
          !ranked.some((r) => r.candidate_id === p.userId._id) &&
          !s.members?.some((m) => m.userId === p.userId._id),
      )
      .map((p) => ({ candidate_id: p.userId._id, name: p.userId.name })),
  ];
  return (
    <article className="game">
      <div className="row">
        <span className="sport">{s.sport}</span>
        <span>
          {s.confirmed}/{s.capacity} places
        </span>
      </div>
      <h3>{s.venue}</h3>
      <p>
        {time(s.start)} –{" "}
        {new Date(s.end).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </p>
      <p>
        {s.status}{" "}
        {s.organizer ? "· Organizing" : s.myStatus ? "· " + s.myStatus : ""}
      </p>
      {s.invite && <blockquote>{s.invite}</blockquote>}
      {s.remindedAt && open && (
        <p className="notice">Coming up within 24 hours.</p>
      )}
      <div className="actions">
        {open &&
          !s.organizer &&
          !["confirmed", "waiting"].includes(s.myStatus) && (
            <button onClick={() => post("rsvp", { answer: "confirmed" })}>
              {s.confirmed >= s.capacity
                ? "Join waitlist"
                : s.myStatus === "invited"
                  ? "Accept invite"
                  : "Join game"}
            </button>
          )}
        {open && s.myStatus === "invited" && (
          <button
            className="quiet"
            onClick={() => post("rsvp", { answer: "declined" })}
          >
            Decline
          </button>
        )}
        {open &&
          !s.organizer &&
          ["confirmed", "waiting"].includes(s.myStatus) && (
            <button
              className="quiet"
              onClick={() => post("rsvp", { answer: "withdrawn" })}
            >
              Withdraw
            </button>
          )}
        {s.myStatus && (
          <button className="quiet" onClick={() => expand(!expanded)}>
            {expanded ? "Close details" : "Game details"}
          </button>
        )}
      </div>
      {expanded && (
        <section className="details">
          <h4>Participants</h4>
          {s.members.map((m) => (
            <div key={m.userId}>
              {m.name} · {m.status}
            </div>
          ))}
          {s.roster && (
            <>
              <h4>Teams · version {s.rosterVersion}</h4>
              {["a", "b"].map((t) => (
                <p key={t}>
                  <b>Team {t.toUpperCase()}</b> ·{" "}
                  {s.roster[t].map(name).join(", ")}
                </p>
              ))}
            </>
          )}
          {open && s.organizer && (
            <>
              <button
                onClick={() =>
                  run(async () =>
                    rank((await api.get(base + "/candidates")).data),
                  )
                }
              >
                Find compatible players
              </button>
              {options.map((r) => (
                <div className="candidate" key={r.candidate_id}>
                  <div>
                    <strong>{r.name}</strong>
                    {r.score != null && (
                      <p>
                        {Math.round(r.score)}/100 · {r.top_factors.join(", ")}
                      </p>
                    )}
                  </div>
                  <button
                    className="quiet"
                    onClick={() =>
                      run(async () =>
                        setDraft({
                          playerId: r.candidate_id,
                          ...(
                            await api.post(base + "/draft", {
                              playerId: r.candidate_id,
                            })
                          ).data,
                        }),
                      )
                    }
                  >
                    Draft invite
                  </button>
                </div>
              ))}
              {draft && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () => {
                      await api.post(base + "/invite", draft);
                      setDraft(null);
                      rank(
                        ranked.filter((r) => r.candidate_id !== draft.playerId),
                      );
                    });
                  }}
                >
                  <label>
                    Invitation
                    <textarea
                      maxLength={500}
                      value={draft.message}
                      onChange={(e) =>
                        setDraft({ ...draft, message: e.target.value })
                      }
                    />
                  </label>
                  <button>Send invitation</button>
                </form>
              )}
              <button
                className="quiet danger"
                onClick={() => {
                  if (window.confirm("Cancel this game for everyone?"))
                    post("cancel", {});
                }}
              >
                Cancel game
              </button>
            </>
          )}
          {s.organizer &&
            new Date(s.end) <= new Date() &&
            s.status !== "cancelled" && (
              <>
                <h4>Attendance and result</h4>
                {confirmed.map((m) => (
                  <label key={m.userId}>
                    <input
                      type="checkbox"
                      checked={attending.includes(m.userId)}
                      onChange={(e) =>
                        setPresent(
                          e.target.checked
                            ? [...attending, m.userId]
                            : attending.filter((id) => id !== m.userId),
                        )
                      }
                    />
                    {m.name}
                  </label>
                ))}
                <select
                  aria-label="Outcome"
                  value={winner}
                  onChange={(e) => setWinner(e.target.value)}
                >
                  {["draw", "A", "B", "unplayed"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <button
                  onClick={() =>
                    post("outcome", { present: attending, winner })
                  }
                >
                  Record result
                </button>
              </>
            )}
          {s.outcome && (
            <p>
              Result · {s.outcome.winner} · {s.outcome.present.length} attended
            </p>
          )}
          {s.status === "reported" &&
            !s.organizer &&
            s.myStatus === "confirmed" && (
              <button
                onClick={() => post("verify", { revision: s.outcome.revision })}
              >
                Confirm recorded result
              </button>
            )}
          {s.status === "completed" && (
            <>
              <h4>Peer sportsmanship</h4>
              {s.outcome.present
                .filter((id) => id !== s.viewerId)
                .map((id) => (
                  <label key={id}>
                    {name(id)}
                    <select
                      defaultValue=""
                      onChange={(e) =>
                        post("feedback", {
                          player: id,
                          score: Number(e.target.value),
                        })
                      }
                    >
                      <option disabled value="">
                        Select a rating
                      </option>
                      {[25, 50, 75, 100].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                ))}
            </>
          )}
        </section>
      )}
    </article>
  );
}
