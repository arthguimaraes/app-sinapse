import itertools
import json
import sqlite3
from contextlib import closing
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app import computing, db, engine, games, world_map
from app.main import app
from app.models import Item


@pytest.fixture(scope="module")
def client():
    with TestClient(app, base_url="http://127.0.0.1") as client:
        yield client


def query(sql):
    with closing(sqlite3.connect(db.DB_PATH)) as connection:
        return connection.execute(sql).fetchall()


def test_health_and_wal(client):
    assert client.get("/health").json() == {"status": "ok"}
    assert query("PRAGMA journal_mode") == [("wal",)]


def test_profile(client):
    body = client.get("/profile").json()
    assert body["name"] == "Arthur"
    assert len(body["ratings"]) == 8
    assert {r["rating"] for r in body["ratings"]} == {1000}


@pytest.fixture
def session_id(client):
    return start(client, "quiz_matematica")


def start(client, game_type=None):
    response = client.post("/sessions", json={"game_type": game_type})
    assert response.status_code == 201
    return response.json()["id"]


def ask(client, session_id):
    response = client.get(f"/sessions/{session_id}/next")
    assert response.status_code == 200
    return response.json()


def send(client, session_id, item_id, answer):
    body = {
        "item_id": item_id, "session_id": session_id, "time_ms": 1200, "answer_given": answer
    }  # fmt: skip
    return client.post("/attempts", json=body)


def right_answer(item_id):
    return json.loads(query(f"SELECT answer FROM item WHERE id = {item_id}")[0][0])["display"]


