import {build} from 'esbuild'
import {readFileSync,writeFileSync,existsSync,copyFileSync} from 'node:fs'
import {photos} from '../src/task.ts'
const read=file=>readFileSync(file,'utf8')
const binary=file=>readFileSync(file,'base64')
const {version}=JSON.parse(read('package.json'))
const title='Epure '+version.split('.').slice(0,2).join('.')+(version.includes('-beta')?' Beta':'')
const assets={
  title,
  font:binary('assets/drawing.ttf'),
  wasm:binary('node_modules/manifold-3d/manifold.wasm'),
  photos:process.env.EPURE_PUBLIC==='1'?{}:Object.fromEntries(Object.values(photos).filter(existsSync).map(n=>[n,'data:image/jpeg;base64,'+binary(n)]))
}
const bundle=await build({
  bundle:true,platform:'browser',target:'es2022',format:'iife',write:false,minify:true,charset:'utf8',
  entryPoints:['src/app.ts'],external:['node:module','html2canvas','canvg','dompurify'],
  define:{'import.meta.url':'document.baseURI'},legalComments:'inline'
})
const script=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const fonts=['latin','cyrillic'].map((lang,i)=>
  `@font-face{font-family:Plex;src:url(data:font/woff2;base64,${binary('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-'+lang+'-400-normal.woff2')}) format('woff2');font-display:swap;unicode-range:${i?'U+0400-052F,U+2116':'U+0000-00FF,U+2000-206F,U+20AC,U+2191,U+2193,U+2212,U+FEFF'}}`
).join('\n')+`@font-face{font-family:OpenGOST;src:url(data:font/ttf;base64,${assets.font}) format('truetype')}`
copyFileSync('node_modules/@fontsource/ibm-plex-mono/LICENSE','licenses/IBM-Plex-Mono.txt')
const style=read('src/style.css')+read('src/catalog.css')
const html=`<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#000000">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'wasm-unsafe-eval'; font-src data:; base-uri 'none'; form-action 'none'">
<title>${title} — инженерная графика</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32'/%3E%3Cpath fill='none' stroke='white' stroke-width='1.7' d='M3 22L16 3 29 22 16 29ZM16 3V29'/%3E%3C/svg%3E">
<style>${fonts}${style}</style></head>
<body><main id="app"><noscript>Для построения чертежей включите JavaScript и откройте файл в браузере.</noscript></main>
<dialog id="modal"></dialog><div id="notice" role="status" hidden></div>
<input type="file" id="import" accept=".json,.epur,application/json" hidden>
<input type="file" id="photo" accept="image/jpeg,image/png,image/webp" hidden>
<script>const RES=${JSON.stringify(assets)};</script>
<script>${script}</script>
</body></html>`
writeFileSync('index.html',html)
console.log('index.html',Math.round(Buffer.byteLength(html)/1024)+' КБ')

