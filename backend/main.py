import os
import io
import json
import requests
import re
from datetime import date, datetime
from uuid import uuid4
from typing import Optional

from fastapi import FastAPI, HTTPException, File, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, String, Text, Integer, Date, DateTime, JSON
from sqlalchemy.orm import sessionmaker, declarative_base

# ============== 配置 ==============
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./happiness.db")
MINIMAX_API_KEY = os.getenv("MINIMAX_API_KEY", "")

app = FastAPI(title="幸福设计系统 API")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ============== MiniMax API ==============
def call_minimax(messages: list, temperature: float = 0.3) -> str:
    if not MINIMAX_API_KEY:
        return None

    url = "https://api.minimax.chat/v1/text/chatcompletion_v2"

    headers = {
        "Authorization": f"Bearer {MINIMAX_API_KEY}",
        "Content-Type": "application/json"
    }

    payload = {
        "model": "MiniMax-M2",
        "messages": messages,
        "temperature": temperature
    }

    for attempt in range(3):
        try:
            response = requests.post(url, headers=headers, json=payload, timeout=30, verify=False)
            result = response.json()

            if "choices" in result and result["choices"]:
                content = result["choices"][0]["message"]["content"]
                if content:
                    return content
            return None
        except Exception as e:
            print(f"MiniMax attempt {attempt+1} failed: {e}")
            if attempt < 2:
                import time
                time.sleep(1)

    return None

# ============== 维度定义 ==============
DIMENSIONS = [
    {"name": "健康", "description": "睡眠、饮食、运动等身体状态", "open_question": "今天在身体状态或生活作息上，有什么具体的经历吗？"},
    {"name": "经济", "description": "财务收入、支出与结余", "open_question": "今天财务方面有什么具体的支出或收入动作吗？"},
    {"name": "自主", "description": "行为由个人意愿主导的程度", "open_question": "今天做的事情是自己想做的吗？"},
    {"name": "热爱与擅长", "description": "发挥个人优势或为了乐趣投入时间", "open_question": "今天在热爱或擅长的事情上，有什么具体的投入吗？"},
    {"name": "人际", "description": "与他人沟通交流的具体事件", "open_question": "今天和他人的交流中，有什么值得记录的吗？"},
    {"name": "美德", "description": "做符合个人价值观决定或帮助他人的行为", "open_question": "今天在行为选择上，有什么是符合你价值观的吗？"},
    {"name": "意义", "description": "投入具体事情并产生价值的实际体验", "open_question": "今天有什么产生价值或收获的具体体验吗？"}
]

# ============== Pydantic 模型 ==============
class LogStartResponse(BaseModel):
    log_id: str
    date: str
    dimension: str
    question: str

class MessageRequest(BaseModel):
    message: str
    dimension: int

class MessageResponse(BaseModel):
    response: str
    score: Optional[int] = None
    fact: Optional[str] = None
    need_confirmation: bool = False
    progress: Optional[int] = None
    is_new_dimension: bool = False

class ConfirmScoreRequest(BaseModel):
    score: int
    fact: str

class ConfirmScoreResponse(BaseModel):
    status: str
    next_dimension: Optional[int] = None
    next_question: Optional[str] = None
    is_complete: bool = False

class ScoreResponse(BaseModel):
    scores: list[dict]

class LogsResponse(BaseModel):
    logs: list[dict]

# ============== 数据库模型 ==============
class DailyLog(Base):
    __tablename__ = "daily_logs"
    log_id = Column(String(36), primary_key=True)
    user_id = Column(String(36), nullable=False)
    date = Column(Date, default=date.today)
    raw_transcript = Column(Text)
    summary_text = Column(Text)
    current_dimension = Column(Integer, default=0)
    dimension_turns = Column(Integer, default=0)
    created_at = Column(DateTime)
    updated_at = Column(DateTime)

class DailyScore(Base):
    __tablename__ = "daily_scores"
    score_id = Column(String(36), primary_key=True)
    log_id = Column(String(36))
    user_id = Column(String(36))
    date = Column(Date)
    health = Column(Integer)
    economy = Column(Integer)
    autonomy = Column(Integer)
    passion_skill = Column(Integer)
    relationship = Column(Integer)
    virtue = Column(Integer)
    meaning = Column(Integer)

