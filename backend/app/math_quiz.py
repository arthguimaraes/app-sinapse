"""Quiz de matemática: gera perguntas por nível e corrige respostas digitadas."""

import ast
import math
import operator
import random
import re
from fractions import Fraction

from app.answers import InvalidAnswer
from app.models import Item

GAME_TYPE = "quiz_matematica"
SUBJECT = "matematica"

SUPERSCRIPT = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")
FROM_SUPERSCRIPT = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")
SUBSCRIPT = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")


def level_rating(level: int) -> int:
    return 800 + 150 * level


def level_for(rating: float) -> int:
    return min(max(round((rating - 800) / 150), 1), len(LEVELS))


def generate(rating: float, topic: str | None = None) -> Item:
    """Com `topic`, o nome de um gerador, a pergunta sai no nível dele."""
    if topic:
        level, make = next(
            (i, f) for i, level in enumerate(LEVELS, 1) for f in level if f.__name__ == topic
        )
    else:
        level = level_for(rating)
        make = random.choice(LEVELS[level - 1])
    prompt, form, kind, values, display, explanation = make()
    return Item(
        game_type=GAME_TYPE,
        subject=SUBJECT,
        payload={"prompt": prompt, "format": form},
        answer={"kind": kind, "values": values, "display": display, "topic": make.__name__},
        explanation=explanation,
        rating=level_rating(level),
        source="gerador",
        lang="pt-BR",
    )


# --- Correção ---------------------------------------------------------------

FUNCTIONS = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "ln": math.log,
    "sqrt": math.sqrt,
}
CONSTANTS = {"e": math.e, "pi": math.pi}
OPERATORS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
}
TOKEN = re.compile(r"\d+(?:\.\d+)?|sin|cos|tan|ln|sqrt|pi|x|e|\*\*|[-+*/()]")
REPLACEMENTS = {
    ",": ".", "^": "**", "×": "*", "·": "*", "÷": "/", "−": "-",
    "sen": "sin", "tg": "tan", "√": "sqrt", "π": "pi", "ˣ": "**x",
}  # fmt: skip
PLAIN_NUMBER = re.compile(r"[-−+]?\s*\d+(?:[.,]\d+)?")
FINAL_VALUE = re.compile(r"[-−+]?[^-−+*×·^]*")
SAMPLES = (0.7, 1.3, 2.1, 2.9)


def _to_python(text: str) -> str:
    """Notação do jogador (3x, x², sen x, 2,5) para uma expressão Python."""
    text = text.lower()
    for old, new in REPLACEMENTS.items():
        text = text.replace(old, new)
    text = re.sub(
        "[⁰¹²³⁴⁵⁶⁷⁸⁹]+", lambda m: "**" + m.group().translate(FROM_SUPERSCRIPT), text
    )
    tokens = TOKEN.findall(text)
    if "".join(tokens) != re.sub(r"\s", "", text):
        raise InvalidAnswer
    out = []
    previous = ""
    for token in tokens:
        code = str(float(token)) if token[0].isdigit() else token
        starts_value = token[0].isalnum() or token == "("
        if previous in FUNCTIONS and token != "(":
            out += ["(", code, ")"]  # sen x
            previous = ")"
            continue
        if starts_value and previous and (previous[-1].isalnum() or previous == ")"):
            if previous not in FUNCTIONS:
                if token[0].isdigit() and previous[0].isdigit():
                    raise InvalidAnswer  # "1 000" não é 1 × 0
                out.append("*")  # 3x, 2(x+1)
        out.append(code)
        previous = token
    return "".join(out)


