"""Gera conteudo/plano.json. Muda aqui o plano e corre: python3 ferramentas/gerar_plano.py

Cada linha é uma semana, de segunda a domingo. Cada dia é (km, texto); o tipo sai do texto.
Segunda fácil, terça ritmo, quarta séries, quinta fácil + mobilidade, sexta mais solta, sábado séries, domingo longo.
"""
import json
from datetime import date, timedelta
from pathlib import Path

INICIO, PROVA, MINIMO = date(2026, 12, 28), date(2027, 9, 19), 10
FASES = [
    ('Regresso', 6, 'Voltar a habituar pernas e tendões. As séries entram na terceira semana e o ritmo na quinta.'),
    ('Base', 8, 'A tua semana antiga completa. Abre com o teste de lactato e tem a prova de 10 km a 21 de março.'),
    ('Limiar', 8, 'O motor da meia maratona: quartas longas a ritmo controlado. Fecha com um 10 km.'),
    ('Velocidade', 6, 'Tornar 3:19 confortável. As séries rápidas passam para quarta, o limiar para sábado.'),
    ('Específico', 8, 'Quartas ao ritmo de 1h10, em blocos cada vez mais longos.'),
    ('Redução', 2, 'Menos quilómetros, mantendo um pouco de ritmo. Chegar fresco.'),
]
F, O, L = 'Corrida fácil', 'Descanso', 'Longo, fácil'
R = 'Fácil, com 6 retas de 20 s no fim'
LAC = 'Teste de lactato'
SEX = lambda km, p: f'Solta, com os últimos {km} km a {p}'
RIT = lambda km, p: f'Ritmo: {km} km seguidos a {p}'
S = [
    # Regresso
    [(11, F), (10, F), (10, F), (10, F), (0, O), (10, R), (12, L)],
    [(10, F), (10, F), (12, R), (10, F), (0, O), (10, R), (14, L)],
    [(10, F), (11, F), (11, '8 × 30 s em subida, a descer a trote'), (10, F), (0, O), (12, '10 × 1 min rápido, 1 min lento'), (16, L)],
    [(10, F), (10, F), (10, R), (10, F), (0, O), (10, '6 × 1 min rápido, 1 min lento'), (12, L)],
    [(11, F), (12, RIT(5, '4:10–4:05')), (12, '10 × 45 s em subida, a descer a trote'), (11, F), (0, O), (12, '12 × 1 min rápido, 1 min lento'), (18, L)],
    [(10, F), (12, RIT(6, '4:05–4:00')), (12, '6 × 3 min a 3:40, 90 s a trote'), (10, F), (10, F), (11, '10 × 45 s em subida, a descer a trote'), (19, L)],
    # Base
    [(10, F), (10, F), (14, LAC), (10, F), (0, O), (10, R), (18, L)],
    [(10, F), (13, RIT(8, '4:00–3:55')), (13, '5 × 5 min a 3:40, 90 s a trote'), (10, F), (10, SEX(3, '4:10')), (12, '12 × 300 m a 3:20, 60 s a trote'), (20, L)],
    [(10, F), (13, RIT(8, '3:58–3:53')), (14, '4 × 2 km a 3:40, 90 s a trote'), (12, F), (10, SEX(4, '4:10')), (13, '10 × 400 m a 3:18, 60 s a trote'), (22, L)],
    [(10, F), (14, RIT(9, '3:55–3:50')), (14, '5 × 1600 m a 3:36, 90 s a trote'), (12, F), (11, SEX(5, '4:08')), (13, '8 × 600 m a 3:20, 90 s a trote'), (24, L)],
    [(10, F), (13, RIT(8, '3:55–3:50')), (14, '3 × 3 km a 3:38, 2 min a trote'), (10, F), (10, F), (12, '10 × 400 m a 3:16, 60 s a trote'), (21, L)],
    [(12, F), (12, RIT(5, '3:52')), (12, '6 × 400 m a 3:15, 90 s a trote'), (12, F), (10, F), (10, R), (16, 'Prova de 10 km. Referência: 34:50')],
    [(10, F), (12, F), (14, '3 × 3 km a 3:35, 2 min a trote'), (12, F), (12, SEX(6, '4:05')), (13, '12 × 400 m a 3:14, 60 s a trote'), (23, L)],
    [(11, F), (15, RIT(10, '3:50–3:46')), (15, '5 × 2 km a 3:33, 90 s a trote'), (12, F), (12, SEX(6, '4:05')), (13, '6 × 800 m a 3:13, 2 min a trote'), (26, L)],
    # Limiar
    [(12, F), (12, RIT(6, '3:50')), (14, '4 × 2 km a 3:30, 90 s a trote'), (12, F), (10, F), (10, R), (20, L)],
    [(11, F), (15, RIT(10, '3:50–3:46')), (15, '3 × 3 km a 3:30, 2 min a trote'), (13, F), (13, SEX(6, '4:03')), (14, '8 × 600 m a 3:10, 90 s a trote'), (27, L)],
    [(12, F), (15, RIT(10, '3:48–3:45')), (16, '2 × 5 km a 3:30, 3 min a trote'), (13, F), (13, SEX(7, '4:02')), (15, '6 × 800 m a 3:10, 2 min a trote'), (28, L)],
    [(12, F), (12, F), (14, LAC), (14, F), (0, O), (14, R), (22, L)],
    [(12, F), (15, RIT(10, '3:48–3:45')), (17, '5 × 2 km a 3:28, 90 s a trote'), (14, F), (13, SEX(7, '4:00')), (15, '10 × 400 m a 3:06, 60 s a trote'), (28, L)],
    [(12, F), (16, RIT(11, '3:47–3:45')), (17, '3 × 4 km a 3:27, 2 min a trote'), (15, F), (14, SEX(8, '4:00')), (15, '6 × 1 km a 3:13, 2 min a trote'), (29, L)],
    [(13, F), (16, RIT(12, '3:47–3:45')), (18, '2 × 6 km a 3:27, 3 min a trote'), (15, F), (14, SEX(8, '4:00')), (15, '5 × 1200 m a 3:13, 2 min a trote'), (29, L)],
    [(12, F), (13, RIT(5, '3:45')), (12, '6 × 400 m a 3:12, 90 s a trote'), (13, F), (10, F), (11, R), (17, 'Prova ou teste de 10 km. Referência: 33:30')],
    # Velocidade
    [(12, F), (15, RIT(10, '3:47–3:45')), (14, '6 × 1 km a 3:10, 2 min a trote'), (14, F), (14, SEX(8, '4:00')), (15, '3 × 2 km a 3:24, 90 s a trote'), (28, L)],
    [(13, F), (16, RIT(10, '3:47–3:45')), (15, '5 × 1200 m a 3:08, 2 min a trote'), (16, F), (14, SEX(8, '3:58')), (16, '3 × 3 km a 3:25, 2 min a trote'), (28, L)],
    [(14, F), (16, RIT(11, '3:47–3:45')), (15, '12 × 400 m a 3:02, 60 s a trote'), (17, F), (15, SEX(8, '3:58')), (17, '4 × 2,5 km a 3:24, 2 min a trote'), (28, L)],
    [(13, F), (12, F), (14, LAC), (12, F), (10, F), (10, R), (23, L)],
    [(13, F), (16, RIT(11, '3:46–3:44')), (15, '6 × 1 km a 3:06, 2 min a trote'), (16, F), (15, SEX(8, '3:58')), (17, '4 × 2,5 km a 3:23, 2 min a trote'), (28, L)],
    [(14, F), (17, RIT(12, '3:46–3:44')), (16, '5 × 1600 m a 3:10, 2 min 30 s a trote'), (17, F), (15, SEX(8, '3:55')), (16, '3 × 3 km a 3:22, 2 min a trote'), (29, L)],
    # Específico
    [(14, F), (16, RIT(10, '3:45')), (17, '5 × 2 km a 3:19, 90 s a trote'), (18, F), (15, SEX(8, '3:55')), (15, '10 × 400 m a 3:02, 60 s a trote'), (29, L)],
    [(13, F), (16, RIT(10, '3:45')), (18, '4 × 3 km a 3:20, 2 min a trote'), (17, F), (15, SEX(8, '3:55')), (16, '6 × 800 m a 3:06, 2 min a trote'), (29, L)],
    [(13, F), (12, F), (14, LAC), (13, F), (10, F), (12, R), (24, L)],
    [(14, F), (16, RIT(8, '3:45')), (15, '6 × 1 km a 3:14, 90 s a trote'), (17, F), (13, F), (10, R), (17, 'Prova ou teste de 10 km. Referência: 32:45')],
    [(14, F), (17, RIT(10, '3:45–3:43')), (18, '3 × 4 km a 3:19, 2 min a trote'), (17, F), (15, SEX(8, '3:55')), (16, '12 × 400 m a 3:04, 60 s a trote'), (29, L)],
    [(14, F), (18, RIT(12, '3:45–3:43')), (18, '3 × 5 km a 3:20, 3 min a trote'), (17, F), (14, SEX(7, '3:55')), (16, '6 × 1 km a 3:10, 2 min a trote'), (29, L)],
    [(14, F), (16, RIT(10, '3:45')), (18, '2 × 6 km a 3:19, 3 min a trote'), (15, F), (13, F), (14, R), (26, 'Longo, com 12 km a 3:32')],
    [(13, F), (14, RIT(8, '3:45')), (16, '8 km seguidos a 3:20'), (13, F), (10, F), (12, '8 × 400 m a 3:06, 60 s a trote'), (22, L)],
    # Redução
    [(12, F), (13, RIT(6, '3:45')), (13, '3 × 2 km a 3:19, 2 min a trote'), (13, F), (0, O), (11, '6 × 400 m a 3:08, 90 s a trote'), (16, L)],
    [(8, F), (8, F), (10, '3 × 1 km a 3:19, 2 min a trote'), (6, F), (0, O), (4, 'Solto, com 4 retas'), (21.1, 'Meia Maratona de Copenhaga. Objetivo: 1h09:59')],
]