# ============== AI 对话逻辑 ==============
def generate_ai_response(dimension_idx: int, user_message: str, turn_count: int, is_new_dimension: bool) -> MessageResponse:
    dim = DIMENSIONS[dimension_idx]

    # 基于实际轮次计算进度
    if turn_count == 1:
        current_progress = 30
    elif turn_count == 2:
        current_progress = 60
    else:
        current_progress = 100

    progress_bar = f"[当前维度：{dim['name']} | 探索进度：{current_progress}%]"

    system_prompt = f"""你是一个客观、理性的行为数据访谈员。

重要规则：
- 每次对话只能问1个问题
- 用户回答模糊时追问具体事实
- 用户提供了新信息（数字、事件）→提升进度并在下一次尝试打分
- 用户回答仍然模糊→继续追问，进度不变

你需要根据用户回答的质量决定进度：
- 用户提供了具体事实（数字、时间、事件）→在回复中写"进度：60%"
- 用户继续提供更多细节→在回复中写"进度：100%"并尝试打分
- 用户仍然模糊→进度不变

打分格式："结合[事实]，X分。你同意吗？"

维度：{dim['name']} - {dim['description']}

禁止：多问题、夸张词、比喻"""

    if is_new_dimension:
        user_prompt = f"用户：{user_message}\n请用开放式问题开场。这是第1个问题。"
    else:
        user_prompt = f"用户：{user_message}\n请判断用户是否提供了新的具体信息，并回复。"

    ai_response = call_minimax([
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt}
    ])

    if not ai_response:
        return simple_fallback(dimension_idx, user_message, turn_count, progress_bar)

    # 检查是否包含打分
    score_match = re.search(r'(\d+)分', ai_response)
    if score_match:
        score = int(score_match.group(1))
        return MessageResponse(
            response=ai_response,
            score=score,
            fact=user_message,
            need_confirmation=True,
            progress=100,
            is_new_dimension=is_new_dimension
        )

    # 检查AI是否标记了新进度
    progress_match = re.search(r'进度[：:](\d+)%', ai_response)
    if progress_match:
        new_progress = int(progress_match.group(1))
        progress_bar = f"[当前维度：{dim['name']} | 探索进度：{new_progress}%]"
        return MessageResponse(
            response=ai_response,
            need_confirmation=False,
            progress=new_progress,
            is_new_dimension=is_new_dimension
        )

    # 无新进度，保持当前
    return MessageResponse(
        response=ai_response,
        need_confirmation=False,
        progress=current_progress,
        is_new_dimension=is_new_dimension
    )

def simple_fallback(dimension_idx: int, user_message: str, turn_count: int, progress_bar: str) -> MessageResponse:
    dim = DIMENSIONS[dimension_idx]
    numbers = re.findall(r'\d+', user_message)

    if numbers:
        num = int(numbers[0])
        if dimension_idx == 0:
            score = min(10, max(1, num if num <= 10 else 7))
        elif dimension_idx == 1:
            score = 6 if num > 0 else 5
        else:
            score = 7

        response = f"结合你提供的信息，{dim['name']}维度初步评分为 {score} 分。你同意吗？"
        return MessageResponse(response=response, score=score, fact=user_message, need_confirmation=True, progress=100)

    # No numbers - no progress change
    response = f"能具体说说{dim['name']}方面的情况吗？"
    return MessageResponse(response=response, need_confirmation=False, progress=30)

# ============== API 路由 ==============
@app.on_event("startup")
async def startup():
    Base.metadata.create_all(bind=engine)

@app.get("/")
async def root():
    return {"message": "幸福设计系统 API"}

@app.post("/api/logs/start", response_model=LogStartResponse)
async def start_log(user_id: str = "default"):
    log_id = str(uuid4())
    db = SessionLocal()
    try:
        new_log = DailyLog(log_id=log_id, user_id=user_id, date=date.today(), current_dimension=0, dimension_turns=0)
        db.add(new_log)
        db.commit()
    finally:
        db.close()

    dim = DIMENSIONS[0]
    return LogStartResponse(log_id=log_id, date=date.today().isoformat(), dimension=dim["name"], question=dim["open_question"])

@app.post("/api/logs/{log_id}/message", response_model=MessageResponse)
async def send_message(log_id: str, request: MessageRequest):
    db = SessionLocal()
    try:
        log = db.query(DailyLog).filter(DailyLog.log_id == log_id).first()
        if not log:
            raise HTTPException(status_code=404, detail="Log not found")

        log.dimension_turns += 1
        turn_count = log.dimension_turns
        is_new = turn_count == 1

        result = generate_ai_response(request.dimension, request.message, turn_count, is_new)

        raw = log.raw_transcript or ""
        log.raw_transcript = raw + f"\n用户: {request.message}\nAI: {result.response}"
        now = datetime.now()
        log.created_at = now
        log.updated_at = now
        db.commit()

        return result
    finally:
        db.close()

@app.post("/api/logs/{log_id}/confirm", response_model=ConfirmScoreResponse)
async def confirm_score(log_id: str, request: ConfirmScoreRequest):
    db = SessionLocal()
    try:
        log = db.query(DailyLog).filter(DailyLog.log_id == log_id).first()
        if not log:
            raise HTTPException(status_code=404, detail="Log not found")

        dimension_idx = log.current_dimension
        score_record = DailyScore(score_id=str(uuid4()), log_id=log_id, user_id=log.user_id, date=log.date)

        score_field = ["health", "economy", "autonomy", "passion_skill", "relationship", "virtue", "meaning"][dimension_idx]
        setattr(score_record, score_field, request.score)
        db.add(score_record)

        log.dimension_turns = 0

        if dimension_idx >= len(DIMENSIONS) - 1:
            log.current_dimension = dimension_idx + 1
            db.commit()
            return ConfirmScoreResponse(status="completed", is_complete=True)
        else:
            next_idx = dimension_idx + 1
            next_dim = DIMENSIONS[next_idx]
            log.current_dimension = next_idx
            log.updated_at = datetime.now()
            db.commit()

            return ConfirmScoreResponse(status="confirmed", next_dimension=next_idx, next_question=next_dim["open_question"], is_complete=False)
    finally:
        db.close()

@app.get("/api/scores", response_model=ScoreResponse)
async def get_scores(user_id: str = "default"):
    return ScoreResponse(scores=[])

@app.get("/api/logs/history", response_model=LogsResponse)
async def get_history(user_id: str = "default"):
    return LogsResponse(logs=[])

@app.post("/api/speech/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):
    return JSONResponse({"text": ""})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)