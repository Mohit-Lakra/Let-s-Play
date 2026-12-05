def build_squads(players):
    ordered = sorted(players, key=lambda p: (-p["overall"], p["player_id"]))
    size = len(ordered)//2
    if not size or len(ordered)%2 or len({p["player_id"] for p in ordered}) != len(ordered):
        raise ValueError("An even number of unique players is required")
    teams, totals = [[], []], [0, 0]
    for player in ordered:
        index = min((i for i in range(2) if len(teams[i]) < size), key=lambda i:(totals[i],i))
        teams[index].append(player["player_id"])
        totals[index] += player["overall"]
    return dict(team_a=teams[0],team_b=teams[1],team_a_avg=totals[0]/size,team_b_avg=totals[1]/size)