# Ritmo das corridas fáceis e dos longos, a partir de cada semana. Desce à medida que a forma volta.
RITMOS = [(1, '4:50–5:10', '4:55–5:10'), (4, '4:45–5:00', '4:50–5:05'), (7, '4:35–4:50', '4:40–4:55'), (11, '4:30–4:45', '4:35–4:50'),
          (15, '4:20–4:35', '4:25–4:40'), (23, '4:15–4:30', '4:20–4:35')]


def com_ritmo(i, t):
    _, facil, longo = [x for x in RITMOS if x[0] <= i + 1][-1]
    if t == F: return f'{F}, {facil}'
    if t == L: return f'Longo, {longo}'
    if t.startswith('Fácil, com'): return t.replace('Fácil, com', f'Fácil a {facil}, com', 1)
    if t.startswith('Solta, com'): return t.replace('Solta, com', f'Solta a {facil}, com', 1)
    if t.startswith('Longo, com'): return t.replace('Longo, com', f'Longo a {longo}, com', 1)
    return t


def tipo(t):
    if t == O: return 'descanso'
    if t.startswith(('Corrida fácil', 'Fácil', 'Solto,')): return 'facil'
    if t.startswith(('Ritmo:', 'Solta,')): return 'ritmo'
    if t.startswith('Longo'): return 'longo'
    if t.startswith(('Teste', 'Prova')): return 'teste'
    if t.startswith('Meia Maratona'): return 'prova'
    return 'qualidade'


