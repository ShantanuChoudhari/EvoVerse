from __future__ import annotations

import logging
import os
import time
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("evoverse")

from app.models.db import MarketListing, SaveSlot, User, get_db, init_db
from app.security.auth import (
    create_access_token,
    get_current_username,
    hash_password,
    verify_password,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="EvoVerse: The Living Universe API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:5175,http://127.0.0.1:5175",
    ).split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AuthRequest(BaseModel):
    username: str = Field(min_length=2, max_length=32)
    password: str = Field(min_length=4, max_length=128)


class SavePayload(BaseModel):
    slot_key: str = Field(default="slot1", pattern="^[a-zA-Z0-9_-]{1,32}$")
    data: Dict[str, Any]


class BattleValidateRequest(BaseModel):
    attacker_level: int = Field(ge=1, le=100)
    move_power: int = Field(ge=0, le=250)
    attacker_stat: int = Field(ge=1, le=999)
    defender_stat: int = Field(ge=1, le=999)
    effectiveness: float = Field(ge=0.0, le=4.0)


class MarketOrderRequest(BaseModel):
    item_id: str = Field(min_length=1, max_length=64)
    quantity: int = Field(ge=1, le=99)
    unit_price: int = Field(ge=1, le=10000)


_rate_buckets: Dict[str, List[float]] = defaultdict(list)
_metrics = {"requests_total": 0, "battle_validations_total": 0}


@app.middleware("http")
async def rate_limit_and_metrics(request: Request, call_next):
    _metrics["requests_total"] += 1
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    bucket = [ts for ts in _rate_buckets[ip] if now - ts < 60.0]
    if len(bucket) >= 180:
        raise HTTPException(status_code=429, detail="Rate limit exceeded")
    bucket.append(now)
    _rate_buckets[ip] = bucket
    return await call_next(request)


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "service": "evoverse-api"}


@app.get("/metrics", response_class=PlainTextResponse)
def prometheus_metrics() -> str:
    return (
        "# HELP evoverse_requests_total Total HTTP requests\n"
        "# TYPE evoverse_requests_total counter\n"
        f"evoverse_requests_total {_metrics['requests_total']}\n"
        "# HELP evoverse_ws_clients Connected arena WebSocket clients\n"
        "# TYPE evoverse_ws_clients gauge\n"
        f"evoverse_ws_clients {len(active_connections)}\n"
    )


@app.post("/api/auth/register")
def register(body: AuthRequest, db: Session = Depends(get_db)) -> Dict[str, str]:
    existing = db.query(User).filter(User.username == body.username).first()
    if existing:
        raise HTTPException(status_code=409, detail="Username already exists")
    user = User(username=body.username, password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.username)
    return {"access_token": token, "token_type": "bearer", "username": user.username}


@app.post("/api/auth/login")
def login(body: AuthRequest, db: Session = Depends(get_db)) -> Dict[str, str]:
    user = db.query(User).filter(User.username == body.username).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token(user.username)
    return {"access_token": token, "token_type": "bearer", "username": user.username}


@app.post("/api/saves")
def upsert_save(
    body: SavePayload,
    username: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Sync leaderboard metrics from authoritative save validation bounds
    elo = body.data.get("elo")
    if isinstance(elo, int) and 0 <= elo <= 5000:
        user.elo = elo
    badges = body.data.get("badges")
    if isinstance(badges, list):
        user.badges_count = min(16, len(badges))
    caught = body.data.get("caughtSpecies")
    if isinstance(caught, list):
        user.caught_count = min(300, len(caught))

    slot = (
        db.query(SaveSlot)
        .filter(SaveSlot.user_id == user.id, SaveSlot.slot_key == body.slot_key)
        .first()
    )
    if slot:
        slot.data = body.data
        slot.updated_at = datetime.now(timezone.utc)
    else:
        slot = SaveSlot(user_id=user.id, slot_key=body.slot_key, data=body.data)
        db.add(slot)

    db.commit()
    return {"ok": True, "slot_key": body.slot_key}


@app.get("/api/saves/{slot_key}")
def get_save(
    slot_key: str,
    username: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    slot = (
        db.query(SaveSlot)
        .filter(SaveSlot.user_id == user.id, SaveSlot.slot_key == slot_key)
        .first()
    )
    if not slot:
        raise HTTPException(status_code=404, detail="Save slot not found")
    return {"slot_key": slot.slot_key, "data": slot.data}


@app.get("/api/leaderboard")
def leaderboard(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    top = db.query(User).order_by(User.elo.desc()).limit(25).all()
    return [
        {
            "username": u.username,
            "elo": u.elo,
            "badges_count": u.badges_count,
            "caught_count": u.caught_count,
        }
        for u in top
    ]


@app.post("/api/battles/validate-damage")
def validate_damage(body: BattleValidateRequest) -> Dict[str, int]:
    """Server-authoritative damage verification matching the deterministic frontend formula."""
    if body.move_power == 0:
        return {"min_damage": 0, "max_damage": 0}
    base = (
        ((2 * body.attacker_level) / 5 + 2)
        * body.move_power
        * (body.attacker_stat / body.defender_stat)
    ) / 50 + 2
    min_dmg = max(1, int(base * body.effectiveness * 0.85))
    max_dmg = max(1, int(base * body.effectiveness * 1.5 * 1.5))
    return {"min_damage": min_dmg, "max_damage": max_dmg}


@app.post("/api/market/listings")
def create_listing(
    body: MarketOrderRequest,
    username: str = Depends(get_current_username),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    listing = MarketListing(
        seller_username=username,
        item_id=body.item_id,
        quantity=body.quantity,
        unit_price=body.unit_price,
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return {"id": listing.id, "status": listing.status}


@app.get("/api/market/listings")
def list_market(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(MarketListing).filter(MarketListing.status == "open").limit(50).all()
    return [
        {
            "id": r.id,
            "seller": r.seller_username,
            "item_id": r.item_id,
            "quantity": r.quantity,
            "unit_price": r.unit_price,
        }
        for r in rows
    ]


# Real-time WebSocket Arena / Trade Relay
active_connections: Dict[str, WebSocket] = {}


@app.websocket("/ws/arena/{client_id}")
async def arena_ws(websocket: WebSocket, client_id: str) -> None:
    await websocket.accept()
    active_connections[client_id] = websocket
    try:
        while True:
            payload = await websocket.receive_json()
            target_id = payload.get("target")
            if target_id and target_id in active_connections:
                await active_connections[target_id].send_json(
                    {"from": client_id, "event": payload.get("event")}
                )
            else:
                await websocket.send_json({"ack": True, "online_players": len(active_connections)})
    except WebSocketDisconnect:
        active_connections.pop(client_id, None)
