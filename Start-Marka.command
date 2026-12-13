#!/bin/zsh
# Double-click to run Marka (API + web app). Keep the window open; Control-C stops it.
cd -- "$(dirname "$0")"
marka_node_ok() {
  command -v node >/dev/null 2>&1 && node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>22||(major===22&&minor>=13)?0:1)'
}
if ! marka_node_ok; then
  print "Marka needs Node.js 22.13 or later. Install Node 24, then run this launcher again."
  read "marka_reply?Press Return to close. "
  exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
  print "Marka needs Python 3.11 or later."
  read "marka_reply?Press Return to close. "
  exit 1
fi
exec ./start.sh