def extra(i, j):
    """Trabalho além da corrida: mobilidade à quinta e à segunda, força à quarta."""
    if i == len(S) - 1: return 'Mobilidade leve, 15 min' if j in (0, 3) else ''
    if j == 3: return 'Mobilidade, 35 min'
    if j == 0: return 'Mobilidade, 10 min'
    if j == 2 and i < 36 and S[i][2][1] != LAC: return 'Força, 25 min, depois da corrida'
    return ''


fases = [f for f in FASES for _ in range(f[1])]
assert len(fases) == len(S) == 38 and INICIO + timedelta(7 * 38 - 1) == PROVA
saida = []
for i, s in enumerate(S):
    assert len(s) == 7
    d = [{'tipo': tipo(t), 'km': k, 't': com_ritmo(i, t), 'x': extra(i, j)} for j, (k, t) in enumerate(s)]
    assert i == 37 or all(x['km'] == 0 or x['km'] >= MINIMO for x in d), i + 1
    assert all((x['km'] == 0) == (x['tipo'] == 'descanso') for x in d), i + 1
    saida.append({'ini': (INICIO + timedelta(7 * i)).isoformat(), 'fase': fases[i][0], 'nota': fases[i][2],
                  'km': round(sum(x['km'] for x in d), 1), 'dias': d})
Path(__file__).resolve().parent.parent.joinpath('conteudo/plano.json').write_text(
    json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
if __name__ == '__main__':
    print(' '.join(f"S{i+1}:{x['km']:g}" for i, x in enumerate(saida)), '| total', round(sum(x['km'] for x in saida)))
    for i, x in enumerate(saida):
        for j, y in enumerate(x['dias']):
            if y['tipo'] in ('teste', 'prova'):
                print(f"S{i+1}", INICIO + timedelta(7 * i + j), y['t'])
