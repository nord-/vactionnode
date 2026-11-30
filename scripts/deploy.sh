#!/usr/bin/env bash
set -euo pipefail

# Deploy till Synology Web Station-portalen med tar över ssh. rsync används
# inte: utvecklingsdatorn saknar det och scp/SFTP fungerar inte mot NAS:en.

NAS="${NAS:-rickard@synstation.nord.cc}"
ROOT="/volume1/web/vacation"
SITE="${SITE:-https://synstation.nord.cc:8082}"

# Filerna under en katalog, relativt katalogen och sorterade. Ett andra
# argument utesluter en underkatalog (t.ex. ./api).
list_files() {
  local dir="$1" exclude="${2:-}"
  if [ -n "$exclude" ]; then
    (cd "$dir" && find . -type f -not -path "$exclude/*" | sort)
  else
    (cd "$dir" && find . -type f | sort)
  fi
}

remote_files() {
  local dir="$1" exclude="${2:-}"
  if [ -n "$exclude" ]; then
    ssh "$NAS" "cd '$dir' && find . -type f -not -path '$exclude/*'" | sort
  else
    ssh "$NAS" "cd '$dir' && find . -type f" | sort
  fi
}

# Packar upp den lokala katalogen över den på NAS:en och tar sedan bort filer
# som bara finns på NAS:en (som rsync --delete). Raderingen håller sig inom
# katalogen och rör aldrig den uteslutna underkatalogen.
sync_dir() {
  local local_dir="$1" remote_dir="$2" exclude="${3:-}"
  echo "==> $local_dir -> $remote_dir"

  local tar_exclude=()
  [ -n "$exclude" ] && tar_exclude=(--exclude="$exclude")
  tar czf - -C "$local_dir" "${tar_exclude[@]}" . \
    | ssh "$NAS" "mkdir -p '$remote_dir' && tar xzf - --no-same-owner -C '$remote_dir'"

  local stale
  stale=$(comm -13 <(list_files "$local_dir" "$exclude") <(remote_files "$remote_dir" "$exclude"))
  if [ -n "$stale" ]; then
    echo "Tar bort filer som inte längre finns lokalt:"
    printf '%s\n' "$stale" \
      | ssh "$NAS" "cd '$remote_dir' && while IFS= read -r f; do rm -v -- \"\$f\"; done"
  fi
}

npm run build

# ./api undantas: dist/ innehåller inte api/, så utan undantaget skulle
# städningen radera front controllern och ta ner API:et.
sync_dir dist "$ROOT/public" ./api
sync_dir app "$ROOT/app"
# public/api/ (front controllern index.php och .htaccess) synkas separat —
# den ligger varken i dist/ (uteslutet ovan) eller i app/.
sync_dir public/api "$ROOT/public/api"

echo "==> Verifierar $SITE"
bundle=$(grep -o 'assets/index-[^"]*\.js' dist/index.html)
if ! curl -fsS "$SITE/" | grep -q "$bundle"; then
  echo "Produktionens index.html pekar inte på $bundle." >&2
  exit 1
fi
status=$(curl -s -o /dev/null -w '%{http_code}' "$SITE/api/bootstrap")
if [ "$status" != "401" ]; then
  echo "/api/bootstrap svarade $status, väntade 401." >&2
  exit 1
fi

echo "Klart. db/ och config.php deployas separat vid installationen."
