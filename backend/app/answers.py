import unicodedata


class InvalidAnswer(ValueError):
    """Resposta ilegível: avisa o jogador e não conta como tentativa."""

    def __init__(self, message="Não entendi. Digite o resultado final no formato pedido."):
        super().__init__(message)


def normalize(text: str) -> str:
    """Ignora acento, caixa, pontuação e espaço: São Tomé = sao tome."""
    decomposed = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in decomposed if c.isalnum())


def grade_tries(results: list[bool], tries: int) -> float:
    """Nota de uma partida de palpites: de 1 na primeira tentativa a 0,5 na última; 0 se errar."""
    if len(results) > tries or any(results[:-1]) or not (results[-1] or len(results) == tries):
        raise InvalidAnswer("A partida ainda não terminou.")
    return 1 - 0.5 * (len(results) - 1) / (tries - 1) if results[-1] else 0.0
