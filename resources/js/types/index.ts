export interface SharedProps {
    user: { name: string; email: string } | null;
    status: string | null;
    [key: string]: unknown;
}

export interface Ambiente {
    id: number;
    nome: string;
    tipo: string;
    cor: string | null;
    saldo: number;
}

export type Estado = 'otimo' | 'bom' | 'regular' | 'ruim' | 'inutilizavel';

export const ESTADOS: { value: Estado; label: string }[] = [
    { value: 'otimo', label: 'Ótimo' },
    { value: 'bom', label: 'Bom' },
    { value: 'regular', label: 'Regular' },
    { value: 'ruim', label: 'Ruim' },
    { value: 'inutilizavel', label: 'Inutilizável' },
];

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

export interface Filtros {
    q: string;
    lugar_id: number | null;
    categoria_id: number | null;
    estado: Estado | null;
    limite: number;
}
