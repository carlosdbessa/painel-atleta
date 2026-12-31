import { CONTACTO, pagina } from '@/lib/paginas';

export const dynamic = 'force-static';

export function GET() {
  return pagina('Privacy policy', `<p><a href="/privacidade">Português</a></p><h1>Privacy policy</h1><p>running.carlosbessa.pt is a training app in testing. The data controller is Carlos Bessa, Porto, Portugal: <a href="mailto:${CONTACTO}">${CONTACTO}</a>.</p>
<h2>What we store</h2><p>Name, email, hashed password, goal, race, training plan and the sessions you log: distance, time, heart rate, effort and notes. When you import a watch file, we keep times per kilometre and per lap, but not the file or the route.</p>
<h2>Garmin</h2><p>Connecting Garmin is not available for athlete accounts yet. Once it is, we will only receive data if you connect your account and give permission on Garmin's own page. This will be your activities and, if you agree, sleep, heart rate variability and resting heart rate, used only to show training and recovery to you and your coach. You will also be able to choose to receive the sessions your coach writes on your watch. You can disconnect at any time.</p>
<h2>Who can see it</h2><p>You, the coach you authorized, and the person who runs the app and its database. Data is not sold, not used for advertising and not sent to artificial intelligence services.</p>
<h2>Legal basis</h2><p>Heart rate, sleep and effort are health data. We only process them with your explicit consent (GDPR). You can withdraw it in the Conta (account) tab, and your coach immediately loses access.</p>
<h2>Where and for how long</h2><p>Supabase (database, in Ireland), Vercel (hosting) and, if your invitation is sent by email, Resend (delivery). Some of these providers are US companies. Data is kept until you delete your account in the Conta tab, which removes it immediately. Provider backups may last a few more days.</p>
<h2>Your rights</h2><p>You can view, correct and delete your data in the app, ask for a copy by email, and complain to the Portuguese data protection authority (CNPD).</p><p>Last updated: 31 December 2026. <a href="/about">About the app</a></p>`, 200, 'en');
}
