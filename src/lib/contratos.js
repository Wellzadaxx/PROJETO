// Contratos · Fase 1: empresas abordadas, ramos e histórico de contatos
// (Supabase + cache no aparelho + fila offline, como o resto do app)
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache, lerFila } from './offline.js'
import { avisarMudanca, avisarTodos, ouvirMudancas } from './canal.js'

export * from './contratosRegras.js'
import { dominio, etapaAposContato, normalizarLink, normalizarNome, ordenarRamos } from './contratosRegras.js'

// ---------- Dados ----------
const COLUNAS_EMPRESA = 'id, ramo_id, nome, contato_nome, whatsapp, instagram, email, site_atual, endereco, origem, etapa, proximo_retorno, missao_id, notas, arquivada, criado_em, atualizado_em'
const COLUNAS_REGISTRO = 'id, empresa_id, quando, canal, resultado, resumo'
const COLUNAS_PROJETO = 'id, empresa_id, ramo_id, nome, tipo, status, link_demo, link_no_ar, repositorio, valor_proposto, valor_fechado, data_entrega, autorizado, depoimento, depoimento_autor, mural_id, notas, criado_em, atualizado_em'
const COLUNAS_REFERENCIA = 'id, ramo_id, empresa_id, url, titulo, descricao, imagem_url, site, notas, imagens, criado_em'

const vazioParaNulo = (linha) => Object.fromEntries(Object.entries(linha).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? null : typeof v === 'string' ? v.trim() : v]))

