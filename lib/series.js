/** Ritmo da volta, em segundos por km. */
const ritmo = (v) => v.s / (v.m / 1000);

/**
 * Procura, nas voltas do relógio, as repetições que o plano pedia. Devolve uma por repetição, com null nas que não encontrou.
 * Uma volta serve se tiver a distância (ou o tempo) certa e um ritmo parecido com o pedido, para não confundir com o aquecimento.
 */
export function cruzar(series, voltas) {
  if (!series?.b?.length || !voltas?.length) return null;
  const pedidas = series.b.flatMap((b) => Array.from({ length: Math.min(b.n, 60) }, () => b)).slice(0, 100);
  const custo = (b, v) => {
    if (!v.m || !v.s) return null;
    const alvo = b.u === 'km' ? b.q * 1000 : b.u === 'min' ? b.q * 60 : b.q, dist = b.u === 'm' || b.u === 'km';
    if (Math.abs((dist ? v.m : v.s) - alvo) > (dist ? Math.max(20, alvo * 0.05) : Math.max(3, alvo * 0.04))) return null;
    const r = ritmo(v);
    if (!b.p) return r / 1000;
    return r > b.p * 1.2 || r < b.p * 0.75 ? null : Math.abs(r - b.p) / b.p;
  };
  // Mantém a ordem, encontra o maior número de repetições e, em caso de empate, as mais próximas do pedido.
  const P = pedidas.length, V = voltas.length;
  const T = Array.from({ length: P + 1 }, () => Array.from({ length: V + 1 }, () => [0, 0, '']));
  const melhor = (a, b) => (b[0] > a[0] || (b[0] === a[0] && b[1] < a[1] - 1e-9) ? b : a);
  for (let i = 1; i <= P; i++) for (let j = 1; j <= V; j++) {
    let x = melhor([T[i - 1][j][0], T[i - 1][j][1], 'p'], [T[i][j - 1][0], T[i][j - 1][1], 'v']);
    const c = custo(pedidas[i - 1], voltas[j - 1]);
    if (c !== null) x = melhor(x, [T[i - 1][j - 1][0] + 1, T[i - 1][j - 1][1] + c, 'x']);
    T[i][j] = x;
  }
  if (!T[P][V][0]) return null;
  const o = Array(P).fill(null);
  for (let i = P, j = V; i && j;) {
    const k = T[i][j][2];
    if (k === 'x') { o[--i] = voltas[--j]; } else if (k === 'p') i--; else j--;
  }
  return pedidas.map((b, i) => ({ q: b.q, u: b.u, p: b.p ?? null, ...(o[i] ? { m: o[i].m, s: o[i].s, fc: o[i].fc } : { s: null }) }));
}
