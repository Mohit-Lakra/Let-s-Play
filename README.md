# Let’s Play

Organize a nearby game, invite players, fill both teams, and carry verified results into the next match. The browser and Android app share the same session and account.

[Open the web app](https://let-s-play-fa9i.vercel.app/) · [Download the Android debug APK](https://github.com/Mohit-Lakra/Let-s-Play/releases/download/debug-2b7f5289bad8/LetsPlay-debug.apk) · [All builds and source archives](https://github.com/Mohit-Lakra/Let-s-Play/releases)

## Run locally

Use Node 24, Python 3.12, and MongoDB 7 or newer. Start MongoDB, then copy `server/.env.example` to `server/.env` and `ai-service/.env.example` to `ai-service/.env`. Set a strong JWT signing secret in Express and the same randomly generated internal key in both files. A generation provider is optional.

Run each service from its own terminal.

```sh
cd ai-service
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

```sh
cd server
npm ci
npm start
```

```sh
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`. Express readiness is available at `http://localhost:5000/ready`. For demo data, point Express at a database ending in `_demo`, set `DEMO_PASSWORD` to at least ten characters, then run `node scripts/seed.js` from `server`. Sign in as `mira@letsplay.example` or `dev@letsplay.example` with that password. The seed adds six fictional players and an upcoming Saturday badminton game near central Delhi. Repeating it preserves the current game and accounts.

## Play a game

1. Open **Discover**, choose an area on the map or use location services, and save sports and availability.
2. In **Organize**, pick a public venue, start and end time, and an even capacity. Weekly occurrences share the local start time across daylight-saving changes.
3. Open **Games → Game details → Find compatible players**. Preview a draft, edit the invitation, and send it. The recipient can accept or decline in **Games**. Players can also join open sessions through discovery.
4. The final available place triggers two equal-sized teams. Further RSVPs join the waitlist. When a confirmed player withdraws, the earliest waiting player takes the spot. Changes appear live and survive refresh.
5. After the game ends, the organizer records attendance and the result. A second participant confirms the current revision. Attending peers can submit sportsmanship feedback. Correcting a result requires fresh confirmation.

## Architecture

| Component | Responsibility |
| --- | --- |
| React, Vite, Leaflet | Player preferences, approximate player locations, session discovery, game management, invite inbox and roster views |
| Express, Socket.IO | JWT authentication, membership permissions, invitations, reminder scans, results and authorized private update notifications |
| MongoDB | GeoJSON indexes, unique organizer/request keys, optimistic session updates, versioned rosters, outcomes and attributable feedback |
| FastAPI | Deterministic candidate ranking, per-sport rating history and optional invite wording |
| Capacitor Android | Bundled React client, shared HTTPS API, native credential storage and Android location permissions |

The web weighting is 30% proximity, 25% skill closeness, 25% availability overlap, 15% reliability and 5% sportsmanship. Reasons correspond to the two largest weighted contributions. Elo starts at 1000 per sport with K=24 and uses confirmed team outcomes. Reliability is smoothed from verified attendance. Sportsmanship averages attributable feedback. Each calculation uses the current confirmed revision of a game. The team builder orders players by skill and adds each to the lower-total team with remaining capacity.

Player discovery returns rounded map locations. Organizers select a public venue for a session. The optional Mistral provider receives sport, proposed time and match factors for wording. The application also provides a template. Recipients receive invitations only after the organizer sends them.

## Configuration and deployment

| Setting | Used by | Purpose |
| --- | --- | --- |
| `MONGO_URI` | Express | Persistent MongoDB database |
| `JWT_SECRET` | Express | Token signing and verification |
| `INTERNAL_API_KEY` | Express and FastAPI | Server-to-server authentication |
| `AI_SERVICE_URL` | Express | FastAPI origin |
| `CLIENT_ORIGINS` | Express | Comma-separated browser and Android origins |
| `VITE_API_ORIGIN` | Vite build | Public HTTPS Express origin used by REST and Socket.IO |
| `MISTRAL_API_KEY` | FastAPI, optional | Generated invite wording |

Vercel project `let-s-play-fa9i` publishes the web app from `main`. GitHub Actions runs project checks and builds the Android APK. The Render blueprint defines Express and FastAPI. Set the MongoDB URI in Render and include `https://let-s-play-fa9i.vercel.app` and `https://localhost` in `CLIENT_ORIGINS` for the web and Android clients. The default production API origin is `https://lets-play-node-server.onrender.com`.

## Android

Use JDK 21, Android SDK 35 and Build Tools 34/35. From `client`, run `npm ci`, `npm run build`, `npx cap sync android`, then `cd android && ./gradlew assembleDebug`. Install `app/build/outputs/apk/debug/app-debug.apk` with `adb install -r`.

The Android workflow uploads an APK artifact on feature branches and publishes a tagged prerelease containing the debug APK and corresponding source archive on main. A debug key can differ between runners. Android may require uninstalling the old debug build before installing a newer one, which clears local sign-in.

## Verification and attendance modeling

The project checks workflow runs lint, the web production build, Python model tests and a three-account API journey against MongoDB. The integration test exercises retries, private notifications, a simultaneous last-place RSVP, waitlist promotion, roster versions, reminders and Elo updates. Run it against a disposable database ending in `_test` with both services running, using `node server/tests/journey.js` after installing both Node workspaces.

Production no-show inference is disabled. For offline evaluation, install `ai-service/requirements-training.txt` and run `python ai-service/pipelines/no_show_model.py history.json` on an array of confirmed session exports with ISO timestamps. It compares logistic regression and a small neural network using Brier score. Features use attendance known before each game. The split holds out later games, and excludes training labels confirmed after the cutoff. The included synthetic test validates the pipeline only.
