import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

if(process.platform!=='win32')throw Error('Use Windows x64 for this build.')
const run=(exe,args)=>execFileSync(exe,args,{stdio:'inherit',windowsHide:true})
const version='1.0.4402.50'
const expected='CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
mkdirSync('tmp',{recursive:true})
if(!existsSync('tmp/webview2.zip'))run('curl.exe',['--fail','-LsS',
  `https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${version}/microsoft.web.webview2.${version}.nupkg`,
  '-o','tmp/webview2.zip'])
if(createHash('sha256').update(readFileSync('tmp/webview2.zip')).digest('hex').toUpperCase()!==expected)
  throw Error('Unexpected WebView2 SDK checksum')
mkdirSync('tmp/webview2',{recursive:true})
run('tar.exe',['-xf','tmp/webview2.zip','-C','tmp/webview2'])
const dll='tmp/webview2/lib/net462/Microsoft.Web.WebView2'
const libraries=['Core','WinForms'].map(name=>dll+'.'+name+'.dll')
const loader='tmp/webview2/runtimes/win-x64/native/WebView2Loader.dll'
for(const name of ['LICENSE','NOTICE'])copyFileSync('tmp/webview2/'+name+'.txt','licenses/WebView2-'+name+'.txt')
run(join(process.env.WINDIR,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),[
  '/nologo','/target:winexe','/optimize+','/platform:x64','/out:tmp/Epure.exe','/win32manifest:windows/app.manifest',
  '/win32icon:windows/Epure.ico','/reference:System.Windows.Forms.dll','/reference:System.Drawing.dll',
  ...libraries.map(l=>'/reference:'+l),
  ...[...libraries,loader].map(l=>'/resource:'+l+','+l.split('/').pop()),
  '/resource:index.html,Epure.html','windows/Program.cs'
].map(v=>v.replace(/(?<!^)[/]/g,'\\')))
try {
  copyFileSync('tmp/Epure.exe','Epure.exe')
  console.log('Epure.exe · Windows x64')
} catch (err) {
  if(!['EBUSY','EPERM'].includes(err.code))throw err
  mkdirSync('output/windows',{recursive:true})
  copyFileSync('tmp/Epure.exe','output/windows/Epure.exe')
  console.log('The app is in use. Updated build saved in output/windows/Epure.exe')
}

