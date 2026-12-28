const FUSO = 'Europe/Lisbon';
export const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
export const somar = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export function* blocos(ini, fim, n) {
  while (ini <= fim) {
    const f = somar(ini, n - 1) < fim ? somar(ini, n - 1) : fim;
    yield [ini, f];
    ini = somar(f, 1);
  }
}