def _eval(node: ast.AST, x: float | None) -> float:
    """Só aritmética: o texto do jogador nunca é executado como código."""
    match node:
        case ast.Constant(value=float(value)):
            return value
        case ast.Name(id="x") if x is not None:
            return x
        case ast.Name(id=name) if name in CONSTANTS:
            return CONSTANTS[name]
        case ast.UnaryOp(op=ast.USub(), operand=operand):
            return -_eval(operand, x)
        case ast.UnaryOp(op=ast.UAdd(), operand=operand):
            return _eval(operand, x)
        case ast.BinOp(left=left, op=op, right=right) if type(op) in OPERATORS:
            return OPERATORS[type(op)](_eval(left, x), _eval(right, x))
        case ast.Call(func=ast.Name(id=name), args=[arg], keywords=[]) if name in FUNCTIONS:
            return FUNCTIONS[name](_eval(arg, x))
    raise InvalidAnswer


def evaluate(text: str, x: float | None = None) -> float:
    try:
        value = _eval(ast.parse(_to_python(text), mode="eval").body, x)
        if not math.isfinite(value):
            raise InvalidAnswer
        return value
    except (SyntaxError, ArithmeticError, ValueError, TypeError) as error:
        raise InvalidAnswer from error


def _close(a: float, b: float) -> bool:
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)


def grade(answer: dict, given: str) -> bool:
    """Levanta InvalidAnswer se a resposta não puder ser lida."""
    kind, values = answer["kind"], answer["values"]
    if kind in ("expr", "integral"):
        if kind == "integral":
            given = re.sub(r"\+\s*c\s*$", "", given, flags=re.IGNORECASE)
        # Compara em vários pontos: aceita qualquer forma equivalente.
        gaps = [evaluate(given, x) - evaluate(values[0], x) for x in SAMPLES]
        reference = gaps[0] if kind == "integral" else 0
        return all(_close(gap, reference) for gap in gaps)
    parts = re.split(r";|,\s+|\s+e\s+", given.strip())
    parts = [re.sub(r"^\s*[xy]\s*=", "", part.lower()).strip() for part in parts]
    wanted = [evaluate(value) for value in values]
    numbers = [evaluate(part) for part in parts]
    # Só valor final: senão repetir a conta da pergunta valeria como acerto.
    final = PLAIN_NUMBER if all(value.is_integer() for value in wanted) else FINAL_VALUE
    if len(parts) != len(wanted) or not all(final.fullmatch(part) for part in parts):
        raise InvalidAnswer
    if kind == "set":
        numbers.sort()
        wanted.sort()
    return all(map(_close, numbers, wanted))


# --- Geração ----------------------------------------------------------------
# Cada função devolve: pergunta, formato esperado, tipo, valores, resposta exibida, explicação.

NUMBER = "Digite um número."
FRACTION = "Digite uma fração, como 3/4, ou um número."


def _show(value) -> str:
    return str(value).replace("-", "−")


def _paren(value: int) -> str:
    return f"({_show(value)})" if value < 0 else str(value)


def _nonzero(limit: int) -> int:
    return random.choice([n for n in range(-limit, limit + 1) if n])


def _sum(*terms: tuple[int, str]) -> str:
    """Soma de termos (coeficiente, parte literal), omitindo zeros e o 1 implícito."""
    text = ""
    for coefficient, literal in terms:
        if coefficient == 0:
            continue
        sign = "−" if coefficient < 0 else "+"
        size = abs(coefficient)
        body = literal if size == 1 and literal else f"{size}{literal}"
        text += f" {sign} {body}" if text else (f"−{body}" if sign == "−" else body)
    return text or "0"


def _number(prompt: str, value, explanation: str, form: str = NUMBER):
    return prompt, form, "ordered", [str(value)], _show(value), explanation


def addition():
    a, b = random.randint(10, 99), random.randint(10, 99)
    tens, units = a // 10 * 10 + b // 10 * 10, a % 10 + b % 10
    return _number(
        f"{a} + {b}",
        a + b,
        f"Some as dezenas e depois as unidades: {a // 10 * 10} + {b // 10 * 10} = {tens} e "
        f"{a % 10} + {b % 10} = {units}. Total: {tens} + {units} = {a + b}.",
    )


