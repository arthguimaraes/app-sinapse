"""Computação: Bits e bases, Porta lógica, Qual é o resultado? e quiz de arquitetura e backend."""

import contextlib
import io
import math
import random
import sqlite3
import sys
from functools import partial
from http import HTTPStatus
from itertools import product

from app.answers import InvalidAnswer
from app.math_quiz import level_rating
from app.models import Item
from app.quiz import build, decimal

VARIANTS = 12  # versões de cada conta


def _level(rating: float, top: int) -> int:
    return min(max(round((rating - 800) / 150), 1), top)


# --- Bits e bases -----------------------------------------------------------

PREFIX = {2: "0b", 10: "", 16: "0x"}
FORM = {2: "Digite em binário.", 10: "Digite em decimal.", 16: "Digite em hexadecimal."}


def grade_bits(answer: dict, given: str) -> bool:
    """Zeros à esquerda, espaços e o prefixo da base não contam."""
    text = "".join(given.lower().replace("−", "-").split()).removeprefix(PREFIX[answer["base"]])
    # int() aceitaria "_" e o sinal em qualquer base.
    if "_" in text or (text[:1] in ("+", "-") and answer["base"] != 10):
        raise InvalidAnswer
    try:
        return int(text, answer["base"]) == answer["number"]
    except ValueError:
        raise InvalidAnswer from None


def _bits(value: int, width: int = 8) -> str:
    text = f"{value:0{width}b}"
    start = len(text) % 4
    groups = [text[:start]] if start else []
    return " ".join(groups + [text[i : i + 4] for i in range(start, len(text), 4)])


def _powers(value: int) -> str:
    parts = [str(2**i) for i in range(value.bit_length() - 1, -1, -1) if value >> i & 1]
    return f"{' + '.join(parts)} = {value}"


def _divisions(value: int) -> str:
    steps, left = [], value
    while left:
        steps.append(f"{left} ÷ 2 = {left // 2}, resto {left % 2}")
        left //= 2
    return "; ".join(steps) + ". Leia os restos do último ao primeiro"


def _bits_question(level: int) -> tuple[str, int, int, str]:
    """Pergunta, resposta, base da resposta e explicação."""
    n, small = random.randint(17, 255), random.randint(5, 63)
    a, b = random.randint(1, 255), random.randint(1, 255)
    x, y = random.randint(130, 250), random.randint(130, 250)
    size = random.randint(2, 128)
    stored = 256 - size
    word, other = random.randint(0x1000, 0xFFFF), random.randint(0x1000, 0xFFFF)
    nibbles = "cada dígito hexadecimal são 4 bits"
    dec, binary, hexa = 10, 2, 16
    questions = {
        1: [(f"Binário {_bits(small)} em decimal", small, dec, _powers(small))],
        2: [
            (f"Decimal {n} em binário", n, binary, f"{_divisions(n)}: {_bits(n)}"),
            (f"Binário {_bits(n)} em decimal", n, dec, _powers(n)),
        ],
        3: [
            (f"Hexadecimal {n:X} em decimal", n, dec, f"{n >> 4} × 16 + {n & 15} = {n}"),
            (f"Binário {_bits(n)} em hexadecimal", n, hexa, f"{nibbles}: {_bits(n)} = {n:X}"),
            (f"Decimal {n} em hexadecimal", n, hexa, f"{n} = {n >> 4} × 16 + {n & 15}: {n:X}"),
        ],
        4: [
            (f"Hexadecimal {word:X} em binário", word, binary, f"{nibbles}: {_bits(word, 16)}"),
            (f"Binário {_bits(word, 16)} em hexadecimal", word, hexa, f"{nibbles}: {word:X}"),
        ],
        5: [
            (f"{_bits(a)} AND {_bits(b)}", a & b, binary, "o resultado tem 1 só onde os dois têm 1"),
            (f"{_bits(a)} OR {_bits(b)}", a | b, binary, "o resultado tem 1 onde algum dos dois tem 1"),
            (f"{_bits(a)} XOR {_bits(b)}", a ^ b, binary, "o resultado tem 1 onde os bits são diferentes"),
            (f"{small} << 3", small << 3, dec, f"cada passo à esquerda dobra: {small} × 8 = {small << 3}"),
            (f"{n} >> 2", n >> 2, dec, f"cada passo à direita divide por 2: {n} ÷ 4, sem o resto"),
        ],
        6: [
            (f"−{size} em binário, com 8 bits em complemento de dois", stored, binary,
             f"inverta os bits de {size} ({_bits(size)}) e some 1: {_bits(stored)}"),
        ],
        7: [
            (f"{_bits(stored)} está em complemento de dois, com 8 bits. Qual é o valor?", -size, dec,
             f"o primeiro bit vale −128, e o resto soma normalmente: {stored} − 256 = −{size}"),
            (f"Em 8 bits sem sinal, quanto dá {x} + {y}?", (x + y) % 256, dec,
             f"só cabem valores de 0 a 255, e o que passa dá a volta: {x + y} − 256 = {(x + y) % 256}"),
        ],
        8: [
            (f"−{100 * size} em hexadecimal, com 16 bits em complemento de dois", 65536 - 100 * size, hexa,
             f"65536 − {100 * size} = {65536 - 100 * size}, que é {65536 - 100 * size:X} em hexadecimal"),
            (f"NOT {word:X}{other:X} (hexadecimal de 32 bits)", ~(word << 16 | other) & 0xFFFFFFFF, hexa,
             "troque cada dígito pela diferença dele até F (15)"),
        ],
    }  # fmt: skip
    return random.choice(questions[level])


