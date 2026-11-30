from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

PALABRAS_VACIAS: frozenset[str] = ENGLISH_STOP_WORDS.union("""
    a al algo algunas algunos ante antes aquel aquella aquellas aquellos aquí
    así aunque bajo bien cada casi como con contra cual cuales cuando cuanto
    cuyo de del desde donde dos durante e el ella ellas ello ellos en entre
    era erais eran eras eres es esa esas ese eso esos esta estaba estaban
    estado estamos están estar estas este esto estos estoy fue fuera fueron
    ha haber había habían han hasta hay la las le les lo los más me mi mis
    mismo muy nada ni no nos nosotras nosotros nuestra nuestras nuestro nuestros
    o os otra otras otro otros para pero poco por porque pues que qué quien
    quienes se según ser si sí sido siendo sin sobre sois solo son soy su
    sus también tanto te tener tenía ti tiene tienen toda todas todo todos
    tras tu tus tú u un una unas uno unos usted ustedes vos vosotras vosotros
    vuestra vuestro y ya yo él
""".split())