def subtraction():
    b, a = sorted(random.sample(range(10, 100), 2))
    middle = a - b // 10 * 10
    return _number(
        f"{a} − {b}",
        a - b,
        f"Tire primeiro as dezenas e depois as unidades: {a} − {b // 10 * 10} = {_show(middle)} e "
        f"{_show(middle)} − {b % 10} = {a - b}.",
    )


def multiplication():
    a, b = random.randint(11, 19), random.randint(3, 9)
    return _number(
        f"{a} × {b}",
        a * b,
        f"Separe {a} em 10 + {a - 10}: 10 × {b} = {10 * b} e {a - 10} × {b} = {(a - 10) * b}. "
        f"Total: {a * b}.",
    )


def times_table():
    a, b = random.randint(3, 9), random.randint(3, 9)
    return _number(
        f"{a} × {b}", a * b, f"{a} × {b - 1} = {a * (b - 1)}. Some mais {a}: {a * b}."
    )


def division():
    b, q = random.randint(3, 12), random.randint(11, 40)
    return _number(
        f"{b * q} ÷ {b}",
        q,
        f"Procure o número que, vezes {b}, dá {b * q}: {q} × {b} = {b * q}.",
    )


def fraction_sum():
    q, s = random.sample(range(2, 10), 2)
    first = Fraction(random.randint(1, q - 1), q)
    second = Fraction(random.randint(1, s - 1), s)
    common = math.lcm(first.denominator, second.denominator)
    a, b = int(first * common), int(second * common)
    return _number(
        f"{first} + {second}",
        first + second,
        f"Com o denominador comum {common}: {a}/{common} + {b}/{common} = {a + b}/{common}"
        + (f" = {first + second}." if str(first + second) != f"{a + b}/{common}" else "."),
        FRACTION,
    )


def percentage():
    p, n = random.randrange(5, 100, 5), random.randrange(40, 600, 20)
    return _number(
        f"{p}% de {n}",
        p * n // 100,
        f"{p}% é {p} em cada 100: {n} × {p} ÷ 100 = {p * n} ÷ 100 = {p * n // 100}.",
    )


def proportion():
    a, b = random.sample(range(2, 13), 2)
    k = random.randint(2, 9)
    return _number(
        f"{a}/{b} = x/{b * k}. Quanto vale x?",
        a * k,
        f"O denominador foi multiplicado por {k} ({b} × {k} = {b * k}). "
        f"O numerador também: {a} × {k} = {a * k}.",
    )


def linear_equation():
    a, b, x = random.randint(2, 9), _nonzero(15), _nonzero(10)
    c = a * x + b
    move = f"Some {-b}" if b < 0 else f"Subtraia {b}"
    return _number(
        f"{_sum((a, 'x'), (b, ''))} = {_show(c)}",
        x,
        f"{move} dos dois lados: {a}x = {_show(c - b)}. Divida por {a}: x = {_show(x)}.",
        "Digite o valor de x.",
    )


def power():
    base, exponent = random.choice(
        [(b, e) for b in range(2, 13) for e in range(2, 10) if 30 < b**e < 1000]
    )
    factors = " × ".join([str(base)] * exponent)
    return _number(
        f"{base}{str(exponent).translate(SUPERSCRIPT)}",
        base**exponent,
        f"O expoente diz quantas vezes a base se multiplica: {factors} = {base**exponent}.",
    )


def square_root():
    n = random.randint(11, 30)
    return _number(
        f"√{n * n}", n, f"Procure o número positivo que, ao quadrado, dá {n * n}: {n} × {n}."
    )


def quadratic():
    p, q = sorted(random.sample([n for n in range(-9, 10) if n], 2))
    total, product = p + q, p * q
    return (
        f"{_sum((1, 'x²'), (-total, 'x'), (product, ''))} = 0",
        "Digite as duas raízes, como 2; 5.",
        "set",
        [str(p), str(q)],
        f"{_show(p)} e {_show(q)}",
        f"Procure dois números com soma {_show(total)} e produto {_show(product)}: "
        f"{_show(p)} e {_show(q)}. São as raízes.",
    )


