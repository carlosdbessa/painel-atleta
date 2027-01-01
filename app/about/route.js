import { CONTACTO, pagina } from '@/lib/paginas';

export const dynamic = 'force-static';

/** Página pública sobre a app, para quem a avalia de fora (por exemplo, a Garmin). */
export function GET() {
  return pagina('About running.carlosbessa.pt', `<h1>running.carlosbessa.pt</h1><p>A training app for amateur runners and their coaches, built in Porto, Portugal. It is free and in testing.</p>
<h2>For coaches</h2><p>Write a training week once and give it to several athletes, with paces adapted to each one. See planned and completed sessions side by side, and who needs attention today.</p>
<h2>For athletes</h2><p>See today's session step by step, from warm-up to cool-down, and log it by hand, with a watch file, or automatically by connecting Garmin Connect.</p>
<h2>Privacy</h2><p>Athletes choose to share their training with one coach and can stop at any time. Read the <a href="/privacy">privacy policy</a>.</p>
<h2>Contact</h2><p>Carlos Bessa, <a href="mailto:${CONTACTO}">${CONTACTO}</a></p><p>Accounts are created by invitation. <a href="/conta">Sign in</a></p>`, 200, 'en');
}
