def rank_candidates(requester, candidates):
    """Score normalized factors on a 0–100 scale and report weighted contributions."""
    ranked = []
    for player in candidates:
        factors = {
            "proximity": 0.30 * max(0, 100 - player["distance_km"] * 2),
            "skill closeness": 0.25 * (100 - abs(requester["overall"] - player["rating_overall"])),
            "availability match": 0.25 * player["availability_overlap"] * 100,
            "reliability": 0.15 * player["reliability"],
            "sportsmanship": 0.05 * player.get("behavior", 50),
        }
        reasons = sorted(factors, key=factors.get, reverse=True)[:2]
        ranked.append({"candidate_id": player["candidate_id"], "score": round(sum(factors.values()), 2), "top_factors": reasons})
    return sorted(ranked, key=lambda item: (-item["score"], item["candidate_id"]))
