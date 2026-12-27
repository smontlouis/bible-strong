#!/bin/bash
# Lance le dev client Android de Bible Strong dans droidsim (apksim de l'Android CLI de Google),
# sur le Mac, sans émulateur. Essai : voir le rapport du 18 décembre 2026.
#
#   scripts/droidsim.sh start [--port 8095] [--apk <apk arm64>]   lance l'app et l'ouvre sur Metro
#   scripts/droidsim.sh stop                                       ferme l'app
#   scripts/droidsim.sh <commande droidsim> ...                    screenshot, input, ctl, logcat…
#
# Metro tourne normalement : yarn expo start --dev-client --port 8095
# L'APK doit être un build arm64 : ANDROID_PC_ARCHS=arm64-v8a android-pc build
#
# Contournements appliqués, faute de mieux dans la version 1.1.17205650 :
#   1. SoLoader cherche libdl.so, libc.so… sur le disque : des liens vers les bibliothèques
#      bionic de droidsim (.dylib), donnés par LD_LIBRARY_PATH.
#   2. --renderer software : le rendu GPU n'a pas été revalidé depuis les autres correctifs.
#   3. L'accueil du dev launcher plante dans NsdManager : l'app est ouverte directement sur
#      Metro par le lien exp+bible-strong://.
#   4. -Xint (Java interprété) : dans le code précompilé du framework, une référence null
#      fait planter le processus (SIGSEGV) au lieu de lever une NullPointerException.
#      L'interpréteur fait des vérifications explicites, comme un appareil. Démarrage 2 à 4 s
#      plus lent ; DROIDSIM_VM_OPTIONS= (vide) pour s'en passer.
#   5. Le module modules/droidsim-compat (dans l'APK, actif seulement dans droidsim) donne un
#      thread à Looper aux callbacks réseau de ConnectivityManager (Firestore, Glide, NetInfo).

set -euo pipefail

INSTANCE=bs
LOG="$HOME/.apksim/$INSTANCE-launch.log"

ds() { ANDROID_CLI_APKSIM=1 android --no-metrics apksim -- "$@"; }

fake_system_libs() {
  local pack bionic dir="$HOME/.apksim/bs-system-libs"
  pack=$(ls -d "$HOME"/.android/cli/packs/*/apksim 2>/dev/null | sort -V | tail -1)
  [ -n "$pack" ] || { echo "pack apksim absent : lance une fois \`ANDROID_CLI_APKSIM=1 android apksim -- --help\`" >&2; exit 1; }
  bionic="$pack/lib/apksim/host/lib64/droidsim/bionic"
  rm -rf "$dir" && mkdir -p "$dir"
  for lib in "$bionic"/*.dylib; do ln -s "$lib" "$dir/$(basename "$lib" .dylib).so"; done
  ln -s "$pack/lib/apksim/host/lib64/liblog.so" "$dir/liblog.so"
  echo "$dir"
}

cmd_start() {
  local port=8095 apk=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --port) port="$2"; shift 2 ;;
      --apk) apk="$2"; shift 2 ;;
      *) echo "option inconnue : $1" >&2; exit 2 ;;
    esac
  done
  [ -n "$apk" ] || apk=$(ls -t "$HOME"/Builds/bible-strong/bible-strong-dev-*-arm64-*.apk 2>/dev/null | head -1)
  [ -f "$apk" ] || { echo "aucun APK arm64 : ANDROID_PC_ARCHS=arm64-v8a android-pc build" >&2; exit 1; }
  curl -fsS "http://localhost:$port/status" >/dev/null 2>&1 \
    || echo "attention : pas de Metro sur le port $port (yarn expo start --dev-client --port $port)" >&2

  if ds ctl "$INSTANCE" ping >/dev/null 2>&1; then
    echo "droidsim tourne déjà ($INSTANCE)"
  else
    local libs fresh=(--fresh); libs=$(fake_system_libs)
    # Données vides à chaque lancement (comme les essais), sauf DROIDSIM_KEEP_DATA=1.
    [ -n "${DROIDSIM_KEEP_DATA:-}" ] && fresh=()
    DROIDSIM_VM_OPTIONS="${DROIDSIM_VM_OPTIONS--Xint}" \
      LD_LIBRARY_PATH="$libs" ANDROID_CLI_APKSIM=1 nohup android --no-metrics apksim -- \
      "$apk" --instance "$INSTANCE" --renderer software ${fresh[@]+"${fresh[@]}"} \
      ${DROIDSIM_ARGS:-} </dev/null >"$LOG" 2>&1 &
    for _ in $(seq 1 60); do
      ds ctl "$INSTANCE" ping >/dev/null 2>&1 && break
      grep -q 'DROIDSIM-RUN exit' "$LOG" && { tail -20 "$LOG"; exit 1; }
      sleep 1
    done
    # Laisse le dev launcher tomber sur son écran d'erreur avant de lui donner Metro.
    for _ in $(seq 1 20); do
      grep -q 'DevLauncherErrorActivity task=\|launched component=.*DevLauncherActivity' "$LOG" && break
      sleep 1
    done
    sleep 2
  fi
  ds am --instance "$INSTANCE" start -a android.intent.action.VIEW \
    -d "exp+bible-strong://expo-development-client/?url=http%3A%2F%2Flocalhost%3A$port"
  echo "app ouverte sur Metro :$port — log : $LOG"
}

case "${1:-}" in
  start) shift; cmd_start "$@" ;;
  stop) ds ctl "$INSTANCE" quit ;;
  ""|-h|--help) sed -n 2,25p "$0" ;;
  *) ds "$@" ;;
esac
