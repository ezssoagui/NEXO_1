#!/usr/bin/env bash
# Backup do banco a cada 3 dias, retenção de 30 dias, armazenamento externo criptografado (13.5, 15.13).
# Requer: DATABASE_URL, BACKUP_PASSPHRASE, R2/S3 configurado no aws-cli (perfil "nexo-backup").
set -euo pipefail
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
FILE="nexo-${STAMP}.dump"
pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" --file="$FILE"
gpg --batch --yes --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" --symmetric --cipher-algo AES256 "$FILE"
aws --profile nexo-backup s3 cp "${FILE}.gpg" "s3://${BACKUP_BUCKET}/db/${FILE}.gpg" --endpoint-url "$BACKUP_ENDPOINT"
# retenção: apaga objetos com mais de 30 dias
aws --profile nexo-backup s3 ls "s3://${BACKUP_BUCKET}/db/" --endpoint-url "$BACKUP_ENDPOINT" | while read -r d t s name; do
  if [[ $(date -d "$d" +%s) -lt $(date -d "-30 days" +%s) ]]; then aws --profile nexo-backup s3 rm "s3://${BACKUP_BUCKET}/db/$name" --endpoint-url "$BACKUP_ENDPOINT"; fi
done
# registra o último backup para o painel de monitoramento
psql "$DATABASE_URL" -c "INSERT INTO app_config(key, value) VALUES ('last_backup', jsonb_build_object('at', now(), 'ok', true, 'file', '${FILE}.gpg')) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, version = app_config.version + 1, updated_at = now();"
shred -u "$FILE" "${FILE}.gpg" 2>/dev/null || true
echo "backup ok: ${FILE}.gpg"
