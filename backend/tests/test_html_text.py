import pytest

from scripts.build_learn import clean_extract, clean_gloss


@pytest.mark.parametrize(
    ("html", "text"),
    [
        ("<p>6,022 × 10<sup>23</sup> mol<sup>−1</sup></p>", "6,022 × 10²³ mol⁻¹"),
        ("<p>O mol <sup>(português brasileiro)</sup> é</p>", "O mol é"),
        ('<math><mfrac linethickness="0"><mi>a</mi><mfrac><mi>b</mi><mi>c</mi></mfrac></mfrac></math>',
         "a b/c"),
        ("<math><msup><mi>f</mi><mo>′</mo></msup><mi>x</mi></math>", "f′x"),
        ("H<sub>2</sub>O", "H₂O"),
        ("<math><mfrac><mn>1</mn><mn>2</mn></mfrac></math>", "1/2"),
        ("<math><mroot><mn>9</mn><mrow><mn>2</mn></mrow></mroot><mo>=</mo><mn>3</mn></math>", "√9=3"),
        ("<math><msqrt><mi>a</mi><mo>+</mo><mi>b</mi></msqrt></math>", "√(a+b)"),
        ("França (<i>AFI</i>: [fʁ(ɑ̃)s]) é um país (na Europa).", "França é um país (na Europa)."),
        ("um<br>a <style>x{}</style>b &amp; c", "uma b & c"),
    ],
)  # fmt: skip
def test_clean_extract(html, text):
    assert clean_extract(html) == text


def test_clean_gloss():
    line = "{{escopo|pt|Zoologia}} [[ave]] do gênero ''[[Anser|Ansér]]''{{x}}<ref>a</ref>;"
    assert clean_gloss(line) == "(Zoologia) ave do gênero Ansér"