export function useContratos() {
  const [ramos, setRamos] = useState(() => lerCache('contratos-ramos', []))
  const [empresas, setEmpresas] = useState(() => lerCache('contratos-empresas', []))
  const [registros, setRegistros] = useState(() => lerCache('contratos-registros', []))
  const [referencias, setReferencias] = useState(() => lerCache('contratos-referencias', []))
  const [projetos, setProjetos] = useState(() => lerCache('contratos-projetos', []))
  const [portfolio, setPortfolio] = useState(() => lerCache('contratos-portfolio', []))
  const [carregando, setCarregando] = useState(() => lerCache('contratos-empresas', null) === null)
  const [erro, setErro] = useState('')
  // A lista mais recente de ramos, para ações disparadas em sequência rápida (ex.: mover e já salvar)
  const ramosRef = useRef(ramos)
  ramosRef.current = ramos
  // Cada mudança local soma 1: um carregamento que começou antes dela é descartado (não traz de volta o que já mudou)
  const versao = useRef(0)

  const carregar = useCallback(async () => {
    const inicio = versao.current
    const uid = (await supabase.auth.getSession()).data.session?.user?.id
    const [r, e, c, f, p, v] = await Promise.all([
      supabase.from('ramos').select('id, nome, cor, ordem').order('ordem').order('nome'),
      supabase.from('empresas').select(COLUNAS_EMPRESA).order('nome'),
      supabase.from('contatos_registro').select(COLUNAS_REGISTRO).order('quando', { ascending: false }),
      supabase.from('referencias').select(COLUNAS_REFERENCIA).order('criado_em', { ascending: false }),
      supabase.from('projetos_site').select(COLUNAS_PROJETO).order('atualizado_em', { ascending: false }),
      // a vitrine é pública: filtra pelos itens do próprio usuário
      supabase.from('portfolio_itens').select('*').eq('user_id', uid ?? '00000000-0000-0000-0000-000000000000')
    ])
    setCarregando(false)
    const falha = r.error ?? e.error ?? c.error ?? f.error ?? p.error ?? v.error
    if (falha) {
      setErro(falha.message)
      return
    }
    // Uma ação feita enquanto carregava (ou ainda na fila) é mais nova que este carregamento
    if (lerFila().length > 0 || versao.current !== inicio) return
    setErro('')
    setRamos(r.data)
    setEmpresas(e.data)
    setRegistros(c.data)
    setReferencias(f.data)
    gravarCache('contratos-referencias', f.data)
    setProjetos(p.data)
    gravarCache('contratos-projetos', p.data)
    setPortfolio(v.data)
    gravarCache('contratos-portfolio', v.data)
    gravarCache('contratos-ramos', r.data)
    gravarCache('contratos-empresas', e.data)
    gravarCache('contratos-registros', c.data)
  }, [])

  useEffect(() => {
    carregar()
    return ouvirMudancas((tipo) => {
      if (tipo === 'contratos' || tipo === 'missoes') carregar()
    })
  }, [carregar])

  // Muda a lista na tela e no cache na hora; a gravação vai pela fila (funciona sem internet)
  const mudar = (setter, cache) => (fn) => {
    versao.current += 1
    // o cache é gravado na hora (não dentro do setState): mudar de tela logo em seguida não perde a mudança
    gravarCache(cache, fn(lerCache(cache, [])))
    setter((l) => fn(l))
  }
  const mudarRamos = mudar(setRamos, 'contratos-ramos')
  const mudarEmpresas = mudar(setEmpresas, 'contratos-empresas')
  const mudarRegistros = mudar(setRegistros, 'contratos-registros')
  const mudarReferencias = mudar(setReferencias, 'contratos-referencias')
  const mudarProjetos = mudar(setProjetos, 'contratos-projetos')
  const mudarPortfolio = mudar(setPortfolio, 'contratos-portfolio')
  const trocar = (l, linha) => (l.some((x) => x.id === linha.id) ? l.map((x) => (x.id === linha.id ? { ...x, ...linha } : x)) : [...l, linha])
  const avisar = () => avisarMudanca('contratos') // outra aba ou o programa do PC recarregam
  const progresso = () => avisarTodos('contratos-progresso') // o Hoje confere conquistas novas
  // O próximo retorno vira missão no banco: o Hoje recarrega e a lista pega o id da missão
  const retornoMudou = () => {
    avisarTodos('missoes')
    if (lerFila().length === 0) carregar()
  }

  const acoes = useMemo(
    () => ({
      async salvarRamo(ramo) {
        const nome = String(ramo.nome ?? '').trim()
        if (!nome) throw new Error('Dê um nome ao ramo.')
        const ramos = ramosRef.current
        const repetido = ramos.find((r) => r.id !== ramo.id && normalizarNome(r.nome) === normalizarNome(nome))
        if (repetido) throw new Error(`Já existe o ramo "${repetido.nome}".`)
        const atual = ramo.id ? ramos.find((r) => r.id === ramo.id) : null
        // a posição vem sempre da lista atual (o ramo pode ter sido movido com a janela aberta)
        const ordem = atual ? atual.ordem : ramos.length ? Math.max(...ramos.map((r) => r.ordem)) + 1 : 0
        const linha = { id: ramo.id ?? crypto.randomUUID(), nome, cor: ramo.cor ?? atual?.cor ?? 'ouro', ordem }
        ramosRef.current = trocar(ramos, linha)
        mudarRamos((l) => trocar(l, linha))
        try {
          await executar('ramo_salvar', { linha })
        } catch (e) {
          carregar()
          throw e
        }
        avisar()
        return linha
      },
      async apagarRamo(id) {
        await executar('ramo_apagar', { id })
        mudarRamos((l) => l.filter((r) => r.id !== id))
        mudarEmpresas((l) => l.map((e) => (e.ramo_id === id ? { ...e, ramo_id: null } : e)))
        avisar()
      },
      async moverRamo(id, direcao) {
        const lista = ordenarRamos(ramosRef.current)
        const i = lista.findIndex((r) => r.id === id)
        const j = i + direcao
        if (i < 0 || j < 0 || j >= lista.length) return
        const nova = [...lista]
        ;[nova[i], nova[j]] = [nova[j], nova[i]]
        const renumerada = nova.map((r, ordem) => ({ ...r, ordem }))
        const mudaram = renumerada.filter((r) => lista.find((x) => x.id === r.id).ordem !== r.ordem)
        // muda na tela primeiro: um "Salvar" logo em seguida já vê a posição nova
        ramosRef.current = renumerada
        mudarRamos(() => renumerada)
        try {
          for (const r of mudaram) await executar('ramo_campos', { id: r.id, campos: { ordem: r.ordem } }) // só a posição: não desfaz um nome trocado ao mesmo tempo
        } catch (e) {
          carregar()
          throw e
        }
        avisar()
      },
      async salvarEmpresa(empresa) {
        const nome = String(empresa.nome ?? '').trim()
        if (!nome) throw new Error('Dê um nome à empresa.')
        const agora = new Date().toISOString()
        const linha = vazioParaNulo({ ...empresa, id: empresa.id ?? crypto.randomUUID(), nome })
        delete linha.criado_em
        delete linha.atualizado_em
        await executar('empresa_salvar', { linha })
        mudarEmpresas((l) => trocar(l, { criado_em: agora, ...linha, atualizado_em: agora }))
        avisar()
        retornoMudou()
        if (linha.etapa === 'proposta' || linha.etapa === 'fechado') progresso()
        return linha
      },
      async mudarEtapa(id, etapa) {
        await executar('empresa_campos', { id, campos: { etapa } })
        mudarEmpresas((l) => l.map((e) => (e.id === id ? { ...e, etapa, atualizado_em: new Date().toISOString() } : e)))
        avisar()
        retornoMudou()
        if (etapa === 'proposta' || etapa === 'fechado') progresso()
      },
      async arquivarEmpresa(id, arquivada) {
        await executar('empresa_campos', { id, campos: { arquivada } })
        mudarEmpresas((l) => l.map((e) => (e.id === id ? { ...e, arquivada } : e)))
        avisar()
        retornoMudou()
      },
      async apagarEmpresa(id) {
        await executar('empresa_apagar', { id })
        mudarEmpresas((l) => l.filter((e) => e.id !== id))
        mudarRegistros((l) => l.filter((r) => r.empresa_id !== id))
        avisar()
        retornoMudou()
      },
      // Registra a conversa e, se for o caso, avança a etapa. Devolve a etapa nova (ou null se não mudou)
      async registrarContato(empresa, { quando, canal, resultado, resumo }) {
        const linha = vazioParaNulo({ id: crypto.randomUUID(), empresa_id: empresa.id, quando: quando ?? new Date().toISOString(), canal, resultado: resultado || null, resumo })
        const nova = etapaAposContato(empresa.etapa, resultado)
        const agora = new Date().toISOString()
        await executar('contato_salvar', { linha })
        // registro e etapa nova aparecem juntos na tela
        mudarRegistros((l) => [linha, ...l])
        mudarEmpresas((l) => l.map((e) => (e.id === empresa.id ? { ...e, etapa: nova, atualizado_em: agora } : e)))
        if (nova !== empresa.etapa) {
          try {
            await executar('empresa_campos', { id: empresa.id, campos: { etapa: nova } })
          } catch (e) {
            carregar()
            throw e
          }
        }
        avisar()
        progresso()
        if (nova !== empresa.etapa) retornoMudou()
        return nova !== empresa.etapa ? nova : null
      },
      async salvarReferencia(ref) {
        const url = ref.url ? normalizarLink(ref.url) : null
        if (ref.url && !url) throw new Error('Esse link não parece um endereço de site.')
        if (!url && !(ref.imagens ?? []).length) throw new Error('Coloque um link ou pelo menos uma imagem.')
        const linha = vazioParaNulo({
          id: ref.id ?? crypto.randomUUID(),
          url,
          titulo: ref.titulo,
          descricao: ref.descricao,
          imagem_url: ref.imagem_url,
          site: ref.site || (url ? dominio(url) : null),
          notas: ref.notas,
          ramo_id: ref.ramo_id || null,
          empresa_id: ref.empresa_id || null
        })
        linha.imagens = ref.imagens ?? []
        await executar('referencia_salvar', { linha })
        mudarReferencias((l) => trocar(l, { criado_em: new Date().toISOString(), ...l.find((x) => x.id === linha.id), ...linha }))
        avisar()
        return linha
      },
      async apagarReferencia(ref) {
        await executar('referencia_apagar', { id: ref.id })
        mudarReferencias((l) => l.filter((x) => x.id !== ref.id))
        // as imagens saem do armazenamento (sem internet, ficam para a limpeza de depois)
        if (ref.imagens?.length && navigator.onLine) supabase.storage.from('mural').remove(ref.imagens).catch(() => {})
        avisar()
      },
      async salvarProjeto(projeto) {
        const nome = String(projeto.nome ?? '').trim()
        if (!nome) throw new Error('Dê um nome ao projeto.')
        const links = {}
        for (const campo of ['link_demo', 'link_no_ar', 'repositorio']) {
          const bruto = String(projeto[campo] ?? '').trim()
          links[campo] = bruto ? normalizarLink(bruto) : null
          if (bruto && !links[campo]) throw new Error('Um dos links não parece um endereço de site.')
        }
        const agora = new Date().toISOString()
        const linha = vazioParaNulo({
          id: projeto.id ?? crypto.randomUUID(),
          nome,
          tipo: projeto.tipo ?? 'conceito',
          status: projeto.status ?? 'rascunho',
          empresa_id: projeto.empresa_id || null,
          ramo_id: projeto.ramo_id || null,
          ...links,
          valor_proposto: projeto.valor_proposto ?? null,
          valor_fechado: projeto.valor_fechado ?? null,
          data_entrega: projeto.data_entrega || null,
          autorizado: !!projeto.autorizado,
          depoimento: projeto.depoimento,
          depoimento_autor: projeto.depoimento_autor,
          mural_id: projeto.mural_id || null,
          notas: projeto.notas
        })
        await executar('projeto_salvar', { linha })
        mudarProjetos((l) => trocar(l, { criado_em: agora, ...l.find((x) => x.id === linha.id), ...linha, atualizado_em: agora }))
        avisar()
        if (linha.tipo === 'cliente') progresso()
        return linha
      },
      async virarCliente(projeto) {
        const agora = new Date().toISOString()
        await executar('projeto_campos', { id: projeto.id, campos: { tipo: 'cliente' } })
        mudarProjetos((l) => l.map((p) => (p.id === projeto.id ? { ...p, tipo: 'cliente', atualizado_em: agora } : p)))
        avisar()
        progresso()
      },
      async apagarProjeto(id) {
        const item = lerCache('contratos-portfolio', []).find((x) => x.projeto_id === id)
        await executar('projeto_apagar', { id })
        if (item) {
          removerImagensPortfolio([item.capa, ...(item.imagens ?? [])].filter(Boolean))
          mudarPortfolio((l) => l.filter((x) => x.projeto_id !== id))
        }
        mudarProjetos((l) => l.filter((p) => p.id !== id))
        avisar()
      },
      // Cria um mural (contexto Freelance) para montar o layout do projeto e liga os dois. Precisa de internet
      async criarMuralDoProjeto(projeto) {
        if (!navigator.onLine) throw new Error('Sem internet: crie o mural quando a conexão voltar.')
        const { data, error } = await supabase.from('murais').insert({ titulo: `Projeto: ${projeto.nome}`.slice(0, 120), contexto: 'Freelance' }).select('id').single()
        if (error) throw error
        await executar('projeto_campos', { id: projeto.id, campos: { mural_id: data.id } })
        mudarProjetos((l) => l.map((p) => (p.id === projeto.id ? { ...p, mural_id: data.id } : p)))
        avisar()
        return data.id
      },
      // Publica (ou atualiza) o projeto na vitrine pública. Precisa de internet: é o que o mundo vê
      async publicarNoPortfolio(linha) {
        if (!navigator.onLine) throw new Error('Sem internet: publique quando a conexão voltar.')
        const { data, error } = await supabase.from('portfolio_itens').upsert(linha, { onConflict: 'projeto_id' }).select('*').single()
        if (error) throw error
        mudarPortfolio((l) => trocar(l.filter((x) => x.projeto_id !== data.projeto_id || x.id === data.id), data))
        avisar()
        progresso()
        return data
      },
      async despublicar(item, publicado = false) {
        if (!navigator.onLine) throw new Error('Sem internet: tente quando a conexão voltar.')
        const { error } = await supabase.from('portfolio_itens').update({ publicado }).eq('id', item.id)
        if (error) throw error
        mudarPortfolio((l) => l.map((x) => (x.id === item.id ? { ...x, publicado } : x)))
        avisar()
      },
      async removerDoPortfolio(item) {
        if (!navigator.onLine) throw new Error('Sem internet: tente quando a conexão voltar.')
        const { error } = await supabase.from('portfolio_itens').delete().eq('id', item.id)
        if (error) throw error
        removerImagensPortfolio([item.capa, ...(item.imagens ?? [])].filter(Boolean))
        mudarPortfolio((l) => l.filter((x) => x.id !== item.id))
        avisar()
      },
      async apagarContato(id) {
        await executar('contato_apagar', { id })
        mudarRegistros((l) => l.filter((r) => r.id !== id))
        avisar()
      }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [carregar]
  )

  return { ramos, empresas, registros, referencias, projetos, portfolio, carregando, erro, carregar, acoes }
}


// ---------- Fora da seção (ex.: o Hoje, ao concluir uma missão de retorno) ----------

// Empresa ligada a uma missão de retorno (no banco ou, sem internet, no que está guardado no aparelho)
export async function empresaDaMissao(missaoId) {
  try {
    const { data, error } = await supabase.from('empresas').select(COLUNAS_EMPRESA).eq('missao_id', missaoId).maybeSingle()
    if (!error && data) return data
  } catch {
    // sem internet: tenta o cache
  }
  return lerCache('contratos-empresas', []).find((e) => e.missao_id === missaoId) ?? null
}

// Registra a conversa do retorno e marca (ou não) o próximo. Devolve a etapa nova ou null
export async function registrarRetorno(empresa, { canal, resultado, resumo, proximo }) {
  const linha = vazioParaNulo({ id: crypto.randomUUID(), empresa_id: empresa.id, quando: new Date().toISOString(), canal, resultado: resultado || null, resumo })
  await executar('contato_salvar', { linha })
  const nova = etapaAposContato(empresa.etapa, resultado)
  const campos = {}
  if (nova !== empresa.etapa) campos.etapa = nova
  if (proximo) campos.proximo_retorno = proximo
  if (Object.keys(campos).length) await executar('empresa_campos', { id: empresa.id, campos })
  avisarMudanca('contratos')
  avisarTodos('missoes')
  avisarTodos('contratos-progresso')
  return nova !== empresa.etapa ? nova : null
}

// Lê título, descrição e imagem de um link (função no Supabase; precisa de internet)
export async function lerLink(url) {
  const alvo = normalizarLink(url)
  if (!alvo) throw new Error('Esse link não parece um endereço de site.')
  if (!navigator.onLine) throw new Error('Sem internet: salve só com o link e o título que quiser.')
  const { data, error } = await supabase.functions.invoke('ler-link', { body: { url: alvo } })
  if (error) {
    let msg = error.message
    try {
      msg = (await error.context?.json())?.erro ?? msg
    } catch {
      // mantém a mensagem padrão
    }
    throw new Error(msg)
  }
  return data
}

// ---------- Imagens do portfólio (bucket público "portfolio", pasta do próprio usuário) ----------
export const linkImagemPortfolio = (caminho) => (caminho ? supabase.storage.from('portfolio').getPublicUrl(caminho).data.publicUrl : null)

export async function enviarImagemPortfolio(blob) {
  if (!navigator.onLine) throw new Error('Sem internet: envie as imagens quando a conexão voltar.')
  const uid = (await supabase.auth.getSession()).data.session?.user?.id
  if (!uid) throw new Error('Entre na sua conta de novo.')
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'
  const caminho = `${uid}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('portfolio').upload(caminho, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return caminho
}

export function removerImagensPortfolio(caminhos) {
  const lista = caminhos.filter(Boolean)
  if (lista.length && navigator.onLine) supabase.storage.from('portfolio').remove(lista).catch(() => {})
}
