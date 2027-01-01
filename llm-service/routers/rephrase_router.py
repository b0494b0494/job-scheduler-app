from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from prompts.rephrase import REPHRASE_PROMPT
from services.llm_service import call_llm

router = APIRouter()


class AnalyzeRequest(BaseModel):
    text: str


@router.post("/chat/rephrase")
async def rephrase_text(request: AnalyzeRequest):
    prompt = REPHRASE_PROMPT.format(user_text=request.text)

    try:
        llm_reply = await call_llm(prompt, max_tokens=1000, temperature=0.0)
        return {"reply": llm_reply}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error during LLM rephrasing: {type(e).__name__}")
        raise HTTPException(
            status_code=500, detail=f"LLMテキスト再構成中にエラーが発生しました: {e}"
        ) from e