def logarithm():
    base, n = random.choice([(b, n) for b in (2, 3, 4, 5, 10) for n in range(2, 9) if b**n < 2000])
    return _number(
        f"log{str(base).translate(SUBSCRIPT)} {base**n}",
        n,
        f"O logaritmo é o expoente: {base}{str(n).translate(SUPERSCRIPT)} = {base**n}, "
        f"logo o resultado é {n}.",
    )


def trigonometry():
    name, angle, value, shown = random.choice([
        ("sen", 30, "1/2", "1/2"), ("sen", 45, "sqrt(2)/2", "√2/2"),
        ("sen", 60, "sqrt(3)/2", "√3/2"), ("cos", 30, "sqrt(3)/2", "√3/2"),
        ("cos", 45, "sqrt(2)/2", "√2/2"), ("cos", 60, "1/2", "1/2"),
        ("tg", 30, "sqrt(3)/3", "√3/3"), ("tg", 45, "1", "1"), ("tg", 60, "sqrt(3)", "√3"),
    ])  # fmt: skip
    triangle = (
        "No triângulo retângulo de catetos 1 e 1, a hipotenusa é √2"
        if angle == 45
        else "No triângulo de ângulos 30° e 60°, os lados são 1, √3 e a hipotenusa 2"
    )
    ratio = {
        "sen": "cateto oposto sobre hipotenusa",
        "cos": "cateto adjacente sobre hipotenusa",
        "tg": "cateto oposto sobre adjacente",
    }[name]
    return (
        f"{name} {angle}°",
        "Digite o valor exato. Para raiz, use √2 ou sqrt(2).",
        "ordered",
        [value],
        shown,
        f"{triangle}. {name} é {ratio}: {shown}.",
    )


def function_value():
    a, b, c, x = random.randint(1, 5), _nonzero(9), _nonzero(9), _nonzero(6)
    value = a * x * x + b * x + c
    parts = _sum((a * x * x, ""), (b * x, ""), (c, ""))
    return _number(
        f"f(x) = {_sum((a, 'x²'), (b, 'x'), (c, ''))}. Quanto vale f({_show(x)})?",
        value,
        f"Troque x por {_show(x)}, com {_paren(x)}² = {x * x}: {parts} = {_show(value)}.",
    )


def linear_system():
    x, y = _nonzero(8), _nonzero(8)
    while True:
        a, b, c, d = (_nonzero(5) for _ in range(4))
        det = a * d - b * c
        if det:
            break
    p, q = a * x + b * y, c * x + d * y
    return (
        f"{_sum((a, 'x'), (b, 'y'))} = {_show(p)} e {_sum((c, 'x'), (d, 'y'))} = {_show(q)}",
        "Digite x e depois y, como 3; 1.",
        "ordered",
        [str(x), str(y)],
        f"x = {_show(x)} e y = {_show(y)}",
        f"Pela regra de Cramer, o determinante é {_show(det)}. "
        f"x = {_show(p * d - b * q)} ÷ {_paren(det)} = {_show(x)} e "
        f"y = {_show(a * q - p * c)} ÷ {_paren(det)} = {_show(y)}.",
    )


def determinant():
    a, b, c, d = (_nonzero(9) for _ in range(4))
    value = a * d - b * c
    return _number(
        f"Determinante da matriz com linhas ({_show(a)}, {_show(b)}) e ({_show(c)}, {_show(d)})",
        value,
        f"Diagonal principal menos a secundária: {_paren(a)} × {_paren(d)} − "
        f"{_paren(b)} × {_paren(c)} = {_show(a * d)} − {_paren(b * c)} = {_show(value)}.",
    )


EXPRESSION = "Digite a expressão em x. Use ^ para potência, como 3x^2."


def _x(n: int) -> str:
    return "x" if n == 1 else f"x{str(n).translate(SUPERSCRIPT)}"


