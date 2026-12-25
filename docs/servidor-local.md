# Servidor local com HTTPS

O box roda no seu computador e abre no celular por um endereço `https://`, de qualquer lugar. O [Tailscale](https://tailscale.com) cria uma rede privada entre os seus aparelhos e fornece o certificado. O app não fica exposto na internet.

O HTTPS é necessário por dois motivos: o navegador só libera **passkey** e **câmera** em endereços seguros (ou em `localhost`), e a passkey exige um domínio, não um IP.

> **Trusted Proxies (`trust_proxies`):** em [`src/app.rs`](../src/app.rs), o app configura `middleware.trust_proxies(["127.0.0.1", "::1"])` para confiar nos cabeçalhos `X-Forwarded-Proto` e `X-Forwarded-For` enviados pelo proxy local do Tailscale. Se você optar por rodar outro proxy reverso em outra máquina ou container, ajuste esse filtro conforme [docs/configuracao.md](configuracao.md#configuração-de-trusted-proxies-trust_proxies).

## Quanto custa

O plano Personal do Tailscale é gratuito para uso não comercial, com até 6 usuários. Consultado em dezembro de 2026; confira em [tailscale.com/pricing](https://tailscale.com/pricing).

## Como está organizado

| | App em uso | Desenvolvimento |
|---|---|---|
| Pasta | `~/.local/share/box` | este repositório |
| Endereço | `https://box.<sua-rede>.ts.net` | `http://localhost:8001` |
| Porta | 8000 | 8001 |
| Banco e fotos | próprios | próprios |
| Como roda | serviços `box-web`, `box-fila` e `box-agenda` | `npm run dev` |

Mudar o código não altera o app em uso. A mudança só chega lá com `npm run publicar`.

## Primeira instalação

Precisa de Linux com systemd, Rust, Node e Python 3.

1. Instale o Tailscale e conecte o computador. O nome `box` vira parte do endereço e aparece em um registro público de certificados, por isso não use dados pessoais nele.

   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up --hostname=box
   ```

2. No [painel de DNS](https://console.tailscale.com/admin/dns), ative **MagicDNS** e **Enable HTTPS**.

3. Crie a configuração do app em uso:

   ```bash
   mkdir -p ~/.local/share/box
   cp .env.example ~/.local/share/box/.env
   chmod 600 ~/.local/share/box/.env
   cargo run -- key:generate --show
   ```

   Edite `~/.local/share/box/.env`:

   ```ini
   APP_ENV=production
   APP_DEBUG=false
   APP_KEY=<a chave gerada acima>
   APP_URL=https://box.<sua-rede>.ts.net
   SEED_USER_NAME=<seu nome>
   SEED_USER_EMAIL=<seu e-mail>
   SEED_USER_PASSWORD=<uma senha com 8 caracteres ou mais>
   ```

   Apague a linha `SERVER_PORT`. O endereço completo aparece em `tailscale status --json`, no campo `DNSName`.

4. Publique e crie o primeiro usuário. Depois, apague as linhas `SEED_USER_*` do `.env`.

   ```bash
   npm install
   npm run publicar
   cd ~/.local/share/box && ./box db:seed --force
   ```

5. Ligue o HTTPS e deixe os serviços iniciarem junto com o computador:

   ```bash
   sudo tailscale serve --bg 8000
   loginctl enable-linger
   ```

6. No celular, instale o Tailscale com a mesma conta, abra o endereço, entre com a senha e cadastre a passkey no Perfil.

Não use `tailscale funnel`: ele deixa o app aberto para a internet.

## Publicar uma atualização

```bash
npm run publicar
```

O comando roda os testes, compila, guarda uma cópia do banco, aplica as migrations e troca a versão. Se algo falhar depois de o app parar, ele volta sozinho para a versão e o banco anteriores. No celular, basta recarregar a página.

## Dia a dia

```bash
systemctl --user status box-web box-fila box-agenda      # está rodando?
journalctl --user -u box-web -u box-fila -u box-agenda -f # logs
systemctl --user restart box-web box-fila box-agenda     # reiniciar
systemctl --user stop box-web box-fila box-agenda        # parar
tailscale serve status                                  # HTTPS ligado?
```

O app só responde com o computador ligado e acordado.

## Lixeira

Itens e Ambientes ficam na lixeira por 30 dias. A limpeza roda de hora em hora. Se o computador estiver desligado, a limpeza espera até a próxima execução com ele ligado. Quando um item é apagado de vez, sua foto também é removida. Uma cópia do banco pode conter itens já apagados.

## Cópias de segurança

Cada publicação (`npm run publicar`) salva dois tipos de cópia em `~/.local/share/box/backups`, mantendo sempre as **10 mais recentes** de cada:

- **Banco SQLite (`YYYYMMDD-HHMMSS.sqlite`):** usado automaticamente para rollback imediato caso a publicação falhe após parar os serviços.
- **Backup completo (`box-YYYYMMDD-HHMMSS.tar.gz`):** gerado pelo comando `./box box:backup`, contendo um snapshot consistente (`VACUUM INTO`) do `database.sqlite` **mais todos os arquivos privados** (fotos, miniaturas e documentos PDF de `storage/app/private`).

Você também pode gerar um pacote completo manualmente a qualquer momento:

```bash
cd ~/.local/share/box && ./box box:backup --destino ~/.local/share/box/backups --manter 10
```

Essas cópias ficam no mesmo disco. Para se proteger de defeito no disco, copie os arquivos `.tar.gz` (e o `.env`, que contém a `APP_KEY`) para outro dispositivo ou mídia externa — nunca envie para o repositório Git.

Para restaurar uma cópia do banco:

```bash
systemctl --user stop box-web box-fila box-agenda
cd ~/.local/share/box/storage/app
rm -f database.sqlite-wal database.sqlite-shm
cp ../../backups/<arquivo>.sqlite database.sqlite
systemctl --user start box-web box-fila box-agenda
```

## Limitações

- A verificação de carga atrasada roda todos os dias às 8h (horário de Brasília), com o computador ligado. Os alertas ficam no log até você configurar o envio de e-mail (`MAIL_MAILER`).
- A passkey é ligada ao domínio. Ao mudar de endereço, por exemplo para a nuvem, entre com a senha e cadastre outra.
