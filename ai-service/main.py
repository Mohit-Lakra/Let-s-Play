import os
from hmac import compare_digest
from fastapi import FastAPI, Depends, Header, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv
from pipelines.history import standings
from pipelines.invite_gen import generate_invite_message
from pipelines.ranking import rank_candidates
from pipelines.squad_builder import build_squads

load_dotenv()
app=FastAPI(title="Let's Play Matching")

def authorize(x_internal_key: str = Header(default="")):
    key=os.getenv("INTERNAL_API_KEY")
    if not key or not compare_digest(key,x_internal_key):
        raise HTTPException(403,"Invalid service identity")

class Candidate(BaseModel):
    candidate_id:str
    distance_km:float
    rating_overall:float
    behavior:float=50
    reliability:float
    availability_overlap:float
class Ranking(BaseModel):
    requester_rating_overall:float
    candidates:list[Candidate]
class Invite(BaseModel):
    candidate_name:str
    sport:str
    proposed_time:str
    top_factors:list[str]
class History(BaseModel):
    events:list[dict]
class Squad(BaseModel):
    players:list[dict]

@app.get("/")
def health():
    return {"status":"ready","risk_inference":False}

@app.post("/internal/rank",dependencies=[Depends(authorize)])
def rank(body:Ranking):
    return {"ranked":rank_candidates({"overall":body.requester_rating_overall},[c.model_dump() for c in body.candidates])}

@app.post("/internal/standings",dependencies=[Depends(authorize)])
def history(body:History):
    return standings(body.events)

@app.post("/internal/generate-invite",dependencies=[Depends(authorize)])
def draft(body:Invite):
    return {"message":generate_invite_message(**body.model_dump())}

@app.post("/internal/build-squad",dependencies=[Depends(authorize)])
def squad(body:Squad):
    try:
        return build_squads(body.players)
    except (ValueError,KeyError) as error:
        raise HTTPException(422,"Supply an even number of unique players with ratings") from error
