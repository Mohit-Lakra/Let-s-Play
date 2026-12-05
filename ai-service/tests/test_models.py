import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from pipelines.no_show_model import evaluate
from pipelines.squad_builder import build_squads

class Models(unittest.TestCase):
    def test_equal_sizes(self):
        result=build_squads([dict(player_id=str(i),overall=x) for i,x in enumerate([90,20,20,20])])
        self.assertEqual([len(result[k]) for k in ["team_a","team_b"]],[2,2])

    def test_chronological_evaluation(self):
        sessions=[]
        for i in range(80):
            start=datetime(2026,1,1,tzinfo=timezone.utc)+timedelta(days=i)
            sessions.append(dict(status="completed",start=start.isoformat(),members=[dict(userId="demo",status="confirmed")],
                outcome=dict(confirmedBy="peer",confirmedAt=(start+timedelta(hours=2)).isoformat(),present=["demo"] if i%3 else [])))
        result=evaluate(sessions)
        self.assertEqual(result["train"],64)
        self.assertEqual(result["test"],16)
        self.assertIn("neural_brier",result)
        self.assertFalse(result["production_inference"])
        self.assertEqual(evaluate([])["status"],"insufficient history")
