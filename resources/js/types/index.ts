export interface SharedProps {
    user: { name: string; email: string } | null;
    status: string | null;
    [key: string]: unknown;
}

export interface Ambiente {
    id: number;
    nome: string;
    tipo: string;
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
}
