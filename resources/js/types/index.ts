export interface SharedProps {
    user: { name: string; email: string } | null;
    status: string | null;
    [key: string]: unknown;
}
