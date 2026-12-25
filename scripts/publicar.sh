#!/usr/bin/env bash
# Publica o código atual na instalação local do box. Veja docs/servidor-local.md.
set -Eeuo pipefail

projeto="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
destino="$HOME/.local/share/box"
unidades="$HOME/.config/systemd/user"
banco="$destino/storage/app/database.sqlite"
backup="$destino/backups/$(date +%Y%m%d-%H%M%S).sqlite"
nova="$destino/.nova"
anterior="$destino/.anterior"
partes=(box public resources)
servicos=(box-web box-fila box-agenda)

if [[ ! -f "$destino/.env" ]]; then
    echo "Falta $destino/.env. Siga a primeira instalação em docs/servidor-local.md." >&2
    exit 1
fi

host="$(sed -nE 's#^APP_URL="?https?://([^/"]+).*#\1#p' "$destino/.env")"

copiar_banco() {
    python3 - "$1" "$2" <<'PY'
import sqlite3, sys

origem, copia = (sqlite3.connect(caminho) for caminho in sys.argv[1:])
origem.backup(copia)
PY
}

porta_livre() {
    ! (exec 3<>/dev/tcp/127.0.0.1/8000) 2>/dev/null
}

no_ar() {
    for _ in {1..30}; do
        if systemctl --user is-active --quiet box-web &&
            curl -fs -o /dev/null -H "Host: $host" http://127.0.0.1:8000/login; then
            return 0
        fi
        sleep 0.5
    done

    return 1
}

voltar() {
    trap - ERR INT TERM
    echo "Falhou. Voltando para a versão anterior." >&2
    systemctl --user stop "${servicos[@]}" || true

    for parte in "${partes[@]}"; do
        if [[ -e "$anterior/$parte" ]]; then
            rm -rf "${destino:?}/$parte"
            mv "$anterior/$parte" "$destino/$parte"
        fi
    done

    if [[ -f "$backup" ]]; then
        rm -f "$banco-wal" "$banco-shm"
        cp "$backup" "$banco"
    fi

    systemctl --user start "${servicos[@]}" || true
    exit 1
}

cd "$projeto"

echo "1/3 Testando..."
cargo test --quiet
npm run --silent types:check

echo "2/3 Compilando..."
npm run --silent build
cargo build --release

rm -rf "$nova" "$anterior"
mkdir -p "$nova/resources" "$anterior" "$destino"/{backups,storage/app,storage/logs} "$unidades"
cp target/release/box "$nova/box"
cp -r public "$nova/public"
rm -f "$nova/public/hot"
cp -r resources/views "$nova/resources/views"

echo "3/3 Trocando a versão..."
trap voltar ERR INT TERM
systemctl --user stop "${servicos[@]}" 2>/dev/null || true

if ! porta_livre; then
    echo "Outro programa está usando a porta 8000." >&2
    false
fi

if [[ -f "$banco" ]]; then
    copiar_banco "$banco" "$backup.parcial"
    mv "$backup.parcial" "$backup"
fi

if [[ -x "$destino/box" && -f "$banco" ]]; then
    env -C "$destino" ./box box:backup --destino "$destino/backups" --manter 10 || true
fi

for parte in "${partes[@]}"; do
    if [[ -e "$destino/$parte" ]]; then
        mv "$destino/$parte" "$anterior/$parte"
    fi
    mv "$nova/$parte" "$destino/$parte"
done

env -C "$destino" ./box migrate --force

cp scripts/servicos/*.service "$unidades/"
systemctl --user daemon-reload
systemctl --user enable --quiet "${servicos[@]}"
systemctl --user start "${servicos[@]}"
no_ar
trap - ERR INT TERM

env -C "$destino" ./box box:backup --destino "$destino/backups" --manter 10 || true

rm -rf "$nova" "$anterior"
find "$destino/backups" -name '*.sqlite' | sort -r | tail -n +11 | xargs -r -d '\n' rm --

echo "Pronto: https://$host"