def generate_bits(rating: float) -> Item:
    level = _level(rating, 8)
    prompt, value, base, why = _bits_question(level)
    shown = {2: _bits(abs(value)), 10: str(value).replace("-", "−"), 16: f"{value:X}"}[base]
    return Item(
        game_type="bits",
        subject="computacao",
        payload={"prompt": prompt, "format": FORM[base]},
        answer={"base": base, "number": value, "values": [shown], "display": shown},
        explanation=f"{why[0].upper()}{why[1:]}.",
        rating=level_rating(level),
        source="gerador",
        lang="pt-BR",
    )


# --- Porta lógica -----------------------------------------------------------

GATES = {
    "AND": lambda a, b: a & b, "OR": lambda a, b: a | b, "NOT": lambda a, _b: 1 - a,
    "XOR": lambda a, b: a ^ b, "NAND": lambda a, b: 1 - (a & b), "NOR": lambda a, b: 1 - (a | b),
}  # fmt: skip
ALL = list(GATES)
BASIC = ["AND", "OR", "NOT"]
MAX_ANSWER = 9  # linhas da resposta: portas e saídas
# Nível, nome, entradas, portas permitidas, saídas e um circuito que resolve.
CIRCUITS = [
    (1, "AND", "AB", ALL, {"S": "A AND B"}, ["G1=AND A B", "S=G1"]),
    (1, "OR", "AB", ALL, {"S": "A OR B"}, ["G1=OR A B", "S=G1"]),
    (1, "XOR", "AB", ALL, {"S": "A XOR B"}, ["G1=XOR A B", "S=G1"]),
    (1, "NAND", "AB", ALL, {"S": "NOT (A AND B)"}, ["G1=NAND A B", "S=G1"]),
    (1, "NOR", "AB", ALL, {"S": "NOT (A OR B)"}, ["G1=NOR A B", "S=G1"]),
    (2, "A e não B", "AB", BASIC, {"S": "A AND (NOT B)"}, ["G1=NOT B", "G2=AND A G1", "S=G2"]),
    (2, "A ou não B", "AB", BASIC, {"S": "A OR (NOT B)"}, ["G1=NOT B", "G2=OR A G1", "S=G2"]),
    (2, "Igualdade", "AB", ALL, {"S": "NOT (A XOR B)"}, ["G1=XOR A B", "G2=NOT G1", "S=G2"]),
    (3, "NOT só com NAND", "A", ["NAND"], {"S": "NOT A"}, ["G1=NAND A A", "S=G1"]),
    (3, "AND só com NAND", "AB", ["NAND"], {"S": "A AND B"}, ["G1=NAND A B", "G2=NAND G1 G1", "S=G2"]),
    (3, "AND de três entradas", "ABC", ALL, {"S": "A AND B AND C"}, ["G1=AND A B", "G2=AND G1 C", "S=G2"]),
    (3, "A e B, ou C", "ABC", ALL, {"S": "(A AND B) OR C"}, ["G1=AND A B", "G2=OR G1 C", "S=G2"]),
    (4, "OR só com NAND", "AB", ["NAND"], {"S": "A OR B"},
     ["G1=NAND A A", "G2=NAND B B", "G3=NAND G1 G2", "S=G3"]),
    (4, "AND só com NOR", "AB", ["NOR"], {"S": "A AND B"},
     ["G1=NOR A A", "G2=NOR B B", "G3=NOR G1 G2", "S=G3"]),
    (4, "Meio somador", "AB", ALL, {"S": "A XOR B", "V": "A AND B"},
     ["G1=XOR A B", "G2=AND A B", "S=G1", "V=G2"]),
    (4, "Paridade de três bits", "ABC", ALL, {"S": "A XOR B XOR C"}, ["G1=XOR A B", "G2=XOR G1 C", "S=G2"]),
    (5, "XOR sem a porta XOR", "AB", BASIC, {"S": "(A OR B) AND NOT (A AND B)"},
     ["G1=OR A B", "G2=AND A B", "G3=NOT G2", "G4=AND G1 G3", "S=G4"]),
    (5, "Maioria de três", "ABC", ALL, {"S": "(A AND B) OR (C AND (A OR B))"},
     ["G1=AND A B", "G2=OR A B", "G3=AND C G2", "G4=OR G1 G3", "S=G4"]),
    (5, "Multiplexador: C escolhe entre A (0) e B (1)", "ABC", ALL, {"S": "(A AND NOT C) OR (B AND C)"},
     ["G1=NOT C", "G2=AND A G1", "G3=AND B C", "G4=OR G2 G3", "S=G4"]),
    (6, "XOR só com NAND", "AB", ["NAND"], {"S": "A XOR B"},
     ["G1=NAND A B", "G2=NAND A G1", "G3=NAND B G1", "G4=NAND G2 G3", "S=G4"]),
    (6, "Somador completo", "ABC", ALL, {"S": "A XOR B XOR C", "V": "(A AND B) OR (C AND (A XOR B))"},
     ["G1=XOR A B", "G2=XOR G1 C", "G3=AND A B", "G4=AND C G1", "G5=OR G3 G4", "S=G2", "V=G5"]),
]  # fmt: skip


