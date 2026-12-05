def standings(events):
    """Replay confirmed events chronologically, starting each player at 1000 Elo."""
    rows = {}
    for event in events:
        teams, present = event["teams"], set(event["present"])
        for uid in event["players"]:
            row = rows.setdefault(uid, {"elo":1000., "games":0, "attended":0, "feedback":[]})
            row["games"] += 1
            row["attended"] += int(uid in present)
            row["feedback"].extend(event.get("feedback", {}).get(uid, []))
        active = [[uid for uid in team if uid in present] for team in teams]
        if event["winner"] == "unplayed" or not all(active):
            continue
        means = [sum(rows[u]["elo"] for u in team)/len(team) for team in active]
        expected = 1/(1+10**((means[1]-means[0])/400))
        delta = 24*({"A":1,"B":0,"draw":0.5}[event["winner"]]-expected)
        for team, change in zip(active,[delta,-delta]):
            for uid in team:
                rows[uid]["elo"] += change
    return {uid:{"elo":round(r["elo"],2),"reliability":round(100*(r["attended"]+2)/(r["games"]+3),1),
                 "behavior":round(sum(r["feedback"])/len(r["feedback"]),1) if r["feedback"] else None,
                 "games":r["games"]} for uid,r in rows.items()}
