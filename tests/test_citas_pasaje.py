from backend.core import citas


def test_split_sentences():
    assert citas.split_sentences("Uno. ¿Dos? ¡Tres! Cuatro.\nCinco") == [
        "Uno.", "¿Dos?", "¡Tres!", "Cuatro.", "Cinco"
    ]


def test_normalize():
    text = "ÁREA de oﬃce, in a 24!\nRegis-\ntros."
    assert citas.normalize(text, drop_stopwords=False) == [
        "area", "de", "office", "in", "a", "24", "registros"
    ]
    assert citas.normalize(text, drop_stopwords=True) == ["area", "office", "registros"]


def test_select_quote_es():
    best = "Todos los respaldos se cifran antes de salir del servidor de origen."
    chunk = f"La empresa opera en tres regiones. {best} El comité se reúne cada mes."
    assert citas.select_quote(chunk, "La política exige cifrar los respaldos [1].") == best


def test_select_quote_en():
    best = "All backups are encrypted before they leave the original server every night."
    chunk = f"The company has three offices. {best} The committee meets monthly."
    assert citas.select_quote(chunk, "Backups are encrypted on the server [1].") == best


def test_select_quote_appends_the_next_sentence_when_short():
    expected = (
        "Respaldos cifrados. Esto aplica a todos los servidores de la red interna "
        "y externa de la compañía."
    )
    assert citas.select_quote(f"{expected} Fin.", "Los respaldos van cifrados [1].") == expected


def test_select_quote_truncates_on_a_word_boundary():
    chunk = "a " * 50 + ". " + "palabra " * 200 + "."
    assert citas.select_quote(chunk, "palabra [1]") == " ".join(["palabra"] * 50)


def test_select_quote_without_overlap_uses_first_sentence():
    chunk = "Primera oración. Segunda oración."
    assert citas.select_quote(chunk, "xyz [1]") == "Primera oración."
