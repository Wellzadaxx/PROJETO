// Modo offline: guarda as ações feitas sem internet numa fila no aparelho
// e envia tudo, na ordem, quando a conexão volta.
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

const CHAVE_FILA = 'dm-fila-v1'
const ouvintes = new Set()
let sincronizando = false

function lerJSON(chave, padrao) {
  try {
    const texto = localStorage.getItem(chave)
    return texto ? JSON.parse(texto) : padrao
  } catch {
    return padrao
  }
}

function gravarJSON(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // armazenamento cheio ou bloqueado: segue sem cache
  }
}

// ---- Cache de leitura (para abrir o app sem internet) ----
// Um valor vazio (null) guardado conta como "sem cache": volta o padrão
export const lerCache = (nome, padrao = null) => lerJSON(`dm-cache-${nome}-v1`, padrao) ?? padrao
export const gravarCache = (nome, valor) => gravarJSON(`dm-cache-${nome}-v1`, valor)

// ---- Fila de ações ----
export function lerFila() {
  return lerJSON(CHAVE_FILA, [])
}

function gravarFila(fila) {
  gravarJSON(CHAVE_FILA, fila)
  avisarOuvintes()
}

function avisarOuvintes() {
  const e = estadoConexao()
  ouvintes.forEach((fn) => fn(e))
}

export function estadoConexao() {
  return { online: navigator.onLine, pendentes: lerFila().length, sincronizando }
}

export function ehErroDeRede(erro) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  const texto = String(erro?.message ?? erro ?? '')
  return /failed to fetch|networkerror|load failed|fetch failed|network request failed|err_internet_disconnected/i.test(texto)
}

// Cada tipo de ação sabe como se enviar para o Supabase
const EXECUTORES = {
  inserir_missao: (linha) => supabase.from('missoes').insert(linha),
  atualizar_missao: ({ id, campos }) => supabase.from('missoes').update(campos).eq('id', id),
  excluir_missao: ({ id }) => supabase.from('missoes').delete().eq('id', id),
  iniciar: ({ id, quando }) => supabase.rpc('iniciar_missao', { p_id: id, p_quando: quando }),
  pausar: ({ id, quando }) => supabase.rpc('pausar_missao', { p_id: id, p_quando: quando }),
  concluir: ({ id, quando }) => supabase.rpc('concluir_missao', { p_id: id, p_quando: quando }),
  reabrir: ({ id }) => supabase.rpc('reabrir_missao', { p_id: id }),
  iniciar_foco: ({ id, quando, min }) => supabase.rpc('iniciar_foco', { p_id: id, p_quando: quando, p_min: min }),
  concluir_foco: ({ id, quando }) => supabase.rpc('concluir_foco', { p_id: id, p_quando: quando }),
  sub_criar: ({ linha }) => supabase.from('subtarefas').insert(linha),
  sub_atualizar: ({ id, campos }) => supabase.from('subtarefas').update(campos).eq('id', id),
  sub_apagar: ({ id }) => supabase.from('subtarefas').delete().eq('id', id),
  sub_ordenar: ({ ordem }) => supabase.rpc('ordenar_subtarefas', { p_ids: ordem }),
  virar_missao: ({ id }) => supabase.rpc('virar_missao', { p_subtarefa: id }),
  caixa_anotar: ({ linha }) => supabase.from('missoes').insert(linha),
  concluir_revisao: ({ semana, foco, resumo }) => supabase.rpc('concluir_revisao', { p_semana: semana, p_foco: foco, p_resumo: resumo }),
  salvar_diario: ({ dia, fiz, travei, amanha }) => supabase.rpc('salvar_diario', { p_dia: dia, p_fiz: fiz, p_travei: travei, p_amanha: amanha }),
  caixa_virar_passo: ({ id, missaoId }) => supabase.rpc('caixa_virar_passo', { p_item: id, p_missao: missaoId }),
  reordenar: ({ ids }) => supabase.rpc('reordenar_missoes', { p_ids: ids }),
  concluir_planejamento: ({ dia, resumo }) => supabase.rpc('concluir_planejamento', { p_dia: dia, p_resumo: resumo ?? null }),
  marcar_habito: ({ habito, valor, quando }) => supabase.rpc('marcar_habito', { p_habito: habito, p_valor: valor, p_quando: quando ?? null }),
  desfazer_habito: ({ habito, valor }) => supabase.rpc('desfazer_habito', { p_habito: habito, p_valor: valor }),
  treino_iniciar: ({ linha }) => supabase.from('treinos').upsert(linha, { onConflict: 'id', ignoreDuplicates: true }),
  serie_salvar: ({ linha }) => supabase.from('treino_series').upsert(linha, { onConflict: 'id' }),
  serie_apagar: ({ id }) => supabase.from('treino_series').delete().eq('id', id),
  treino_concluir: ({ id }) => supabase.rpc('concluir_treino', { p_treino: id }),
  treino_descartar: ({ id }) => supabase.from('treinos').delete().eq('id', id),
  exercicio_pref_salvar: ({ linha }) => supabase.from('exercicio_preferencias').upsert(linha, { onConflict: 'user_id,exercicio_id' }),
  academia_pref_salvar: ({ linha }) => supabase.from('academia_preferencias').upsert(linha, { onConflict: 'user_id' }),
  dieta_registros_salvar: ({ linhas }) => supabase.from('dieta_registros').upsert(linhas, { onConflict: 'id' }),
  dieta_registro_apagar: ({ id }) => supabase.from('dieta_registros').delete().eq('id', id),
  dieta_perfil_salvar: ({ linha }) => supabase.from('dieta_perfil').upsert(linha, { onConflict: 'user_id' }),
  alimento_usuario_salvar: ({ linha }) => supabase.from('alimentos_usuario').upsert(linha, { onConflict: 'id' }),
  alimento_usuario_apagar: ({ id }) => supabase.from('alimentos_usuario').delete().eq('id', id),
  receita_salvar: ({ linha }) => supabase.from('receitas').upsert(linha, { onConflict: 'id' }),
  receita_apagar: ({ id }) => supabase.from('receitas').delete().eq('id', id),
  refeicao_salva_salvar: ({ linha }) => supabase.from('refeicoes_salvas').upsert(linha, { onConflict: 'id' }),
  refeicao_salva_apagar: ({ id }) => supabase.from('refeicoes_salvas').delete().eq('id', id),
  plano_salvar: ({ linha }) => supabase.from('planos_alimentares').upsert(linha, { onConflict: 'id' }),
  plano_apagar: ({ id }) => supabase.from('planos_alimentares').delete().eq('id', id),
  pesagem_salvar: ({ linha }) => supabase.from('pesagens').upsert(linha, { onConflict: 'user_id,data' }),
  pesagem_apagar: ({ data }) => supabase.from('pesagens').delete().eq('data', data),
  dia_completo_salvar: ({ data }) => supabase.from('dieta_dias').upsert({ data, completo: true }, { onConflict: 'user_id,data' }),
  dia_completo_apagar: ({ data }) => supabase.from('dieta_dias').delete().eq('data', data),
  ajuste_salvar: ({ linha }) => supabase.from('dieta_ajustes').upsert(linha, { onConflict: 'user_id,semana' }),
  ramo_salvar: ({ linha }) => supabase.from('ramos').upsert(linha, { onConflict: 'id' }),
  ramo_campos: ({ id, campos }) => supabase.from('ramos').update(campos).eq('id', id),
  ramo_apagar: ({ id }) => supabase.from('ramos').delete().eq('id', id),
  empresa_salvar: ({ linha }) => supabase.from('empresas').upsert(linha, { onConflict: 'id' }),
  empresa_campos: ({ id, campos }) => supabase.from('empresas').update(campos).eq('id', id),
  empresa_apagar: ({ id }) => supabase.from('empresas').delete().eq('id', id),
  contato_salvar: ({ linha }) => supabase.from('contatos_registro').upsert(linha, { onConflict: 'id' }),
  referencia_salvar: ({ linha }) => supabase.from('referencias').upsert(linha, { onConflict: 'id' }),
  referencia_apagar: ({ id }) => supabase.from('referencias').delete().eq('id', id),
  projeto_salvar: ({ linha }) => supabase.from('projetos_site').upsert(linha, { onConflict: 'id' }),
  projeto_campos: ({ id, campos }) => supabase.from('projetos_site').update(campos).eq('id', id),
  projeto_apagar: ({ id }) => supabase.from('projetos_site').delete().eq('id', id),
  contato_apagar: ({ id }) => supabase.from('contatos_registro').delete().eq('id', id)
}