def derivative_polynomial():
    n, a, b = random.randint(3, 6), random.randint(2, 9), _nonzero(9)
    shown = _sum((a * n, _x(n - 1)), (b, ""))
    return (
        f"d/dx ({_sum((a, _x(n)), (b, 'x'))})",
        EXPRESSION,
        "expr",
        [f"{a * n}*x**{n - 1}+({b})"],
        shown,
        f"Regra da potência: o expoente desce multiplicando e diminui 1. "
        f"{a}{_x(n)} vira {a * n}{_x(n - 1)} e {_sum((b, 'x'))} vira {_show(b)}.",
    )


def derivative_product():
    n = random.randint(2, 6)
    name, code, d_name, d_code = random.choice(
        [("sen x", "sin(x)", "cos x", "cos(x)"), ("eˣ", "e**x", "eˣ", "e**x"),
         ("ln x", "ln(x)", "1/x", "1/x")]
    )  # fmt: skip
    second = _x(n - 1) if name == "ln x" else f"{_x(n)} {d_name}"
    return (
        f"d/dx ({_x(n)} {name})",
        EXPRESSION,
        "expr",
        [f"{n}*x**{n - 1}*{code}+x**{n}*{d_code}"],
        f"{n}{_x(n - 1)} {name} + {second}",
        f"Regra do produto: derive um fator de cada vez e some. A derivada de {_x(n)} é "
        f"{n}{_x(n - 1)} e a de {name} é {d_name}.",
    )


def integral_polynomial():
    n, a, b = random.randint(2, 5), random.randint(1, 6), _nonzero(9)
    shown = _sum((a, _x(n + 1)), (b, "x")) + " + C"
    return (
        f"∫ ({_sum((a * (n + 1), _x(n)), (b, ''))}) dx",
        EXPRESSION,
        "integral",
        [f"{a}*x**{n + 1}+({b})*x"],
        shown,
        f"O expoente sobe 1 e o termo é dividido pelo novo expoente: {a * (n + 1)}{_x(n)} vira "
        f"{_sum((a, _x(n + 1)))}, e {_show(b)} vira {_sum((b, 'x'))}. "
        "A constante C lembra que há infinitas primitivas.",
    )


def integral_by_parts():
    a = random.randint(1, 9)
    name, code, shown, v = random.choice(
        [("eˣ", "x*e**x-e**x", "x eˣ − eˣ", "eˣ"),
         ("cos x", "x*sin(x)+cos(x)", "x sen x + cos x", "sen x"),
         ("sen x", "sin(x)-x*cos(x)", "−x cos x + sen x", "−cos x")]
    )  # fmt: skip
    factor = "" if a == 1 else str(a)
    return (
        f"∫ {factor}x {name} dx",
        EXPRESSION,
        "integral",
        [f"{a}*({code})"],
        (f"{a}({shown})" if a > 1 else shown) + " + C",
        f"Integração por partes, ∫ u dv = uv − ∫ v du, com u = {factor}x e dv = {name} dx. "
        f"Então v = {v}, e sobra só a integral de v para resolver.",
    )


def geometric_series():
    first, r = random.randint(1, 9), random.randint(2, 6)
    total = Fraction(first * r, r - 1)
    return _number(
        f"{first} + {Fraction(first, r)} + {Fraction(first, r * r)} + … (soma infinita)",
        total,
        f"Série geométrica de razão 1/{r}. A soma é o primeiro termo dividido por 1 − razão: "
        f"{first} ÷ {Fraction(r - 1, r)} = {total}.",
        FRACTION,
    )


LEVELS = [
    [addition, subtraction],
    [multiplication, times_table],
    [division, fraction_sum],
    [percentage, proportion],
    [linear_equation],
    [power, square_root, quadratic],
    [logarithm, trigonometry, function_value],
    [linear_system, determinant],
    [derivative_polynomial, derivative_product],
    [integral_polynomial, integral_by_parts, geometric_series],
]