def simulate(lines: list[str], inputs: str, outputs: list[str], gates: list[str]) -> list[list[int]]:
    """Linhas da tabela-verdade. Cada porta só usa entradas e portas anteriores."""
    table = []
    for bits in product((0, 1), repeat=len(inputs)):
        wires = dict(zip(inputs, bits, strict=True))
        results = {}
        for line in lines:
            name, _, text = line.partition("=")
            gate, *feeds = text.split() or [""]
            if name in outputs and gate in wires and not feeds:
                results[name] = wires[gate]
            elif (
                name not in outputs
                and name not in wires
                and gate in gates
                and len(feeds) == (1 if gate == "NOT" else 2)
                and all(feed in wires for feed in feeds)
            ):
                wires[name] = GATES[gate](wires[feeds[0]], wires[feeds[-1]])
            else:
                raise InvalidAnswer("O circuito está incompleto.")
        if results.keys() != set(outputs):
            raise InvalidAnswer("Ligue todas as saídas.")
        table.append([*bits, *(results[name] for name in outputs)])
    return table


def grade_circuit(answer: dict, given: str | list[str]) -> float:
    """1 com a tabela toda certa. Parcial fica abaixo do acerto: saída fixa já acerta metade."""
    if not isinstance(given, list):
        raise InvalidAnswer
    table = simulate(given, answer["inputs"], answer["outputs"], answer["gates"])
    right = sum(a == b for a, b in zip(table, answer["table"], strict=True)) / len(table)
    return 1.0 if right == 1 else round(0.45 * right, 2)


def _circuits() -> list[Item]:
    items = []
    for level, name, inputs, gates, outputs, solution in CIRCUITS:
        table = simulate(solution, inputs, list(outputs), gates)
        rules = {"outputs": list(outputs), "gates": gates, "table": table}
        circuit = {"inputs": list(inputs), "max": MAX_ANSWER - len(outputs), **rules}
        expression = "; ".join(f"{out} = {text}" for out, text in outputs.items())
        items.append(
            build(
                "porta_logica", "computacao", f"circuit:{name}", level_rating(level),
                "Monte um circuito com esta tabela-verdade.", expression,
                f"{name}. Uma solução: {', '.join(solution)}.",
                payload={"circuit": circuit}, source="gerador", inputs=inputs, **rules,
            )
        )  # fmt: skip
    return items


