import os
from datetime import date, datetime
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, String, Text, Integer, Date, DateTime, JSON
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./happiness.db")

app = FastAPI(title="幸福设计系统 API")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# Pydantic models
class LogStartResponse(BaseModel):
    log_id: str
    date: str


class MessageRequest(BaseModel):
    message: str
    dimension: int


class MessageResponse(BaseModel):
    response: str
    score: int | None = None
    fact: str | None = None


class ScoreResponse(BaseModel):
    scores: list[dict]


class LogsResponse(BaseModel):
    logs: list[dict]


# Database models
class User(Base):
    __tablename__ = "users"

    user_id = Column(String(36), primary_key=True, default=lambda: str(uuid4())
    username = Column(String)
    email = Column(String)
    底线_threshold = Column(JSON, default=lambda: {
        "health": 6, "economy": 6, "autonomy": 6,
        "passion_skill": 6, "relationship": 6,
        "virtue": 6, "meaning": 6
    })


class DailyLog(Base):
    __tablename__ = "daily_logs"

    log_id = Column(String(36), primary_key=True, default=lambda: str(uuid4()))
    user_id = Column(String(36), nullable=False)
    date = Column(Date, default=date.today)
    raw_transcript = Column(Text)
    summary_text = Column(Text)
    current_dimension = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now)


class DailyScore(Base):
    __tablename__ = "daily_scores"

    score_id = Column(String(36), primary_key=True, default=lambda: str(uuid4()))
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


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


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
        new_log = DailyLog(
            log_id=log_id,
            user_id=user_id,
            date=date.today(),
            current_dimension=0
        )
        db.add(new_log)
        db.commit()
    finally:
        db.close()

    return LogStartResponse(
        log_id=log_id,
        date=date.today().isoformat()
    )


@app.post("/api/logs/{log_id}/message", response_model=MessageResponse)
async def send_message(log_id: str, request: MessageRequest):
    # AI prompt for dimension questioning
    dimensions = ["健康", "经济", "自主", "热爱与擅长", "人际", "美德", "意义"]
    dimension = dimensions[request.dimension]

    # Mock AI response - replace with actual LLM call
    response_text = f"好的，关于{dimension}，我了解了。请具体说说是怎样的情况？"
    score = None

    # If user provides a number, extract it as potential score
    try:
        if any(word in request.message for word in ["小时", "分", "天", "次", "元"]):
            score = 7  # Default score for demo
    except:
        pass

    return MessageResponse(
        response=response_text,
        score=score,
        fact=request.message
    )


@app.post("/api/logs/{log_id}/next")
async def next_dimension(log_id: str, dimension: int):
    return {"status": "ok", "next_dimension": dimension + 1}


@app.get("/api/scores", response_model=ScoreResponse)
async def get_scores(user_id: str = "default"):
    return ScoreResponse(scores=[])


@app.get("/api/logs/history", response_model=LogsResponse)
async def get_history(user_id: str = "default"):
    return LogsResponse(logs=[])


# Speech endpoints
@app.post("/api/speech/transcribe")
async def transcribe_audio():
    # Placeholder - implement with Whisper
    return {"text": ""}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)