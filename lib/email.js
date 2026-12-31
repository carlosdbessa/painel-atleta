const seguro = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Envia pelo Resend, se estiver configurado. Devolve false quando não envia, e a app mostra o link para enviar à mão. */
export async function enviar({ para, assunto, linhas, link, botao }) {
  const chave = process.env.RESEND_API_KEY?.trim(), de = process.env.EMAIL_DE?.trim();
  if (!chave || !de) return false;
  try {
    const r = await fetch(process.env.RESEND_URL ?? 'https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: de, to: [para], subject: assunto, text: [...linhas, link].join('\n\n'),
        html: `<div style="font:16px/1.5 sans-serif;color:#1f1512;max-width:480px">${linhas.map((l) => `<p>${seguro(l)}</p>`).join('')}<p><a href="${seguro(link)}" style="display:inline-block;background:#b23a26;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">${seguro(botao)}</a></p></div>`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) console.error('Resend', r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error('Resend', e);
    return false;
  }
}
