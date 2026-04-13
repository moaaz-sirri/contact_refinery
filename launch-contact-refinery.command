#!/bin/bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

APP_URL="http://127.0.0.1:5173"
LOG_FILE="$SCRIPT_DIR/.contact-refinery-dev.log"

echo "Starting Contact Refinery from:"
echo "$SCRIPT_DIR"
echo

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed."
  echo "Install Node.js 20+ and run this launcher again."
  read -r -p "Press Enter to close..."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Dependencies not found. Running npm install..."
  npm install
  echo
fi

echo "Launching local dev server..."
echo "Logs: $LOG_FILE"
echo

npm run dev >"$LOG_FILE" 2>&1 &
SERVER_PID=$!

cleanup() {
  if kill -0 "$SERVER_PID" >/dev/null 2>&1; then
    kill "$SERVER_PID" >/dev/null 2>&1 || true
  fi
}

trap cleanup EXIT INT TERM

for _ in $(seq 1 45); do
  if curl -sf "$APP_URL" >/dev/null 2>&1; then
    echo "Server is ready. Opening browser..."
    open "$APP_URL"
    echo
    echo "Contact Refinery is running."
    echo "Use the browser's Terminate Server button or close this Terminal window to stop the local server."
    echo
    wait "$SERVER_PID"
    exit 0
  fi

  if ! kill -0 "$SERVER_PID" >/dev/null 2>&1; then
    echo "The dev server stopped unexpectedly."
    echo
    cat "$LOG_FILE"
    read -r -p "Press Enter to close..."
    exit 1
  fi

  sleep 1
done

echo "Timed out waiting for the local server."
echo
cat "$LOG_FILE"
read -r -p "Press Enter to close..."
exit 1
