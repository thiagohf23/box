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
