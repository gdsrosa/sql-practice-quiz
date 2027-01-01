#!/bin/zsh
# Run by macOS every week. Tries 3 times, as the network may not be ready just after the Mac wakes.
cd "${0:A:h}/.." || exit 1
# The scheduler does not load your shell settings, so find Node here.
command -v node >/dev/null || { [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" }

for attempt in 1 2 3; do
  npm run --silent data:export && exit 0
  [ $attempt -lt 3 ] && sleep "${RETRY_SECONDS:-120}"
done
osascript -e 'display notification "See data/export.log for the reason." with title "SQL quiz export failed"'
exit 1
