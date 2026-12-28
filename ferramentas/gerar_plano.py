"""Gera conteudo/plano.json. Muda aqui o plano e corre: python3 ferramentas/gerar_plano.py"""
import json
from datetime import date, timedelta
from pathlib import Path

R = '6 retas de 20 s no fim'
FASES = [
    ('Regresso', 6, 'Voltar a correr quase todos os dias sem forçar. Só corrida fácil, retas e subidas curtas.'),
    ('Base', 8, 'Subir os quilómetros e reabrir os ritmos médios. Termina com um teste de 10 km.'),
    ('Limiar', 8, 'O motor da meia maratona: blocos longos a ritmo controlado. Termina com um 10 km.'),
    ('Velocidade', 6, 'Tornar 3:19 confortável, com séries mais rápidas do que a prova.'),
    ('Específico', 8, 'Treinar ao ritmo de 1h10, em blocos cada vez mais longos.'),
    ('Redução', 2, 'Menos quilómetros, mantendo um pouco de ritmo. Chegar fresco.'),
]
# total, (terça km, texto), (quinta km, texto), domingo km, texto do domingo. Texto None = corrida fácil.
S = [
    None,
    (38, (6, None), (7, 'Fácil, com ' + R), 11, None),
    (44, (7, None), (8, 'Fácil, com ' + R), 13, None),
    (36, (6, None), (7, 'Fácil, com ' + R), 11, None),
    (50, (8, None), (9, '8 × 30 s em subida, a descer a trote'), 14, None),
    (56, (9, 'Fácil, com ' + R), (9, '10 × 45 s em subida, a descer a trote'), 16, None),
    (60, (10, '10 × 1 min rápido, 1 min lento'), (10, 'Fácil, com ' + R), 17, None),
    (66, (11, '3 × 8 min a 3:45–3:40, 2 min a trote'), (10, '10 × 45 s em subida, a descer a trote'), 18, None),
    (72, (12, '5 × 5 min a 3:40, 90 s a trote'), (11, '12 × 1 min rápido, 1 min lento'), 20, None),
    (56, (8, 'Fácil, com ' + R), (9, '6 × 1 min rápido, 1 min lento'), 15, None),
    (76, (13, '4 × 8 min a 3:40–3:35, 2 min a trote'), (12, '12 × 45 s em subida, a descer a trote'), 21, None),
    (82, (13, '3 × 10 min a 3:38–3:33, 2 min a trote'), (12, '8 × 2 min a 3:25, 90 s a trote'), 22, None),
    (88, (14, '25 min seguidos a 3:38–3:33'), (13, '6 × 3 min a 3:22, 2 min a trote'), 23, None),
    (66, (9, '6 × 1 min rápido, 1 min lento'), (8, 'Fácil, com ' + R), 15, 'Teste de 10 km. Referência: 35:00'),
    (88, (14, '5 × 1600 m a 3:32, 90 s a trote'), (13, '12 × 400 m a 3:12, 60 s a trote'), 23, None),
    (92, (15, '4 × 2 km a 3:30, 90 s a trote'), (13, '8 × 600 m a 3:12, 90 s a trote'), 24, None),
    (96, (15, '3 × 3 km a 3:30, 2 min a trote'), (14, '6 × 800 m a 3:12, 2 min a trote'), 25, 'Longo, com os últimos 5 km a 3:50'),
    (72, (10, '4 × 1 km a 3:30, 90 s a trote'), (10, 'Fácil, com ' + R), 19, None),
    (98, (16, '2 × 5 km a 3:30, 3 min a trote'), (14, '10 × 400 m a 3:08, 60 s a trote'), 26, None),
    (102, (16, '5 × 2 km a 3:28, 90 s a trote'), (14, '6 × 1 km a 3:14, 2 min a trote'), 26, 'Longo, com 8 km a 3:45 no fim'),
    (106, (17, '3 × 4 km a 3:27, 2 min a trote'), (14, '5 × 1200 m a 3:14, 2 min a trote'), 27, None),
    (78, (10, '6 × 400 m a 3:12, 90 s a trote'), (9, 'Fácil, com ' + R), 15, 'Prova ou teste de 10 km. Referência: 33:50'),
    (100, (14, '6 × 1 km a 3:10, 2 min a trote'), (15, '6 km seguidos a 3:27'), 25, None),
    (106, (15, '5 × 1200 m a 3:08, 2 min a trote'), (15, '3 × 3 km a 3:25, 2 min a trote'), 26, None),
    (110, (15, '12 × 400 m a 3:02, 60 s a trote'), (16, '8 km seguidos a 3:27'), 26, None),
    (82, (11, '8 × 300 m rápidos e soltos, 90 s a trote'), (11, '3 × 2 km a 3:25, 90 s a trote'), 20, None),
    (108, (15, '6 × 1 km a 3:06, 2 min a trote'), (16, '4 × 2,5 km a 3:23, 2 min a trote'), 27, None),
    (112, (16, '5 × 1600 m a 3:10, 2 min 30 s a trote'), (16, '2 × 5 km a 3:24, 3 min a trote'), 28, None),
    (112, (17, '5 × 2 km a 3:19, 90 s a trote'), (14, '10 × 400 m a 3:02, 60 s a trote'), 27, 'Longo, com 3 × 3 km a 3:35 pelo meio'),
    (116, (18, '4 × 3 km a 3:20, 2 min a trote'), (14, '6 × 800 m a 3:06, 2 min a trote'), 28, None),
    (88, (12, '3 × 2 km a 3:19, 2 min a trote'), (11, 'Fácil, com ' + R), 21, None),
    (92, (13, '6 × 1 km a 3:14, 90 s a trote'), (10, 'Fácil, com ' + R), 16, 'Prova ou teste de 10 km. Referência: 32:45'),
    (116, (18, '3 × 4 km a 3:19, 2 min a trote'), (14, '12 × 400 m a 3:04, 60 s a trote'), 28, 'Longo, com 10 km a 3:35'),
    (120, (18, '3 × 5 km a 3:20, 3 min a trote'), (15, '6 × 1 km a 3:10, 2 min a trote'), 28, None),
    (108, (18, '2 × 6 km a 3:19, 3 min a trote'), (14, '8 × 400 m a 3:04, 60 s a trote'), 26, 'Longo, com 12 km a 3:32'),
    (96, (16, '8 km seguidos a 3:20'), (12, '8 × 400 m a 3:06, 60 s a trote'), 22, None),
    (74, (13, '3 × 2 km a 3:19, 2 min a trote'), (10, '6 × 400 m a 3:08, 90 s a trote'), 16, None),
    None,
]
D = lambda tipo, km, t: {'tipo': tipo, 'km': km, 't': t}
FACIL, FOLGA = 'Corrida fácil', D('descanso', 0, 'Descanso')


