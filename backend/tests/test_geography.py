import pytest

from app import geography


@pytest.mark.parametrize(
    ("start", "end", "km", "degrees"),
    [
        ([0, 0], [0, 90], 10008, 90),
        ([0, 0], [10, 0], 1112, 0),
        ([0, 0], [-10, 0], 1112, 180),
        ([0, 170], [0, -170], 2224, 90),  # atravessa a linha de data
    ],
)
def test_distance_and_bearing(start, end, km, degrees):
    distance, bearing = geography.distance_and_bearing(start, end)
    assert distance == pytest.approx(km, abs=1)
    assert bearing == pytest.approx(degrees, abs=0.01)


def test_clues_of_a_wrong_guess():
    clue = geography.check_guess({"key": "contorno:JPN", "values": ["Japão"]}, "brasil")
    assert clue["name"] == "Brasil"
    assert 15_000 < clue["distance_km"] < 18_500
    assert clue["proximity"] == int(100 * (1 - clue["distance_km"] / 20_000))


def test_twin_flags_accept_either_country():
    item = next(i for i in geography.build_items() if i.answer["key"] == "flagle:ROU")
    assert geography.check_guess(item.answer, "Chade")["correct"]


def test_every_item_is_winnable_and_has_its_image():
    for item in geography.build_items():
        path = geography.image_path(item.answer)
        assert path is None or path.exists()
        if item.game_type in ("flagle", "contorno"):
            assert geography.grade_guesses(item.answer, [item.answer["display"]]) == 1
        elif item.game_type == "fronteiras":
            assert geography.grade_route(item.answer, item.answer["values"]) == 1
        else:
            assert geography.grade_quiz(item.answer, item.answer["display"])
            options = item.payload.get("options")
            assert options is None or len(set(options)) == len(options) >= 4


def test_guess_tells_about_the_guessed_country_and_every_flag_exists():
    clue = geography.check_guess({"key": "globo:JPN", "values": ["Japão"]}, "brasil")
    assert (clue["code"], clue["capital"], clue["continent"]) == ("BRA", "Brasília", "América")
    assert all(geography.image_path({"flag": code}).exists() for code in geography.COUNTRIES)


def test_border_route_rewards_the_shortest_valid_path():
    answer = {"from": "FRA", "to": "MAR", "values": ["Espanha"]}
    assert geography.grade_route(answer, ["Espanha"]) == 1
    assert geography.grade_route(answer, ["Bélgica", "Espanha"]) == 0  # Bélgica não encosta na Espanha
    assert geography.grade_route(answer, ["Andorra", "Espanha"]) == 0.67  # válido, um passo a mais