def playable_answer(item):
    """Uma resposta que acerta, no formato de cada jogo."""
    answer = json.loads(query(f"SELECT answer FROM item WHERE id = {item['id']}")[0][0])
    game = item["game_type"]
    if game == "clique_no_mapa":
        ring = max(world_map.RINGS[answer["code"]], key=len)
        points = (((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a in ring for b in ring)
        return next(f"{x},{y}" for x, y in points if world_map.inside(answer["code"], x, y))
    if game == "porta_logica":
        solutions = {c[1]: c[5] for c in computing.CIRCUITS}
        return solutions[answer["key"].removeprefix("circuit:")]
    if game in ("linha_do_tempo", "classifique", "fronteiras"):
        return answer["values"]
    if game == "conexoes":
        return [",".join(map(str, group["cards"])) for group in answer["groups"]]
    if item["game_type"] in ("flagle", "contorno", "globo", "elementle"):
        return [answer["display"]]
    return answer["values"] if games.GAMES[game].check else answer["display"]


def test_next_item_hides_the_answer(client, session_id):
    item = ask(client, session_id)
    assert item.keys() == {"id", "game_type", "subject", "rating", "payload"}
    assert item["payload"].keys() == {"prompt", "format"}


def test_correct_attempt_updates_rating_and_review(client, session_id):
    item = ask(client, session_id)
    response = send(client, session_id, item["id"], right_answer(item["id"]))
    assert response.status_code == 201
    body = response.json()
    assert body["score"] == 1
    assert body["explanation"]
    assert body["rating_after"] > body["rating_before"]
    assert query(f"SELECT rating, answers_count FROM item WHERE id = {item['id']}")[0] < (
        item["rating"], 1
    )  # fmt: skip
    assert query(
        "SELECT box, round(julianday(due_at) - julianday('now')), last_result"
        f" FROM review_state WHERE item_id = {item['id']}"
    ) == [(1, 1, 1)]
    saved = client.get("/profile").json()["ratings"]
    assert body["rating_after"] in [r["rating"] for r in saved if r["subject"] == "matematica"]


def test_wrong_item_comes_back_without_changing_rating(client, session_id):
    wrong = ask(client, session_id)["id"]
    assert send(client, session_id, wrong, "-99999").json()["score"] == 0
    for _ in range(3):
        item_id = ask(client, session_id)["id"]
        assert item_id != wrong
        send(client, session_id, item_id, right_answer(item_id))
    assert ask(client, session_id)["id"] == wrong
    body = send(client, session_id, wrong, right_answer(wrong)).json()
    assert body["score"] == 1
    assert body["rating_before"] == body["rating_after"]
    assert query(f"SELECT box, last_result FROM review_state WHERE item_id = {wrong}") == [(1, 0)]


def test_due_review_counts_again_in_a_session_left_open(client, session_id):
    item_id = ask(client, session_id)["id"]
    send(client, session_id, item_id, right_answer(item_id))
    with closing(sqlite3.connect(db.DB_PATH)) as connection:
        connection.execute(
            "UPDATE review_state SET due_at = '2020-01-01 00:00:00' WHERE item_id = ?", (item_id,)
        )
        connection.commit()
    body = send(client, session_id, item_id, right_answer(item_id)).json()
    assert body["rating_after"] > body["rating_before"]
    review = f"SELECT box, due_at > datetime('now') FROM review_state WHERE item_id = {item_id}"
    assert query(review) == [(2, 1)]


def test_due_review_is_served(client, session_id, monkeypatch):
    item_id = ask(client, session_id)["id"]
    send(client, session_id, item_id, right_answer(item_id))
    with closing(sqlite3.connect(db.DB_PATH)) as connection:
        connection.execute(
            "UPDATE review_state SET due_at = '2020-01-01 00:00:00' WHERE item_id = ?", (item_id,)
        )
        connection.commit()
    monkeypatch.setattr(engine.random, "random", lambda: 0.0)
    other_session = start(client, "quiz_matematica")
    assert ask(client, other_session)["id"] == item_id
    send(client, other_session, item_id, right_answer(item_id))
    assert query(f"SELECT box FROM review_state WHERE item_id = {item_id}") == [(2,)]


def test_rejected_attempts_save_nothing(client, session_id):
    item_id = ask(client, session_id)["id"]
    before = query("SELECT count(*) FROM attempt")
    assert send(client, session_id, item_id, "abc").status_code == 400
    assert send(client, session_id, item_id, "").status_code == 422
    assert send(client, session_id, item_id, "1" * 101).status_code == 422
    assert send(client, session_id, 999999, "1").status_code == 404
    assert send(client, session_id, 1, "1").status_code == 404  # diagnóstico, inativo
    assert send(client, 999999, item_id, "1").status_code == 404
    assert client.get("/sessions/999999/next").status_code == 404
    assert query("SELECT count(*) FROM attempt") == before


def test_mixed_session_alternates_subjects(client):
    session_id = start(client)
    subjects = []
    for _ in range(60):
        item = ask(client, session_id)
        subjects.append(item["subject"])
        answer = playable_answer(item)
        assert send(client, session_id, item["id"], answer).status_code == 201
    assert all(a != b for a, b in itertools.pairwise(subjects))
    assert set(subjects) <= {"geografia", "matematica", "quimica", "portugues", "historia", "ciencias", "ingles", "computacao"}


@pytest.mark.parametrize("game", ["flagle", "contorno"])
def test_guessing_games(client, game):
    session_id = start(client, game)
    item = ask(client, session_id)
    assert item["game_type"] == game
    right = right_answer(item["id"])
    wrong = "Brasil" if right != "Brasil" else "Chile"

    image = client.get(f"/items/{item['id']}/image")
    assert image.headers["content-type"] == "image/svg+xml"
    assert right not in json.dumps(item, ensure_ascii=False)

    url = f"/items/{item['id']}/guess"
    assert client.post(url, json={"guess": wrong}).json()["correct"] is False
    clue = client.post(url, json={"guess": right}).json()
    assert clue.items() >= {
        "name": right, "correct": True, "distance_km": 0, "bearing": 0, "proximity": 100
    }.items()  # fmt: skip
    assert client.get(f"/countries/{clue['code']}/flag").status_code == 200
    assert client.get("/countries/nada/flag").status_code == 404
    assert client.post(url, json={"guess": "Atlântida"}).status_code == 400

    assert send(client, session_id, item["id"], [wrong]).status_code == 400
    assert send(client, session_id, item["id"], right).status_code == 400
    assert send(client, session_id, item["id"], [wrong] * 7).status_code == 400
    assert send(client, session_id, item["id"], [wrong] * 10).status_code == 422
    body = send(client, session_id, item["id"], [wrong, right]).json()
    assert body["score"] == pytest.approx(0.9)
    assert body["correct_answer"] == right


def test_image_and_guess_only_for_image_games(client, session_id):
    item_id = ask(client, session_id)["id"]
    assert client.get(f"/items/{item_id}/image").status_code == 404
    assert client.post(f"/items/{item_id}/guess", json={"guess": "Brasil"}).status_code == 404


def test_unknown_game_is_rejected(client):
    assert client.post("/sessions", json={"game_type": "xadrez"}).status_code == 422


def test_countries_are_inserted_once(client):
    before = query("SELECT count(*) FROM item")
    with db.Session(db.engine) as session:
        games.sync(session)
    assert query("SELECT count(*) FROM item") == before


def test_exhausted_game_brings_a_review_forward(client):
    flagle = "SELECT id FROM item WHERE game_type = 'flagle'"
    with closing(sqlite3.connect(db.DB_PATH)) as connection:
        connection.execute(f"UPDATE item SET active = 0 WHERE id IN ({flagle} LIMIT -1 OFFSET 1)")
        connection.commit()
    (only,) = query(f"{flagle} AND active = 1")[0]
    try:
        session_id = start(client, "flagle")
        assert ask(client, session_id)["id"] == only
        send(client, session_id, only, [right_answer(only)])
        assert ask(client, start(client, "flagle"))["id"] == only
    finally:
        with closing(sqlite3.connect(db.DB_PATH)) as connection:
            connection.execute("UPDATE item SET active = 1 WHERE game_type = 'flagle'")
            connection.commit()


def test_foreign_host_is_rejected(client):
    assert client.get("/profile", headers={"host": "evil.example"}).status_code == 400


def test_models_match_migration(client):
    db.command.check(db.Config(db.BACKEND_DIR / "alembic.ini"))


def test_backup_is_daily_and_keeps_seven(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "sinapse.db")
    monkeypatch.setattr(db, "BACKUP_DIR", tmp_path / "backups")
    db.backup()
    assert not db.BACKUP_DIR.exists()

    with closing(sqlite3.connect(db.DB_PATH)) as connection:
        connection.execute("CREATE TABLE t (x)")
        connection.execute("INSERT INTO t VALUES (42)")
        connection.commit()
    db.BACKUP_DIR.mkdir()
    for day in range(1, 9):
        (db.BACKUP_DIR / f"sinapse-2020-01-0{day}.db").touch()

    db.backup()
    db.backup()

    names = sorted(p.name for p in db.BACKUP_DIR.iterdir())
    today = f"sinapse-{date.today().isoformat()}.db"
    assert names == [f"sinapse-2020-01-0{day}.db" for day in range(3, 9)] + [today]
    with closing(sqlite3.connect(db.BACKUP_DIR / today)) as copy:
        assert copy.execute("SELECT x FROM t").fetchall() == [(42,)]


@pytest.mark.parametrize("game", ["quiz_matematica", "quiz_geografia", "quiz_quimica"])
def test_learn_only_after_the_attempt_and_practice_the_same_topic(client, game):
    session_id = start(client, game)
    item = ask(client, session_id)
    assert client.get(f"/items/{item['id']}/learn").status_code == 404
    result = send(client, session_id, item["id"], right_answer(item["id"])).json()
    assert result["learn"]
    body = client.get(f"/items/{item['id']}/learn").json()
    assert body["practice"]
    assert body["cards"][0]["url"].startswith("https://pt.wikipedia.org/wiki/")
    other = client.get(f"/sessions/{session_id}/next", params={"like": item["id"]}).json()
    assert other["id"] != item["id"]
    assert other["game_type"] == game


def test_country_shape(client):
    assert client.get("/countries/BRA/shape").headers["content-type"] == "image/svg+xml"
    assert client.get("/countries/XXX/shape").status_code == 404


def test_sync_drops_only_unanswered_questions_without_topic(client, session_id):
    answered, waiting = ask(client, session_id)["id"], None
    send(client, session_id, answered, right_answer(answered))
    waiting = ask(client, session_id)["id"]
    with Session(db.engine) as database:
        for item_id in (answered, waiting):
            item = database.get_one(Item, item_id)
            item.answer = {k: v for k, v in item.answer.items() if k != "topic"}
        database.commit()
        games.sync(database)
    left = query(f"SELECT id FROM item WHERE id IN ({answered}, {waiting})")
    assert left == [(answered,)]


def test_clock_gets_harder_with_each_hit(client):
    session_id = start(client, "relogio")
    ratings = []
    for _ in range(5):
        item = ask(client, session_id)
        ratings.append(item["rating"])
        send(client, session_id, item["id"], right_answer(item["id"]))
    assert ratings[0] < ratings[2] < ratings[4]


@pytest.mark.parametrize("game", list(games.GAMES))
def test_every_game_accepts_its_own_answer(client, game):
    session_id = start(client, game)
    for _ in range(6):
        item = ask(client, session_id)
        assert item["game_type"] == game
        response = send(client, session_id, item["id"], playable_answer(item))
        assert response.status_code == 201, (item, response.json())
        assert response.json()["score"] == 1, item


def test_training_keeps_to_one_subject(client):
    session_id = client.post("/sessions", json={"subject": "computacao"}).json()["id"]
    assert {ask(client, session_id)["subject"] for _ in range(10)} == {"computacao"}


def test_daily_is_the_same_all_day_and_ends(client):
    session_id = client.post("/sessions", json={"daily": True}).json()["id"]
    subjects = []
    while item := ask(client, session_id):
        assert ask(client, session_id)["id"] == item["id"]
        subjects.append(item["subject"])
        assert send(client, session_id, item["id"], playable_answer(item)).status_code == 201
    assert len(subjects) == len(set(subjects)) == 8
    assert client.post("/sessions", json={"daily": True}).json()["id"] == session_id
    daily = client.get("/profile").json()["daily"]
    assert (daily["done"], daily["total"]) == (8, 8)


def test_reported_item_never_comes_back(client, session_id):
    item_id = ask(client, session_id)["id"]
    send(client, session_id, item_id, "-99999")
    assert client.post(f"/items/{item_id}/report").status_code == 204
    for _ in range(6):
        item = ask(client, session_id)
        assert item["id"] != item_id
        send(client, session_id, item["id"], right_answer(item["id"]))


def test_stats_and_profile_edit(client, session_id):
    item_id = ask(client, session_id)["id"]
    send(client, session_id, item_id, right_answer(item_id))
    profile = client.get("/profile").json()
    assert profile["streak"] == 1 and profile["xp"] > 0
    stats = client.get("/profile/stats").json()
    assert stats["history"][0]["answers"] == 1 and stats["curve"]["matematica"]
    body = {"name": " Ana ", "avatar": "🦊", "daily_goal_min": 20}
    assert client.put("/profile", json=body).status_code == 204
    assert client.get("/profile").json()["name"] == "Ana"
    assert client.put("/profile", json={**body, "name": " "}).status_code == 422


def test_stats_accept_answers_without_a_session(client, session_id):
    """As respostas da Fase 0 foram gravadas antes de existirem sessões."""
    for _ in range(2):
        item_id = ask(client, session_id)["id"]
        send(client, session_id, item_id, right_answer(item_id))
    with closing(sqlite3.connect(db.DB_PATH)) as connection:
        connection.execute(
            "UPDATE attempt SET session_id = NULL WHERE id = (SELECT max(id) FROM attempt)"
        )
        connection.commit()
    assert client.get("/profile/stats").json()["history"][0]["answers"] == 1


@pytest.mark.parametrize("game", ["astrodle", "termo", "conexoes", "porta_logica", "quiz_geografia"])
def test_giving_up_reveals_the_answer_and_counts_as_a_miss(client, game):
    session_id = client.post("/sessions", json={"game_type": game}).json()["id"]
    item = ask(client, session_id)
    result = send(client, session_id, item["id"], None).json()
    assert result["score"] == 0
    assert result["correct_answer"] == right_answer(item["id"])
    assert result["rating_after"] < result["rating_before"]


def test_curiosities_change_every_day(client):
    days = client.get("/curiosities").json()
    assert len(days) == 7
    assert len({d["text"] for d in days}) == 7
    assert all(d["subject"] in {"geografia", "ciencias", "quimica", "historia"} and d["text"] and d["detail"] for d in days)
