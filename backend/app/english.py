"""Inglês: vocabulário e trilho dos tempos verbais, com conjugador próprio."""

import json
import random
import re
from functools import partial
from itertools import product

from app.answers import normalize
from app.geography import DATA_DIR
from app.models import Item
from app.quiz import build

DATA = json.loads((DATA_DIR / "english.json").read_text(encoding="utf-8"))
VOCABULARY: list[dict] = DATA["vocabulary"]  # da mais comum para a mais rara
GUESSES = {word: word for word in DATA["guesses"].split()}

# --- Vocabulário ------------------------------------------------------------

word_item = partial(
    build, "vocabulario", "ingles",
    source="FreeDict e FrequencyWords", license="GPL-2.0-or-later e CC-BY-SA-4.0",
)  # fmt: skip


def build_items() -> list[Item]:
    english: dict[str, list[str]] = {}  # tradução -> todas as palavras inglesas com esse sentido
    for entry in VOCABULARY:
        for meaning in entry["pt"]:
            english.setdefault(meaning, []).append(entry["en"])
    items = []
    for position, entry in enumerate(VOCABULARY):
        word, meanings = entry["en"], entry["pt"]
        base = 800 + 700 * position / len(VOCABULARY)
        near = VOCABULARY[max(position - 60, 0) : position + 60]
        wrong = [v for v in near if not set(v["pt"]) & set(meanings)]
        picked = random.Random(word).sample(wrong, 3)
        why = f"{word}: {', '.join(meanings)}."
        items.append(
            word_item(f"en_pt:{word}", base, f"O que significa “{word}”?", meanings[0], why,
                      values=meanings, options=[v["pt"][0] for v in picked])
        )  # fmt: skip
        items.append(
            word_item(f"en_pt_typed:{word}", base + 200, f"Traduza para o português: {word}",
                      meanings[0], why, values=meanings)
        )  # fmt: skip
        if meanings[0] in english:
            accepted = english.pop(meanings[0])  # uma pergunta por sentido
            items.append(
                word_item(f"pt_en:{word}", base + 300, f"Traduza para o inglês: {meanings[0]}",
                          word, f"Também valem: {', '.join(accepted)}." if len(accepted) > 1
                          else why, values=accepted)
            )  # fmt: skip
    return items


# --- Conjugação -------------------------------------------------------------

# Infinitivo, passado e particípio (quando irregulares) e complementos.
VERBS = [
    ("work", None, None, ["in a hospital", "at home"]), ("play", None, None, ["tennis", "the piano"]),
    ("study", None, None, ["history", "in the library"]), ("cook", None, None, ["dinner", "lunch"]),
    ("clean", None, None, ["the kitchen", "the house"]), ("watch", None, None, ["a movie", "the news"]),
    ("visit", None, None, ["a museum", "a friend"]), ("wash", None, None, ["the car", "the dishes"]),
    ("help", None, None, ["a neighbor", "the teacher"]), ("paint", None, None, ["the wall", "a picture"]),
    ("write", "wrote", "written", ["a letter", "a report"]), ("read", "read", "read", ["a book", "the newspaper"]),
    ("eat", "ate", "eaten", ["an apple", "breakfast"]), ("drink", "drank", "drunk", ["coffee", "water"]),
    ("drive", "drove", "driven", ["a truck", "to the office"]), ("buy", "bought", "bought", ["fresh bread", "a ticket"]),
    ("make", "made", "made", ["a cake", "a plan"]), ("teach", "taught", "taught", ["English", "a class"]),
    ("take", "took", "taken", ["the bus", "a photo"]), ("sing", "sang", "sung", ["a song", "in a choir"]),
    ("swim", "swam", "swum", ["in the lake", "in the pool"]), ("run", "ran", "run", ["in the park", "on the beach"]),
    ("speak", "spoke", "spoken", ["Spanish", "to the manager"]), ("send", "sent", "sent", ["an email", "a package"]),
    ("do", "did", "done", ["the homework", "the shopping"]), ("build", "built", "built", ["a house", "a bridge"]),
    ("sell", "sold", "sold", ["old books", "flowers"]), ("draw", "drew", "drawn", ["a map", "a horse"]),
]  # fmt: skip
# Com "since", só ações que duram ou se repetem.
LASTING = ("work", "play", "study", "teach", "drive", "sing", "speak", "sell")
SUBJECTS = [
    ("I", 1), ("you", 2), ("he", 3), ("she", 3), ("we", 2), ("they", 2), ("my sister", 3),
    ("the students", 2), ("Tom", 3),
]  # fmt: skip


