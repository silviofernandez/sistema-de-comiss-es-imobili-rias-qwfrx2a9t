/**
 * Recuperação de senha — e-mail transacional em português.
 * Configura o SMTP do backend (via secrets) e os templates de e-mail
 * (redefinição de senha + verificação) na collection "users", com o
 * botão apontando para a rota /redefinir-senha do frontend.
 *
 * IDEMPOTENTE: pode rodar mais de uma vez sem efeito colateral.
 * NÃO altera dados de aplicação (corretores, locações, apurações, etc).
 */
migrate(
  (app) => {
    // ---- 1. SMTP (lê as secrets do ambiente; não faz nada se ausentes) ----
    const host = $os.getenv('SMTP_HOST') || ''
    const port = Number($os.getenv('SMTP_PORT') || '587')
    const user = $os.getenv('SMTP_USER') || ''
    const pass = $os.getenv('SMTP_PASS') || ''

    if (host && user && pass) {
      const cfg = app.settings()
      cfg.smtp.enabled = true
      cfg.smtp.host = host
      cfg.smtp.port = port
      cfg.smtp.username = user
      cfg.smtp.password = pass
      // Remetente — usa SMTP_FROM se definido, senão deriva do usuário
      const from = $os.getenv('SMTP_FROM') || user
      cfg.mailer.senderAddress = from
      app.save(cfg)
      console.log('[0005] SMTP habilitado: ' + host)
    } else {
      console.log('[0005] SMTP_* ausentes — mantidas as configuracoes atuais de e-mail do backend.')
    }

    // ---- 2. Templates de e-mail em pt-BR ----
    // VITE_FRONTEND_URL é a URL pública onde a SPA está publicada (definida
    // pelo painel); cai para a URL do backend se não existir.
    const frontendUrl = ($os.getenv('VITE_FRONTEND_URL') || '').replace(/\/+$/, '')
    const pbUrl = ($os.getenv('VITE_POCKETBASE_URL') || '').replace(/\/+$/, '')
    const appUrl = frontendUrl || pbUrl

    const cfg2 = app.settings()
    const meta = cfg2.meta
    meta.appName = 'Sistema de Comissões Imobiliárias'
    meta.appUrl = appUrl
    meta.senderAddress = (cfg2.mailer && cfg2.mailer.senderAddress) || 'no-reply@goskip.app'
    meta.senderName = 'Sistema de Comissões'

    cfg2.meta = meta
    cfg2.logs.maxDays = 7

    // Template: redefinição de senha
    cfg2.passwordResetTemplate = {
      subject: 'Redefinição de senha — Sistema de Comissões Imobiliárias',
      body: `<div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
  <h2 style="margin: 0 0 8px; font-size: 20px; color: #111827;">Redefinição de senha</h2>
  <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
    Olá,
  </p>
  <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
    Recebemos uma solicitação para redefinir a senha de acesso ao
    <strong>Sistema de Comissões Imobiliárias</strong>. Clique no botão abaixo para escolher uma nova senha:
  </p>
  <p style="margin: 0 0 24px;">
    <a href="{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}"
       style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: bold;">
      Redefinir minha senha
    </a>
  </p>
  <p style="margin: 0 0 8px; font-size: 13px; line-height: 1.6; color: #4b5563;">
    Se o botão não funcionar, copie e cole este link no navegador:
  </p>
  <p style="margin: 0 0 16px; font-size: 12px; word-break: break-all; color: #6b7280;">
    {APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}
  </p>
  <p style="margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #4b5563;">
    Se você não solicitou esta alteração, ignore este e-mail — sua senha permanece a mesma.
  </p>
  <p style="margin: 0; font-size: 12px; color: #9ca3af;">
    Este é um e-mail automático do Sistema de Comissões Imobiliárias. Não responda.
  </p>
</div>`,
    }

    // Template: verificação de e-mail (mantém consistência de idioma)
    cfg2.verificationTemplate = {
      subject: 'Confirmação de e-mail — Sistema de Comissões Imobiliárias',
      body: `<div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
  <h2 style="margin: 0 0 8px; font-size: 20px; color: #111827;">Confirme seu e-mail</h2>
  <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
    Olá,
  </p>
  <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
    Clique no botão abaixo para confirmar seu e-mail no <strong>Sistema de Comissões Imobiliárias</strong>:
  </p>
  <p style="margin: 0 0 24px;">
    <a href="{APP_URL}/_/#/auth/confirm-verification/{TOKEN}"
       style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 14px; font-weight: bold;">
      Confirmar e-mail
    </a>
  </p>
  <p style="margin: 0; font-size: 12px; color: #9ca3af;">
    Este é um e-mail automático. Não responda.
  </p>
</div>`,
    }

    app.save(cfg2)
    console.log('[0005] Templates de e-mail (pt-BR) aplicados.')
  },
  (app) => {
    // down: nada a reverter (os templates podem ficar em pt-BR)
  },
)
