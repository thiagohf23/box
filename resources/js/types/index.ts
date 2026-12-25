export interface UndoAction {
    label: string;
    url: string;
}

export interface ToastFlash {
    message: string;
    undo?: UndoAction;
}

export interface Ambiente {
    id: number;
    nome: string;
    tipo: string;
    cor: string | null;
    saldo: number;
}

export interface AmbienteResumo extends Ambiente {
    itens_count: number;
    alertas_bateria_count: number;
    lixeira_count: number;
}

export interface SharedProps {
    user: {
        name: string;
        email: string;
        timezone?: string;
        ultimo_ambiente_id?: number | null;
    } | null;
    ambientes_resumo?: AmbienteResumo[];
    status: string | null;
    [key: string]: unknown;
}

export interface AmbienteExcluido {
    id: number;
    nome: string;
    cor: string | null;
    excluido_em: string;
    dias_restantes: number;
}

export type MotivoExclusao = 'usei' | 'quebrou' | 'nao_funciona' | 'cadastro_errado';

export const MOTIVOS: { value: MotivoExclusao; label: string }[] = [
    { value: 'usei', label: 'Usei' },
    { value: 'quebrou', label: 'Quebrou' },
    { value: 'nao_funciona', label: 'Não funciona mais' },
    { value: 'cadastro_errado', label: 'Cadastrei errado' },
];

export interface ExclusaoView {
    id: number;
    nome: string;
    foto: string | null;
    quantidade: number;
    motivo: MotivoExclusao;
    excluido_em: string;
    dias_restantes: number;
}

export type Estado = 'otimo' | 'bom' | 'regular' | 'ruim' | 'inutilizavel';

export const ESTADOS: { value: Estado; label: string }[] = [
    { value: 'otimo', label: 'Ótimo' },
    { value: 'bom', label: 'Bom' },
    { value: 'regular', label: 'Regular' },
    { value: 'ruim', label: 'Ruim' },
    { value: 'inutilizavel', label: 'Inutilizável' },
];

export type TipoAnexo = 'foto' | 'documento';

export interface ItemAnexoView {
    id: number;
    item_id: number;
    tipo: TipoAnexo;
    titulo: string | null;
    nome_original: string;
    mime: string;
    tamanho_bytes: number;
    eh_capa: boolean;
    ordem: number;
    created_at: string;
    url: string;
    miniatura_url: string | null;
    download_url: string;
}

export interface Item {
    id: number;
    ambiente_id: number;
    lugar_id: number | null;
    organizador_id: number | null;
    categoria_id: number | null;
    nome: string;
    observacoes: string | null;
    quantidade: number;
    estado: Estado;
    usa_bateria: boolean;
    intervalo_carga_dias: number | null;
    ultima_carga_em: string | null;
    ultimo_uso_em: string | null;
    carga_vencida: boolean;
    carga_pendente: boolean;
    proxima_carga_em: string | null;
    foto: string | null;
    foto_miniatura: string | null;
    fotos_count?: number;
    documentos_count?: number;
}

export interface OrganizadorView {
    id: number;
    nome: string;
    cor: string | null;
    itens_count: number;
}

export interface LugarView {
    id: number;
    nome: string;
    cor: string | null;
    itens_count: number;
    organizadores: OrganizadorView[];
}

export interface CategoriaView {
    id: number;
    nome: string;
    cor: string | null;
    itens_count: number;
}

export type FiltroBateria = 'todas' | 'precisa_carregar';

export type OrdenacaoItem = 'recentes' | 'nome_asc' | 'quantidade_desc' | 'proxima_carga';

export const ORDENACOES: { value: OrdenacaoItem; label: string }[] = [
    { value: 'recentes', label: 'Mais recentes' },
    { value: 'nome_asc', label: 'Nome (A–Z)' },
    { value: 'quantidade_desc', label: 'Maior quantidade' },
    { value: 'proxima_carga', label: 'Bateria (urgência)' },
];

export interface Filtros {
    q: string;
    lugar_id: number | null;
    organizador_id: number | null;
    categoria_id: number | null;
    estado: Estado | null;
    sem_lugar: boolean;
    sem_categoria: boolean;
    bateria: FiltroBateria | null;
    ordenar: OrdenacaoItem;
    limite: number;
    pagina: number;
}
