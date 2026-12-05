"""Offline, chronological evaluation on exported, confirmed session records."""
import argparse
import json
from datetime import datetime
from pathlib import Path

def instant(value):
    return datetime.fromisoformat(value.replace("Z","+00:00"))

def observations(sessions):
    completed=[s for s in sessions if s.get("status")=="completed" and s.get("outcome",{}).get("confirmedBy")]
    rows=[]
    for s in sorted(completed,key=lambda s:s["start"]):
        start=instant(s["start"])
        for member in s["members"]:
            if member["status"]!="confirmed":
                continue
            uid=member["userId"]
            past=[g for g in completed if instant(g["outcome"]["confirmedAt"])<start and
                  any(m["userId"]==uid and m["status"]=="confirmed" for m in g["members"])]
            missed=sum(uid not in g["outcome"]["present"] for g in past)
            rows.append((start,[(missed+1)/(len(past)+3),len(past)],int(uid not in s["outcome"]["present"]),instant(s["outcome"]["confirmedAt"])))
    return rows

def evaluate(sessions):
    from sklearn.linear_model import LogisticRegression
    from sklearn.neural_network import MLPClassifier
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.metrics import brier_score_loss
    rows=observations(sessions)
    report={"observations":len(rows),"production_inference":False}
    if len(rows)<50:
        return {**report,"status":"insufficient history"}
    cutoff=rows[int(len(rows)*0.8)][0]
    train=[r for r in rows if r[0]<cutoff and r[3]<cutoff]
    test=[r for r in rows if r[0]>=cutoff]
    report.update(cutoff=cutoff.isoformat(),train=len(train),test=len(test))
    if len(train)<30 or len(test)<10 or len({r[2] for r in train})<2:
        return {**report,"status":"insufficient labeled split"}
    for name,model in [("logistic",LogisticRegression()),("neural",MLPClassifier(hidden_layer_sizes=(8,),max_iter=600,random_state=7))]:
        fit=make_pipeline(StandardScaler(),model).fit([r[1] for r in train],[r[2] for r in train])
        report[name+"_brier"]=float(brier_score_loss([r[2] for r in test],fit.predict_proba([r[1] for r in test])[:,1]))
    return {**report,"status":"evaluated offline"}

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("history",type=Path)
    print(json.dumps(evaluate(json.loads(parser.parse_args().history.read_text())),indent=2))
