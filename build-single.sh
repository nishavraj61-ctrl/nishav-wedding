#!/usr/bin/env bash
# Builds ONE html file (phone demo): the Tracker with the invitation site carried inside it.
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"; W="$ROOT/.single"
rm -rf "$W"; mkdir -p "$W/tools"
for d in wedding-invite wedding-tracker; do mkdir "$W/$d"; (cd "$ROOT/$d" && tar cf - --exclude=node_modules --exclude=dist --exclude=.env .) | tar xf - -C "$W/$d"; ln -s "$ROOT/$d/node_modules" "$W/$d/node_modules"; done
(cd "$W/tools" && npm init -y >/dev/null && npm i vite-plugin-singlefile --silent)
for d in wedding-invite wedding-tracker; do python3 - "$W" "$d" <<'PY'
import sys
W,d=sys.argv[1:]; p=f'{W}/{d}/vite.config.ts'; s=open(p).read()
s=s.replace("import { defineConfig }",f"import {{ viteSingleFile }} from '{W}/tools/node_modules/vite-plugin-singlefile/dist/esm/index.js'\nimport {{ defineConfig }}",1).replace("plugins: [","plugins: [viteSingleFile(), ",1)
open(p,'w').write(s)
PY
done
(cd "$W/wedding-invite" && npx vite build --base=./ --outDir "$W/inv-out" --emptyOutDir >/dev/null)
(cd "$W/wedding-tracker" && npx vite build --base=./ --outDir "$W/trk-out" --emptyOutDir >/dev/null)
python3 - "$W" "$ROOT" <<'PY'
import json,sys
W,R=sys.argv[1:]
inv=open(f'{W}/inv-out/index.html',encoding='utf-8').read(); t=open(f'{W}/trk-out/index.html',encoding='utf-8').read()
j=json.dumps(inv).replace('</','<\\/').replace('\u2028','\\u2028').replace('\u2029','\\u2029')
t=t.replace('<head>','<head><script>window.__INVITE_HTML__='+j+';</script>',1)
open(f'{R}/NISHAV-WEDDING-DEMO.html','w',encoding='utf-8').write(t)
PY
echo "OK -> $ROOT/NISHAV-WEDDING-DEMO.html"
