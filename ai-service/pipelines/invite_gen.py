import os

def generate_invite_message(candidate_name, sport, proposed_time, top_factors):
    fallback = f"Hi {candidate_name}, would you like to play {sport} at {proposed_time}?"
    if not os.getenv("MISTRAL_API_KEY"):
        return fallback
    try:
        from openai import OpenAI
        provider = OpenAI(api_key=os.environ["MISTRAL_API_KEY"], base_url="https://api.mistral.ai/v1", timeout=4, max_retries=0)
        response = provider.chat.completions.create(model="mistral-small-latest", messages=[
            {"role":"system","content":"Write one friendly sports invitation using only the supplied facts."},
            {"role":"user","content":f"Sport: {sport}. Time: {proposed_time}. Factors: {', '.join(top_factors)}."}
        ], max_tokens=90)
        return response.choices[0].message.content.strip() or fallback
    except Exception:
        return fallback