def tipo(t):
    return 'facil' if t is None or t.startswith('Fácil') else 'qualidade'


def semana(i, s):
    if i == 0:
        return [D('facil', 11, FACIL), FOLGA, D('facil', 6, FACIL), FOLGA, D('facil', 6, FACIL), FOLGA, D('longo', 9, 'Longo, fácil')]
    if i == len(S) - 1:
        return [D('facil', 8, FACIL), D('qualidade', 10, '3 × 1 km a 3:19, 2 min a trote'), D('facil', 8, FACIL),
                D('facil', 6, 'Fácil, com ' + R), FOLGA, D('facil', 4, 'Solto, com 4 retas'), D('prova', 21.1, 'Meia Maratona de Copenhaga. Objetivo: 1h09:59')]
    total, (k2, t2), (k4, t4), k7, t7 = s
    pesos = [1, 1.25, 0, 0.95] if i < 6 else [0.9, 1.25, 0.9, 0.95]  # segunda, quarta, sexta, sábado
    resto = total - k2 - k4 - k7
    f = [int(resto * p / sum(pesos)) for p in pesos]
    f[1] += resto - sum(f)
    seg, qua, sex, sab = [D('facil', k, FACIL + (', se quiseres em duas partes' if k >= 16 else '')) if k else FOLGA for k in f]
    dom = D('longo', k7, t7 or 'Longo, fácil') if not t7 or t7.startswith('Longo') else D('teste', k7, t7)
    return [seg, D(tipo(t2), k2, t2 or FACIL), qua, D(tipo(t4), k4, t4 or FACIL), sex, sab, dom]


fases = [f for f in FASES for _ in range(f[1])]
assert len(fases) == len(S) == 38
ini, saida = date(2026, 12, 28), []
for i, s in enumerate(S):
    d = semana(i, s)
    km = round(sum(x['km'] for x in d), 1)
    assert len(d) == 7 and (s is None or km == s[0]), (i + 1, km)
    saida.append({'ini': (ini + timedelta(7 * i)).isoformat(), 'fase': fases[i][0], 'nota': fases[i][2], 'km': km, 'dias': d})
assert date.fromisoformat(saida[-1]['ini']) + timedelta(6) == date(2027, 9, 19)
Path(__file__).resolve().parent.parent.joinpath('conteudo/plano.json').write_text(
    json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
print(' '.join(f"S{i+1}:{x['km']:g}" for i, x in enumerate(saida)), '| total', round(sum(x['km'] for x in saida)))
print('maior corrida fácil', max(d['km'] for x in saida for d in x['dias'] if d['tipo'] == 'facil'),
      '| longo máx % semana', max(round(100 * x['dias'][6]['km'] / x['km']) for x in saida[:-1]))
