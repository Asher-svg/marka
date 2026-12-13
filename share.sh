#!/bin/zsh
# Put this Mac's Marka backend online for the Vercel site.
#
#   ./start.sh      (in one terminal: backend + local site)
#   ./share.sh      (in another: public tunnel + Vercel update)
#
# Opens a free Cloudflare quick tunnel to the API on port 8765, points the
# Vercel site at the tunnel's https address and redeploys it. The online
# site works while this Mac is on and this script is running; Control-C
# closes the tunnel. Each run gets a new address, so it redeploys each time.
set -e
cd -- "$(dirname "$0")"

if ! curl -s -m 3 http://127.0.0.1:8765/api/health >/dev/null; then
  print "The Marka backend isn't running. Start it first with ./start.sh"
  exit 1
fi
command -v cloudflared >/dev/null || { print "Install cloudflared first: brew install cloudflared"; exit 1; }

LOG=$(mktemp -t marka-tunnel)
cloudflared tunnel --no-autoupdate --url http://127.0.0.1:8765 >"$LOG" 2>&1 &
TUNNEL_PID=$!
trap "kill $TUNNEL_PID 2>/dev/null; rm -f $LOG" EXIT INT TERM

print "Opening tunnel…"
URL=""
for i in {1..60}; do
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1)
  [[ -n "$URL" ]] && break
  sleep 1
done
[[ -z "$URL" ]] && { print "The tunnel didn't start:"; tail -20 "$LOG"; exit 1; }
for i in {1..30}; do curl -s -m 5 "$URL/api/health" | grep -q ok && break; sleep 2; done
print "Backend is public at $URL"

print "Pointing the Vercel site at it and redeploying (about a minute)…"
npx vercel env rm NEXT_PUBLIC_MARKA_API production --yes >/dev/null 2>&1 || true
printf '%s' "$URL" | npx vercel env add NEXT_PUBLIC_MARKA_API production >/dev/null
npx vercel deploy --prod --yes >/dev/null

print "\nDone. The live site now uses this Mac: https://marka-pearl.vercel.app"
print "Keep this window open. Control-C takes the backend offline again.\n"
wait $TUNNEL_PID
