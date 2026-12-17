#!/usr/bin/env bash
# Downloads the controller photos the Controller Tester draws over, from Wikimedia Commons.
# All three are by Evan-Amos and in the public domain. Run from webcfg/ before building.
set -euo pipefail
cd "$(dirname "$0")/../static/tester"
ua="BlueRetroTC-webcfg/1.0 (https://github.com/mynameistc/BlueRetroTC)"
base="https://upload.wikimedia.org/wikipedia/commons/thumb"
fetch() {
	local out="$1" path="$2" name
	name="$(basename "$path")"
	if [ -s "$out" ]; then echo "have $out"; return; fi
	curl -fsSL -A "$ua" -o "$out" "$base/$path/960px-$name"
	echo "got $out"
}
fetch n64.jpg  "e/e9/Nintendo-64-Controller-Gray-Flat.jpg"
fetch dc.jpg   "8/8a/Sega-Dreamcast-Controller-FL.jpg"
fetch tg16.jpg "d/d3/NEC-TurboGrafx-16-Controller-FL.jpg"
