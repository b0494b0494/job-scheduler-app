from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from prompts.chat import CHAT_SYSTEM_PROMPT
from services.llm_service import call_llm

router = APIRouter()


class ChatMessage(BaseModel):
    sender: str
    text: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


@router.post("/chat")
async def chat(request: ChatRequest):
    messages = [{"role": "system", "content": CHAT_SYSTEM_PROMPT}]
    for msg in request.messages:
        role = "user" if msg.sender == "user" else "assistant"
        messages.append({"role": role, "content": msg.text})

    try:
        llm_reply = await call_llm(
            messages,
            max_tokens=500,
            temperature=0.7,
        )
        print(f"LLM Reply: {llm_reply}")
        return {"reply": llm_reply}

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error during LLM chat: {e}")
        raise HTTPException(
            status_code=500, detail=f"LLMチャット中にエラーが発生しました: {e}"
        ) from e