# --- Qual é o resultado? ----------------------------------------------------

# Só estes modelos são executados: o app nunca roda código escrito pelo jogador.
SNIPPETS = {
    1: [
        "a = {a}\nb = {b}\na = a + b\nb = a - b\nprint(a, b)",
        "x = {a}\ny = x * {s}\nx = y - {b}\nprint(x)",
        "n = {m}\nprint(n // {s}, n % {s})",
    ],
    2: [
        "nums = {list}\nprint(nums[1] + nums[-1])",
        "x = {a}\nif x % 2 == 0:\n    x = x // 2\nelse:\n    x = 3 * x + 1\nprint(x)",
        "nome = '{word}'\nprint(nome[1:4])",
    ],
    3: [
        "total = 0\nfor i in range({s}, {e}):\n    total += i\nprint(total)",
        "n = {a}\npassos = 0\nwhile n > 0:\n    n -= {s}\n    passos += 1\nprint(passos, n)",
        "nums = {list}\nprint(nums[::-1][0], len(nums[1:]))",
    ],
    4: [
        "nums = {list}\nmaior = nums[0]\nfor n in nums:\n    if n > maior:\n        maior = n\nprint(maior)",
        "total = 0\nfor i in range({e}):\n    if i % {s} == 0:\n        total += i\nprint(total)",
        "saida = ''\nfor letra in '{word}':\n    saida = letra + saida\nprint(saida)",
    ],
    5: [
        "conta = 0\nfor i in range({s}):\n    for j in range(i, {s} + 1):\n        conta += 1\nprint(conta)",
        "nums = {list}\nfor i in range(len(nums) - 1):\n    if nums[i] > nums[i + 1]:\n"
        "        nums[i], nums[i + 1] = nums[i + 1], nums[i]\nprint(nums)",
        "a = {list}\nb = a\nb.append({b})\nprint(len(a), a[-1])",
    ],
    6: [
        "def f(n):\n    if n <= 1:\n        return 1\n    return n * f(n - 1)\n\nprint(f({s}))",
        "def f(n):\n    if n < 2:\n        return n\n    return f(n - 1) + f(n - 2)\n\nprint(f({e}))",
        "def f(n):\n    if n == 0:\n        return ''\n    return f(n // 2) + str(n % 2)\n\nprint(f({m}))",
    ],
}
WORDS = ["python", "sinapse", "codigo", "memoria", "circuito", "janela", "teclado"]
TRACE_LINES = 14


def run(code: str) -> tuple[str, list[str]]:
    """Saída do trecho e o valor das variáveis a cada mudança."""
    trace: list[str] = []

    def watch(frame, event, _arg):
        if frame.f_code.co_filename != "<trecho>":
            return None
        if frame.f_code.co_name == "f":
            if event == "call":
                trace.append(f"chama f({frame.f_locals['n']})")
        elif event in ("line", "return"):
            state = ", ".join(
                f"{name} = {value!r}"
                for name, value in frame.f_locals.items()
                if name[0] != "_" and not callable(value)
            )
            if state and state != (trace[-1] if trace else None):
                trace.append(state)
        return watch

    output = io.StringIO()
    compiled = compile(code, "<trecho>", "exec")
    previous = sys.gettrace()
    with contextlib.redirect_stdout(output):
        sys.settrace(watch)
        try:
            exec(compiled, {"__name__": "trecho"})
        finally:
            sys.settrace(previous)
    return output.getvalue().strip(), trace


def generate_snippet(rating: float) -> Item:
    level = _level(rating, len(SNIPPETS))
    code = random.choice(SNIPPETS[level]).format(
        a=random.randint(5, 20), b=random.randint(2, 9), s=random.randint(2, 5),
        e=random.randint(6, 9), m=random.randint(11, 60), word=random.choice(WORDS),
        list=random.sample(range(1, 30), random.randint(4, 5)),
    )  # fmt: skip
    output, trace = run(code)
    if len(trace) > TRACE_LINES:
        trace = [*trace[: TRACE_LINES - 2], "…", trace[-1]]
    return Item(
        game_type="resultado",
        subject="computacao",
        # O trecho vai no prompt: é por ele que o motor reconhece uma pergunta repetida.
        payload={"prompt": f"O que este código imprime?\n\n{code}", "format": "Digite a saída."},
        answer={"values": [output], "display": output, "exact": True},
        explanation="Passo a passo:\n" + "\n".join(trace) if trace else None,
        rating=level_rating(level),
        source="gerador",
        lang="pt-BR",
    )


