#!/usr/bin/env bash
set -e
rm -rf dist
mkdir -p dist
for f in index.html 404.html site.css site.js barra.css barra.js theme-init.js favicon.ico favicon.png _headers _redirects; do
  if [ -f "$f" ]; then cp "$f" dist/; fi
done
[ -d img ] && cp -r img dist/
[ -d fonts ] && cp -r fonts dist/
[ -d proyectos ] && cp -r proyectos dist/
[ -d fantasy ] && cp -r fantasy dist/
[ -d padel ] && cp -r padel dist/
[ -d ayudapadel ] && cp -r ayudapadel dist/
[ -d jasstrack ] && cp -r jasstrack dist/
[ -d trackeredu ] && cp -r trackeredu dist/
[ -d edudownloader ] && cp -r edudownloader dist/
[ -d privacidad ] && cp -r privacidad dist/
# La versión de cada CSS/JS (?v=) sale del contenido del archivo: no hay que subirla a mano.
node scripts/version-assets.mjs dist
echo "dist listo:"
find dist -type f | sed 's#^dist/##' | sort
