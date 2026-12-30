/**
 * Cadastro público com aprovação do admin + bloqueio de login por status.
 *
 * Regras (aplicadas NO SERVIDOR, não confiando no corpo da requisição):
 *  1. Todo novo cadastro na coleção users vira status 'pendente', papel 'aprovado'
 *     (papel base; o acesso real depende do status), sem vínculo com pessoa.
 *  2. O gestor continua podendo criar usuários direto como admin (status aprovado).
 *  3. Login (authWithPassword) é bloqueado para pendente/recusado/inativo.
 *  4. Aprovar um usuário cria o vínculo com a pessoa correspondente (se ainda não houver).
 */

onRecordCreateRequest((e) => {
  // superusuário (painel do PocketBase) passa direto
  if (e.hasSuperuserAuth()) return e.next()

  const nomeTipo = e.record.getString('tipo_pessoa')
  if (nomeTipo !== 'corretor' && nomeTipo !== 'captador_clt') {
    throw new BadRequestError('Escolha o tipo: Corretor ou Captador CLT.')
  }
  const nome = e.record.getString('nome_completo').trim()
  if (!nome) throw new BadRequestError('Informe seu nome completo.')

  // O corpo nunca decide papel/status/nível/vínculo
  e.record.set('papel', 'aprovado')
  e.record.set('status_aprovacao', 'pendente')
  e.record.set('nivel_acesso', 'extrato_proprio')
  e.record.set('pessoa_id', '')
  e.record.set('nome_completo', nome)
  e.record.set('verified', false)
  e.next()
}, '_pb_users_auth_')

onRecordUpdateRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  const auth = e.requestInfo().auth
  const isGestor = auth && auth.getString('papel') === 'gestor'

  if (isGestor) {
    // O gestor pode mudar status, nível e vínculo, mas papel só vira 'gestor'/'aprovado'
    const papelNovo = e.record.getString('papel')
    if (papelNovo !== 'gestor' && papelNovo !== 'aprovado') {
      e.record.set('papel', 'aprovado')
    }
    return e.next()
  }

  // Usuário comum editando o próprio cadastro: não pode tocar em papel/status/nível/vínculo
  const original = e.record.original()
  const camposProtegidos = ['papel', 'status_aprovacao', 'nivel_acesso', 'pessoa_id']
  for (const campo of camposProtegidos) {
    if (e.record.getString(campo) !== original.getString(campo)) {
      e.record.set(campo, original.getString(campo))
    }
  }
  e.next()
}, '_pb_users_auth_')

onRecordAuthWithPasswordRequest((e) => {
  if (e.hasSuperuserAuth()) return e.next()

  try {
    const usuario = $app.findAuthRecordByEmail('_pb_users_auth_', e.record.getString('email'))
    if (usuario) {
      const status = usuario.getString('status_aprovacao')
      if (status === 'pendente') {
        throw new UnauthorizedError(
          'Seu cadastro está aguardando aprovação do administrador. Tente novamente mais tarde.',
        )
      }
      if (status === 'recusado') {
        throw new UnauthorizedError('Seu cadastro foi recusado pelo administrador.')
      }
      if (status === 'inativo') {
        throw new UnauthorizedError(
          'Sua conta está inativa. Fale com o administrador da imobiliária.',
        )
      }
    }
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err
    // e-mail não encontrado: deixa o fluxo normal responder "credenciais inválidas"
  }
  e.next()
}, '_pb_users_auth_')