def past(verb: tuple) -> str:
    return verb[1] or _ed(verb[0])


def participle(verb: tuple) -> str:
    return verb[2] or _ed(verb[0])


def _ed(base: str) -> str:
    if base.endswith("e"):
        return base + "d"
    return base[:-1] + "ied" if re.search("[^aeiou]y$", base) else base + "ed"


def ing(base: str) -> str:
    if base in ("swim", "run"):
        return base + base[-1] + "ing"
    return (base[:-1] if base.endswith("e") else base) + "ing"


def third(base: str) -> str:
    if re.search("(s|sh|ch|x|o)$", base):
        return base + "es"
    return base[:-1] + "ies" if re.search("[^aeiou]y$", base) else base + "s"


def be(person: int, then: bool = False) -> str:
    if then:
        return "were" if person == 2 else "was"
    return {1: "am", 2: "are", 3: "is"}[person]


def conjugate(tense: str, person: int, verb: tuple) -> tuple[str, str]:
    """Auxiliar e verbo. Sem auxiliar na afirmativa, ele vem só na negativa e na pergunta."""
    base = verb[0]
    have = "has" if person == 3 else "have"
    return {
        "present simple": ("does" if person == 3 else "do", base),
        "present continuous": (be(person), ing(base)),
        "past simple": ("did", base),
        "future": ("will", base),
        "present perfect": (have, participle(verb)),
        "past continuous": (be(person, then=True), ing(base)),
        "past perfect": ("had", participle(verb)),
        "future perfect": ("will", f"have {participle(verb)}"),
    }[tense]


def phrase(tense: str, person: int, verb: tuple) -> str:
    if tense == "present simple":
        return third(verb[0]) if person == 3 else verb[0]
    if tense == "past simple":
        return past(verb)
    return " ".join(conjugate(tense, person, verb))


# Tempo, desenho na linha, marcadores e explicação. A ordem é a dos níveis 1 a 8.
TENSES = [
    ("present simple", "Vários pontos repetidos", ["every day", "on Mondays", "twice a week"],
     "hábito ou rotina: a ação se repete"),
    ("present continuous", "Barra em volta do agora", ["right now", "at the moment"],
     "a ação está em andamento agora"),
    ("past simple", "Ponto fechado no passado", ["yesterday", "last week", "in 2015"],
     "a ação começou e terminou no passado"),
    ("future", "Ponto à frente do agora", ["tomorrow", "next week"], "a ação ainda vai acontecer"),
    ("present perfect", "Seta do passado até o agora", ["since 2019", "since last year"],
     "a ação começou no passado e continua até agora"),
    ("past continuous", "Barra em volta de um ponto do passado",
     ["when I called", "when the lights went out"], "a ação estava em andamento quando outra aconteceu"),
    ("past perfect", "Dois pontos no passado, um antes do outro",
     ["before I arrived", "before the store closed"], "a ação terminou antes de outra ação passada"),
    ("future perfect", "Seta até um ponto no futuro", ["by Friday", "by next month"],
     "a ação estará terminada antes de um momento futuro"),
]  # fmt: skip
IDEAS = {name: idea for name, idea, *_ in TENSES}


# --- Trilho dos tempos verbais ----------------------------------------------

CONTRACTIONS = [
    (r"\bwon't\b", ["will not"]), (r"\bcan't\b", ["can not"]), (r"n't\b", [" not"]),
    (r"'re\b", [" are"]), (r"'ve\b", [" have"]), (r"'ll\b", [" will"]), (r"'m\b", [" am"]),
    (r"'s\b", [" is", " has"]), (r"'d\b", [" had", " would"]),
]  # fmt: skip