async function rodar(tipo, args) {
  try {
    const { data, error } = await EXECUTORES[tipo](args)
    if (error) return { ok: false, erro: error }
    return { ok: true, data }
  } catch (e) {
    return { ok: false, erro: e }
  }
}

// Executa agora se der; sem internet (ou com fila esperando, para manter a
// ordem), guarda na fila. Devolve { enviado, data }.
// Erros que não são de rede (ex.: dado inválido) são lançados.
export async function executar(tipo, args) {
  if (navigator.onLine && lerFila().length === 0) {
    const r = await rodar(tipo, args)
    if (r.ok) return { enviado: true, data: r.data }
    if (!ehErroDeRede(r.erro)) throw new Error(r.erro.message ?? String(r.erro))
  }
  gravarFila([...lerFila(), { chave: crypto.randomUUID(), tipo, args, em: new Date().toISOString() }])
  if (navigator.onLine) sincronizar()
  return { enviado: false, data: null }
}

// Envia a fila na ordem. Para no primeiro erro de rede; ações recusadas pelo
// banco (ex.: missão apagada em outro aparelho) são descartadas e informadas.
export async function sincronizar() {
  if (sincronizando || !navigator.onLine || lerFila().length === 0) return { enviadas: 0, falhas: [] }
  sincronizando = true
  avisarOuvintes()
  const falhas = []
  let enviadas = 0
  try {
    for (;;) {
      const [op] = lerFila()
      if (!op) break
      const r = EXECUTORES[op.tipo] ? await rodar(op.tipo, op.args) : { ok: false, erro: new Error('ação desconhecida') }
      if (!r.ok && ehErroDeRede(r.erro)) break
      if (r.ok) enviadas += 1
      else falhas.push({ tipo: op.tipo, mensagem: r.erro?.message ?? String(r.erro) })
      gravarFila(lerFila().filter((x) => x.chave !== op.chave))
    }
  } finally {
    sincronizando = false
    avisarOuvintes()
  }
  return { enviadas, falhas }
}

// Hook com o estado da conexão e da fila, para mostrar na tela
export function useConexao() {
  const [estado, setEstado] = useState(estadoConexao)
  useEffect(() => {
    const atualizar = () => setEstado(estadoConexao())
    ouvintes.add(setEstado)
    window.addEventListener('online', atualizar)
    window.addEventListener('offline', atualizar)
    return () => {
      ouvintes.delete(setEstado)
      window.removeEventListener('online', atualizar)
      window.removeEventListener('offline', atualizar)
    }
  }, [])
  return estado
}
