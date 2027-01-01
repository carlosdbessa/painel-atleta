import { CONTACTO, pagina } from '@/lib/paginas';

export const dynamic = 'force-static';

export function GET() {
  return pagina('Privacy policy', `<p><a href="/privacidade">Português</a></p><h1>Privacy policy</h1><p>running.carlosbessa.pt is a training app in testing. The data controller is Carlos Bessa, Porto, Portugal: <a href="mailto:${CONTACTO}">${CONTACTO}</a>.</p>
<h2>What we store</h2><p>Name, email, hashed password, goal, race, training plan and the sessions you log: distance, time, heart rate, effort and notes. When you import a watch file, we keep times per kilometre and per lap, but not the file or the route.</p>
<h2>Garmin</h2><p>Connecting Garmin is optional and happens on Garmin's own page, with your permission. Once connected, we receive your new runs: date, distance, time, heart rate, laps and device model. We also read the original activity file, only to know whether heart rate came from a strap or the wrist, and do not keep it. The route is not stored. We also add the workouts your coach plans for the next 7 days to your Garmin Connect calendar, if you allow it. We do not currently collect sleep or other health data from Garmin. The data is used only to show your training to you and your coach. Your Garmin password never reaches us, and the access keys Garmin gives us are stored encrypted. You can disconnect at any time in the Conta (account) tab: we stop receiving data immediately and remove our access at Garmin. Sessions already received stay in your account until you delete them.</p>
<h2>Who can see it</h2><p>You, the coach you authorized, and the person who runs the app and its database. Data is not sold, not used for advertising and not sent to artificial intelligence services.</p>
<h2>Legal basis</h2><p>Heart rate, sleep and effort are health data. We only process them with your explicit consent (GDPR). You can withdraw it in the Conta (account) tab, and your coach immediately loses access.</p>
<h2>Where and for how long</h2><p>Supabase (database, in Ireland), Vercel (hosting) and, if your invitation is sent by email, Resend (delivery). Some of these providers are US companies. Data is kept until you delete your account in the Conta tab, which removes it immediately. Provider backups may last a few more days.</p>
<h2>Your rights</h2><p>You can view, correct and delete your data in the app, ask for a copy by email, and complain to the Portuguese data protection authority (CNPD).</p><p>Last updated: 1 January 2027. <a href="/about">About the app</a></p>`, 200, 'en');
}