def readings(text: str) -> set[str]:
    """Sem contrações nem pontuação. She's vale por she is e por she has."""
    found = {re.sub("[’`´]", "'", text.lower())}
    for pattern, options in CONTRACTIONS:
        found = {re.sub(pattern, option, t) for t, option in product(found, options)}
    return {normalize(t) for t in found}


def grade(answer: dict, given: str) -> bool:
    accepted = set().union(*map(readings, answer["values"]))
    return not readings(given).isdisjoint(accepted)


def _sentence(text: str, end: str = ".") -> str:
    return text[0].upper() + text[1:] + end


class Case:
    """Sujeito, verbo, complemento e marcador sorteados para um tempo."""

    def __init__(self, level: int):
        self.level = level
        self.tense, self.idea, markers, self.reason = TENSES[level - 1]
        self.subject, self.person = random.choice(SUBJECTS)
        lasting = self.tense == "present perfect"
        self.verb = random.choice([v for v in VERBS if not lasting or v[0] in LASTING])
        self.rest = random.choice(self.verb[3])
        self.marker = random.choice(markers)
        self.why = f"“{self.marker}” indica {self.tense}: {self.reason}."

    def forms(self, tense: str | None = None) -> list[str]:
        """Formas verbais aceitas."""
        tense = tense or self.tense
        forms = [phrase(tense, self.person, self.verb)]
        if tense == "future":
            forms.append(f"{be(self.person)} going to {self.verb[0]}")
        if tense == "present perfect":
            forms.append(f"{'has' if self.person == 3 else 'have'} been {ing(self.verb[0])}")
        return forms

    def full(self, form: str) -> str:
        return _sentence(f"{self.subject} {form} {self.rest} {self.marker}")

    def all_full(self) -> list[str]:
        return [self.full(form) for form in self.forms()]


def where(level: int) -> dict:
    case = Case(level)
    others = [idea for idea in IDEAS.values() if idea != case.idea]
    right = case.all_full()[0]
    options = random.sample([case.idea, *random.sample(others, 3)], 4)
    return {"prompt": f"Qual desenho combina com: {right}", "options": options, "drawings": True,
            "values": [case.idea], "why": case.why}  # fmt: skip


def which(level: int) -> dict:
    case = Case(level)
    words = f"{case.subject} / {case.verb[0]} / {case.rest} / {case.marker}"
    return {"prompt": f"Escreva a frase do desenho: {words}", "line": case.idea,
            "format": "Digite a frase inteira em inglês.", "values": case.all_full(), "why": case.why}  # fmt: skip


def complete(level: int) -> dict:
    case = Case(level)
    blank = case.full(f"____ ({case.verb[0]})")
    data = {"prompt": f"Complete: {blank}", "format": "Digite só o que falta, sem o sujeito.",
            "values": case.forms(), "why": case.why}  # fmt: skip
    # Nestes, outro tempo também caberia na lacuna: o desenho tira a dúvida.
    return data | ({"line": case.idea} if level == 1 or level >= 6 else {})


def detective(level: int) -> dict:
    case = Case(level)
    wrong = {
        "present continuous": "past simple",
        "past simple": "present perfect", "future": "past simple",
        "present perfect": "present simple", "past continuous": "present continuous",
        "past perfect": "present perfect", "future perfect": "past perfect",
    }[case.tense]  # fmt: skip
    shown = case.full(case.forms(wrong)[0])
    data = {"prompt": f"O tempo verbal está errado. Corrija: {shown}",
            "format": "Digite a frase inteira corrigida.", "values": case.all_full(), "why": case.why}  # fmt: skip
    return data | ({"line": case.idea} if level >= 6 else {})


def transform(level: int) -> dict:
    case = Case(level)
    auxiliary, main = conjugate(case.tense, case.person, case.verb)
    sentence = case.all_full()[0]
    if random.random() < 0.5:
        kind = "negativa"
        right = case.full(f"{auxiliary} not {main}")
    else:
        kind = "pergunta"
        right = _sentence(f"{auxiliary} {case.subject} {main} {case.rest} {case.marker}", "?")
    return {"prompt": f"Transforme em {kind}: {sentence}", "format": "Digite a frase inteira.",
            "values": [right], "why": f"Em {case.tense}, o auxiliar é “{auxiliary}”: na negativa, ele "
            "recebe “not”; na pergunta, vai para antes do sujeito."}  # fmt: skip


