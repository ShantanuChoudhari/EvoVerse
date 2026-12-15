from fastapi.testclient import TestClient
from app.main import app


def test_health_and_metrics():
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        m = client.get("/metrics")
        assert m.status_code == 200
        assert "evoverse_requests_total" in m.text


def test_auth_save_leaderboard_and_market_flow():
    with TestClient(app) as client:
        uname = "trainer_pytest"
        reg = client.post("/api/auth/register", json={"username": uname, "password": "secret123"})
        if reg.status_code == 409:
            reg = client.post("/api/auth/login", json={"username": uname, "password": "secret123"})
        assert reg.status_code == 200
        token = reg.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        save_res = client.post(
            "/api/saves",
            json={
                "slot_key": "slot1",
                "data": {"elo": 1150, "badges": ["Zephyr Crest"], "caughtSpecies": ["001_pyrokit"]},
            },
            headers=headers,
        )
        assert save_res.status_code == 200

        loaded = client.get("/api/saves/slot1", headers=headers)
        assert loaded.status_code == 200
        assert loaded.json()["data"]["elo"] == 1150

        lb = client.get("/api/leaderboard")
        assert lb.status_code == 200
        assert any(row["username"] == uname for row in lb.json())

        dmg = client.post(
            "/api/battles/validate-damage",
            json={
                "attacker_level": 10,
                "move_power": 60,
                "attacker_stat": 40,
                "defender_stat": 30,
                "effectiveness": 2.0,
            },
        )
        assert dmg.status_code == 200
        assert dmg.json()["min_damage"] > 0

        listing = client.post(
            "/api/market/listings",
            json={"item_id": "potion", "quantity": 2, "unit_price": 110},
            headers=headers,
        )
        assert listing.status_code == 200
