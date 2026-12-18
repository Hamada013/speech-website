#!/bin/zsh
# Double-click to start the SSI-4 transcription helper. It uses the Whisper already installed for the social media studio.
here="${0:A:h}"
py="$here/../../../../../social media/studio/tools/.venv/bin/python"
[[ -x "$py" ]] || { echo "Whisper was not found at: $py"; read -k1; exit 1; }
export PYTHONDONTWRITEBYTECODE=1
export PATH="/opt/homebrew/bin:$PATH"
exec "$py" "$here/server.py"
