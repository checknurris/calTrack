#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

# Install deps if needed
if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  npm install
fi

# Kill any prior server on port 4173
lsof -ti:4173 | xargs kill -9 2>/dev/null || true

# Start Node.js server in background
node server.js &
SERVER_PID=$!
sleep 1

# Get local WiFi IP (en0 for Wi-Fi on Mac)
LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "localhost")

echo ""
echo "====================================="
echo "  CalTrack is starting"
echo "====================================="
echo "  Local:  http://${LOCAL_IP}:4173"
echo "====================================="
echo ""
echo "Starting HTTPS tunnel for iOS access..."
echo "(iOS Safari requires HTTPS for microphone)"
echo ""

# Start localtunnel, capture URL
TUNNEL_URL_FILE="/tmp/lt_caltrack_$$.txt"
npx --yes localtunnel --port 4173 > "$TUNNEL_URL_FILE" 2>&1 &
TUNNEL_PID=$!

# Wait for tunnel to establish
sleep 5

TUNNEL_URL=$(grep -o 'https://[^ ]*\.loca\.lt' "$TUNNEL_URL_FILE" 2>/dev/null | head -1 || echo "")

echo "====================================="
echo "  CalTrack URLs"
echo "====================================="
echo "  Local:  http://${LOCAL_IP}:4173"
if [ -n "$TUNNEL_URL" ]; then
  echo "  HTTPS:  $TUNNEL_URL"
  echo ""
  echo "  On iPhone: open the HTTPS URL in Safari"
  echo "  Visitor password if prompted: ${LOCAL_IP}"
else
  echo "  HTTPS:  tunnel not ready yet (check $TUNNEL_URL_FILE)"
fi
echo "====================================="
echo ""
echo "Press Ctrl+C to stop all services."
echo ""

cleanup() {
  echo ""
  echo "Shutting down..."
  kill "$SERVER_PID" 2>/dev/null || true
  kill "$TUNNEL_PID" 2>/dev/null || true
  rm -f "$TUNNEL_URL_FILE"
  lsof -ti:4173 | xargs kill -9 2>/dev/null || true
  echo "Done."
}

trap cleanup EXIT INT TERM

wait "$SERVER_PID"
