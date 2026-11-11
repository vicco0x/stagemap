#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -x .venv/bin/python ]]; then
  echo "Preparazione di StageMap sul Mac…"
  python3 -m venv .venv
  .venv/bin/python -m pip install -r bridge/requirements.txt
fi
if [[ ! -f dist/index.html ]]; then
  npm ci
  npm run build
fi
if /usr/bin/curl -fsS --max-time 2 http://127.0.0.1:9010/api/sources >/dev/null 2>&1; then
  if ! /usr/bin/curl -fsS --max-time 2 http://127.0.0.1:9010/api/health >/dev/null 2>&1; then
    echo "È ancora aperta una versione precedente di StageMap. Chiudi la sua finestra di avvio con Ctrl+C, poi riapri questo file. Il progetto resta salvato nel browser."
    read -r "?Premi Invio per chiudere."
    exit 1
  fi
  open http://127.0.0.1:9010
  exit 0
fi
mkdir -p data
service_label="com.stagemap.local"
# Run outside Codex/Terminal so closing either does not stop the local site.
launchctl remove "$service_label" >/dev/null 2>&1 || true
launchctl submit -l "$service_label" -o "$PWD/data/server.log" -e "$PWD/data/server-error.log" -- "$PWD/.venv/bin/python" "$PWD/bridge/server.py" --web "$PWD/dist"
for attempt in {1..40}; do
  if /usr/bin/curl -fsS --max-time 1 http://127.0.0.1:9010/api/health >/dev/null 2>&1; then
    echo "StageMap è attivo in background. Puoi chiudere questa finestra."
    open http://127.0.0.1:9010
    exit 0
  fi
  sleep 0.25
done
echo "StageMap non è riuscito ad avviarsi. Controlla data/server-error.log."
exit 1
