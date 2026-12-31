export default {
  outputFileTracingIncludes: { '/': ['./conteudo/**'], '/treinador': ['./conteudo/treinador.html'] },
  async headers() {
    return [{ source: '/:p*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
    ] }];
  },
};