# --- Quiz de arquitetura e backend ------------------------------------------

quiz = partial(build, "quiz_computacao", "computacao", source="gerador")
COMPLEXITY = {
    "O(1)": ["return nums[0]", "return nums[n - 1] + nums[0]"],
    "O(log n)": [
        "while n > 1:\n    n = n // 2",
        "inicio, fim = 0, n\nwhile inicio < fim:\n    meio = (inicio + fim) // 2\n"
        "    if nums[meio] < alvo:\n        inicio = meio + 1\n    else:\n        fim = meio",
    ],
    "O(n)": ["for x in nums:\n    total += x", "return alvo in nums"],
    "O(n log n)": [
        "return sorted(nums)",
        "for x in nums:\n    k = n\n    while k > 1:\n        k = k // 2",
    ],
    "O(n²)": [
        "for x in nums:\n    for y in nums:\n        total += x * y",
        "for i in range(n):\n    for j in range(i, n):\n        conta += 1",
    ],
    "O(2ⁿ)": ["def f(n):\n    if n < 1:\n        return 1\n    return f(n - 1) + f(n - 1)"],
}
STATUS = {
    200: "a requisição deu certo", 201: "um recurso foi criado",
    204: "deu certo e não há conteúdo na resposta", 301: "o endereço mudou de vez",
    304: "a cópia em cache ainda vale", 400: "a requisição está malformada",
    401: "falta se autenticar", 403: "o servidor entendeu o pedido, mas nega o acesso",
    404: "o recurso não foi encontrado", 405: "o método não é permitido nesse recurso",
    409: "há conflito com o estado atual do recurso", 429: "foram feitas requisições demais",
    500: "houve um erro interno inesperado no servidor",
    502: "um intermediário recebeu uma resposta inválida", 503: "o serviço está indisponível no momento",
    504: "um intermediário esperou demais pela resposta",
}  # fmt: skip
HTTP_FAMILIES = {2: "sucesso", 3: "redirecionamento", 4: "erro de quem pediu", 5: "erro do servidor"}
PEOPLE = ["Ana", "Bia", "Caio", "Davi", "Eva", "Fábio"]
CITIES = ["Recife", "Belém", "Natal"]
QUERIES = [
    (2, "SELECT count(*) FROM pessoa\nWHERE idade > {n}", "conta as linhas em que a condição vale"),
    (2, "SELECT max(idade) FROM pessoa\nWHERE cidade = '{c}'", "filtra pela cidade e pega o maior valor"),
    (3, "SELECT count(DISTINCT cidade) FROM pessoa\nWHERE idade < {n}", "conta cada cidade uma só vez"),
    (3, "SELECT sum(idade) FROM pessoa\nWHERE cidade <> '{c}'", "soma as idades das outras cidades"),
    (4, "SELECT count(*) FROM (\n  SELECT cidade FROM pessoa\n  GROUP BY cidade HAVING count(*) > 1\n)",
     "agrupa por cidade e conta os grupos com mais de uma pessoa"),
    (4, "SELECT idade FROM pessoa\nORDER BY idade DESC LIMIT 1 OFFSET 1",
     "ordena do maior para o menor, pula um e pega o próximo"),
]  # fmt: skip


def _sql(rng: random.Random) -> list[Item]:
    items = []
    for n in range(4 * len(QUERIES)):
        level, template, why = QUERIES[n % len(QUERIES)]
        ages = rng.sample(range(18, 60), len(PEOPLE))
        # Toda cidade aparece, para o filtro nunca devolver vazio.
        cities = rng.sample([*CITIES, *rng.choices(CITIES, k=3)], len(PEOPLE))
        rows = list(zip(PEOPLE, ages, cities, strict=True))
        query = template.format(n=sorted(ages)[rng.randint(1, 4)], c=rng.choice(CITIES))
        with contextlib.closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE TABLE pessoa (nome, idade, cidade)")
            db.executemany("INSERT INTO pessoa VALUES (?, ?, ?)", rows)
            value = str(db.execute(query).fetchone()[0])
        table = "\n".join(f"{name:<6} {age:<6} {city}" for name, age, city in rows)
        items.append(
            quiz(f"sql:{n}", level_rating(level), "O que a consulta devolve?", value,
                 f"A consulta {why}: {value}.", exact=True,
                 payload={"code": f"nome   idade  cidade\n{table}\n\n{query}"})
        )  # fmt: skip
    return items


