import { grupoDe } from '@/lib/grupos';

export const dynamic = 'force-dynamic';

export function GET(req) {
  const g = grupoDe(req);
  return Response.json({
    name: g?.nome ?? 'O meu treino', short_name: g?.curto ?? 'Treino', lang: 'pt-PT', id: '/conta', start_url: '/conta', scope: '/', display: 'standalone',
    background_color: '#a8321f', theme_color: '#a8321f',
    icons: [{ src: '/icone-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icone-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icone-mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  }, { headers: { 'Content-Type': 'application/manifest+json' } });
}
