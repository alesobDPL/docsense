from backend.core.marcadores import process_markers, sentence_with_marker


def test_marcador_inexistente_se_elimina_y_renumera():
    assert process_markers("Cifran [3] y revisan [7] cada trimestre [1].", 3) == (
        "Cifran [1] y revisan cada trimestre [2].",
        [3, 1],
    )


def test_marcador_repetido_conserva_numero():
    assert process_markers("A [2]. B [2]. C [1].", 2) == (
        "A [1]. B [1]. C [2].",
        [2, 1],
    )


def test_marcadores_agrupados():
    assert process_markers("A [1][3].", 3) == ("A [1][2].", [1, 3])


def test_sin_marcadores():
    assert process_markers("Sin citas.\n\nOtra línea.", 3) == (
        "Sin citas.\n\nOtra línea.",
        [],
    )


def test_sin_evidencia_se_eliminan_todos_los_marcadores():
    assert process_markers("Uno [1][0].", 0) == ("Uno.", [])


def test_sentence_with_marker():
    assert sentence_with_marker("Uno [12]. Dos [1][2]. Tres [2].", 2) == "Dos [1][2]."


def test_sentence_with_marker_ausente():
    assert sentence_with_marker("Uno [12].", 1) == ""