def conditional(_level: int) -> dict:
    case = Case(1)
    base, rest = case.verb[0], case.rest
    has = "has" if case.person == 3 else "have"
    condition, values, why = random.choice([
        (f"{has} time", [f"will {base}"], "condição possível: if + presente, will + verbo"),
        ("had time", [f"would {base}"], "situação imaginária: if + passado, would + verbo"),
        ("had had time", [f"would have {participle(case.verb)}"],
         "passado que não aconteceu: if + past perfect, would have + particípio"),
    ])  # fmt: skip
    pronoun = {"my sister": "she", "the students": "they", "Tom": "he"}.get(case.subject, case.subject)
    return {"prompt": f"Complete: If {case.subject} {condition}, {pronoun} ____ ({base}) {rest}.",
            "format": "Digite só o que falta, sem o sujeito.", "values": values, "why": f"É uma {why}."}  # fmt: skip


def passive(_level: int) -> dict:
    # Só complementos que são objeto direto podem virar sujeito.
    verb, thing = random.choice([
        (v, o) for v in VERBS for o in v[3] if re.match("(a|an|the) ", o) and v[0] not in ("take", "run")
    ])  # fmt: skip
    person = 2 if thing == "the dishes" else 3
    auxiliary, active = random.choice([
        (be(person), third(verb[0])), (be(person, then=True), past(verb)), ("will be", f"will {verb[0]}"),
    ])  # fmt: skip
    who = random.choice(["Ana", "Tom", "my sister"])
    return {"prompt": f"Passe para a voz passiva: {_sentence(f'{who} {active} {thing}')}",
            "format": "Digite a frase inteira, com “by”.",
            "values": [_sentence(f"{thing} {auxiliary} {participle(verb)} by {who}")],
            "why": "Na passiva, o objeto vira sujeito: be no tempo da frase + particípio + by."}  # fmt: skip


def reported(_level: int) -> dict:
    verb = random.choice(VERBS)
    rest = random.choice(verb[3])
    who, pronoun = random.choice([("Ana", "she"), ("Tom", "he")])
    said, told = random.choice([
        (verb[0], past(verb)), (f"am {ing(verb[0])}", f"was {ing(verb[0])}"),
        (f"will {verb[0]}", f"would {verb[0]}"), (f"have {participle(verb)}", f"had {participle(verb)}"),
    ])  # fmt: skip
    start = f"{who} said"
    return {"prompt": f"Passe para o discurso indireto: {who} said: “I {said} {rest}.”",
            "format": f"Digite a frase inteira, começando com “{start}”.",
            "values": [f"{start} that {pronoun} {told} {rest}.", f"{start} {pronoun} {told} {rest}."],
            "why": f"No discurso indireto, “I” vira “{pronoun}” e o verbo recua um tempo: {said} → {told}."}  # fmt: skip


TRAIL = [(where, 0), (complete, 60), (detective, 120), (transform, 120), (which, 160)]


def generate(rating: float) -> Item:
    level = round((rating - 880) / 80) + random.choice((-1, 0, 0, 1))  # mistura os tempos vizinhos
    level = min(max(level, 1), 10)
    if level > len(TENSES):
        make, bonus = random.choice([(conditional, 0)] if level == 9 else [(passive, 0), (reported, 60)])
    else:
        # Com “every day” quase todo tempo é possível: no nível 1, não há erro inequívoco.
        make, bonus = random.choice([t for t in TRAIL if level > 1 or t[0] is not detective])
    made = make(level)
    values, why = made.pop("values"), made.pop("why")
    return Item(
        game_type="tempos_verbais",
        subject="ingles",
        payload=made,
        answer={"values": values, "display": values[0]},
        explanation=why,
        rating=880 + 80 * (level - 1) + bonus,
        source="gerador",
        lang="pt-BR",
    )