def _quiz() -> list[Item]:
    items = []
    rng = random.Random("computacao")
    for n, (big, snippets) in enumerate(COMPLEXITY.items()):
        for k, code in enumerate(snippets):
            items.append(
                quiz(f"big_o:{big}:{k}", 1050 + 60 * n, "Qual é a complexidade deste trecho?", big,
                     f"{big}: o número de passos cresce nessa proporção com n, o tamanho da entrada.",
                     options=rng.sample([c for c in COMPLEXITY if c != big], 3), payload={"code": code})
            )  # fmt: skip
    for n, (code, meaning) in enumerate(STATUS.items()):
        near = sorted((c for c in STATUS if c != code), key=lambda c: abs(c - code))[:5]
        family = HTTP_FAMILIES[code // 100]
        items.append(
            quiz(f"http:{code}", 950 + 30 * n, f"Que código HTTP diz que {meaning}?", str(code),
                 f"{code} {HTTPStatus(code).phrase}: {meaning}. Os códigos {code // 100}xx indicam {family}.",
                 options=[str(c) for c in rng.sample(near, 3)])
        )  # fmt: skip

    def number(kind, n, level, prompt, value, unit, why):
        items.append(
            quiz(f"{kind}:{n}", level_rating(level), prompt, f"{decimal(value, 4)} {unit}", why,
                 values=[str(value)], tolerance=0.01, form=f"Digite o número de {unit}.")
        )  # fmt: skip

    for n in range(VARIANTS):
        hit, miss, penalty = rng.randint(1, 4), rng.choice([2, 4, 5, 10, 20]), 10 * rng.randint(5, 20)
        amat = hit + miss * penalty / 100
        number("amat", n, 4, f"O cache responde em {hit} ns, falha em {miss}% dos acessos, e cada falha "
               f"custa mais {penalty} ns. Qual é o tempo médio de acesso?", amat, "ns",
               f"AMAT = acerto + falha × penalidade: {hit} + {decimal(miss / 100)} × {penalty} = "
               f"{decimal(amat)} ns.")  # fmt: skip
        stages, count = rng.randint(4, 8), 10 * rng.randint(1, 12)
        number("pipeline", n, 4, f"Um pipeline ideal de {stages} estágios executa {count} instruções. "
               "Quantos ciclos leva?", stages + count - 1, "ciclos",
               f"A primeira leva {stages} ciclos, e depois sai uma por ciclo: {stages} + {count - 1} = "
               f"{stages + count - 1}.")  # fmt: skip
        if n < 8:
            power = 5 + 2 * n
            number("search", n, 3, f"Quantas vezes a busca binária divide {decimal(2**power, 9)} itens "
                   "ordenados ao meio até sobrar 1?", power, "vezes",
                   f"2^{power} = {decimal(2**power, 9)}, então são {power} divisões: o log na base 2.")  # fmt: skip
        line, lines = 2 ** rng.randint(4, 7), 2 ** rng.randint(6, 10)
        offset, index = int(math.log2(line)), int(math.log2(lines))
        number("tag", n, 6, f"Um cache de mapeamento direto tem {lines} linhas de {line} bytes. Com "
               "endereços de 32 bits, qual é o tamanho da etiqueta (tag)?", 32 - offset - index, "bits",
               f"Deslocamento: {offset} bits (2^{offset} = {line}). Índice: {index} bits (2^{index} = "
               f"{lines}). Sobram 32 − {offset} − {index} = {32 - offset - index}.")  # fmt: skip
        part, gain = 10 * rng.randint(3, 9), rng.choice([2, 4, 5, 10])
        speedup = 1 / (1 - part / 100 + part / 100 / gain)
        number("amdahl", n, 5, f"Uma melhoria deixa {part}% do programa {gain} vezes mais rápido. "
               "Quantas vezes mais rápido fica o programa todo?", speedup, "vezes",
               f"Lei de Amdahl: 1 ÷ ({decimal(1 - part / 100)} + {decimal(part / 100)} ÷ {gain}) = "
               f"{decimal(speedup, 4)}.")  # fmt: skip
    return items + _sql(rng)


def build_items() -> list[Item]:
    return _circuits() + _quiz()
