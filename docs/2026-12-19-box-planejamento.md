# Planejamento: box em Laravel for Rust

Os requisitos completos (PRD) ficam fora do repositório. Este arquivo registra o que foi decidido sobre como construir.

## Objetivo

Aprender o Laravel for Rust (migrations, handlers, fluxo até o front) reconstruindo o inventário por Ambiente.

## Decisões

- **Stack:** Laravel for Rust 0.4.0, Inertia 3, React 19, TypeScript, Tailwind 4, Vite Plus.
- **Banco:** SQLite em `storage/app/database.sqlite`, com WAL. Um arquivo, sem servidor, suficiente para uso local.
- **Construção em fatias verticais:** cada fase entrega migration, model, policy, handler, tela e teste.

## Abordagens consideradas

- **Banco:** MySQL é mais familiar, mas exige um servidor rodando. SQLite foi escolhido.
- **Ordem:** camada por camada ajuda a estudar um tema por vez, mas demora a mostrar algo funcionando.

## Fases

1. Login e primeiro usuário via seeder (SQLite já configurado), passkey e 2FA por TOTP.
2. Ambientes e Lugares (primeiro CRUD completo, com Policies), depois Organizadores e Categorias.
3. Itens com foto, inventário com filtros, detalhe, histórico, lixeira.
4. Lista de compras, saldo, busca global.
5. Membros, convites, perfil.
6. Chat e presença com Reverb.
7. Landing e PWA/offline.

## Melhorias propostas além do PRD

- Trocar senha (fase 1).
- Editar e excluir Ambiente; membro poder sair sozinho.
- Miniaturas das fotos.
- Quantidade fracionada, guardada como inteiro em milésimos.

## Em aberto (sugestão entre parênteses)

- Excluir Lugar com itens? (permitir, avisando o efeito)
- Membro inativo que aceita convite volta a ficar ativo? (não; só o dono reativa)
- Importar dados do Supabase? (não, começar vazio)
- O código antigo pode ser copiado para cá? (se sim, reaproveitar o visual)

## Divergências do PRD

- Ele descreve a origem como React + Supabase.
- Cita `laravel-rust` 0.2.0 e CLI 0.5.1; aqui estão 0.4.0 e 0.5.5.
