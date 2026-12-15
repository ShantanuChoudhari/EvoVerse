"""Seed script for initial EvoVerse leaderboard trainers and market listings."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.models.db import MarketListing, SessionLocal, User, init_db
from app.security.auth import hash_password


def seed() -> None:
    init_db()
    db = SessionLocal()
    try:
        rivals = [
            ("Rival_Kai", 1120, 1, 7),
            ("Rival_Lyra", 1185, 2, 12),
            ("Rival_Zephyr", 1290, 3, 18),
        ]
        for uname, elo, badges, caught in rivals:
            if not db.query(User).filter(User.username == uname).first():
                db.add(
                    User(
                        username=uname,
                        password_hash=hash_password("npc_seed_readonly"),
                        elo=elo,
                        badges_count=badges,
                        caught_count=caught,
                    )
                )
        if db.query(MarketListing).count() == 0:
            db.add_all(
                [
                    MarketListing(seller_username="Rival_Lyra", item_id="herb", quantity=5, unit_price=32),
                    MarketListing(seller_username="Rival_Zephyr", item_id="crystal", quantity=2, unit_price=145),
                ]
            )
        db.commit()
        print("Seeded EvoVerse database successfully!")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
