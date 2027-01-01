#!/usr/bin/env bash
# Install (or reinstall) the iPhone6 Dock server as a systemd user service.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

if [ ! -d .venv ]; then
  python3 -m venv .venv
fi
.venv/bin/pip install --quiet --disable-pip-version-check -r requirements.txt

mkdir -p "$HOME/.config/systemd/user" "$HOME/.config/iphone6-dock"

for unit in iphone6-dock.service iphone6-dock-update.service iphone6-dock-update.timer; do
  sed "s|__APP_DIR__|$APP_DIR|g" "deploy/$unit" > "$HOME/.config/systemd/user/$unit"
done

systemctl --user daemon-reload
systemctl --user enable --now iphone6-dock.service
systemctl --user enable --now iphone6-dock-update.timer

PORT="$(.venv/bin/python -c "from dock.config import ConfigStore; print(ConfigStore().value.get('port', 8787))" 2>/dev/null || echo 8787)"

echo "iPhone6 Dock instalado em $APP_DIR"
echo "Servidor: systemctl --user status iphone6-dock"
echo "Logs:     journalctl --user -u iphone6-dock -f"
echo "Config:   http://127.0.0.1:$PORT/config"
echo "No iPhone (mesmo Wi-Fi):"
ip -4 -o addr show scope global 2>/dev/null | awk '{print $4}' | cut -d/ -f1 | while read -r ip; do
  echo "  http://$ip:$PORT/"
done
