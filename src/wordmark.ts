
// Epure in Crimson, TheDraw, Color off.
// https://patorjk.com/software/taag/#p=display&f=Crimson&t=Epure&x=none&v=4&h=4&w=80&we=false&ft=thedraw
export const crimson=[
  '         ▄',
  '  ▄▄█▄▄ ▓▓█░▄▓▄    ▄▓      ▀░▄▄     ▄▄█▄▄',
  ' ▓█▀ ▀▓▓▒▒ ▀ ▀██  ▓▓▀   ▓   ▓▓▌▄▄  ▓█▀ ▀▓▓',
  '▐▒▌  ▄▒▀░░    ▐▓▌▐▒▌   ▐▓▌ ▐▒▒▀▄▓█▐▒▌  ▄▒▀',
  ' ▀░░▀   ██▌  ▄██ ▐░░▄ ▄▒▒  ░░▌ ▀░▀ ▀░░▀',
  '  ▀█▄  ▄▐██ █░▀   ▀█░█░▀  ▀██       ▀█▄  ▄',
  '     ▀▀  ██▄         ▀       ▀         ▀▀',
  '          ██▌'
]

// Draw the block characters in equal 8 × 16 cells. No font fallback or gaps
// between the half-blocks when the operating system changes display scaling.
function renderMark(){
  const paths:Record<string,string>={'█':'','░':'','▒':'','▓':''}
  crimson.forEach((line,row)=>[...line].forEach((c,col)=>{
    if(c===' ')return
    const x=col*8+(c==='▐'?4:0),y=row*16+(c==='▄'?8:0)
    const w=c==='▐'||c==='▌'?4:8,h=c==='▀'||c==='▄'?8:16
    paths[c in paths?c:'█']+=`M${x} ${y}h${w}v${h}h-${w}Z`
  }))
  return `<svg viewBox="0 8 336 120" class="wordmark" xmlns="http://www.w3.org/2000/svg" fill="currentColor" role="img" aria-label="Epure">
    <title>Epure</title>
    <desc>${crimson.join('\n')}</desc>
    <defs>${['M0 0h2v2H0z','M0 0h2v2H0zM2 2h2v2H2z','M0 0h4v2H2v2H0z'].map((d,i)=>
      `<pattern id="ink${i}" width="4" height="4" patternUnits="userSpaceOnUse"><path d="${d}"/></pattern>`).join('')}</defs>
    ${Object.entries(paths).map(([,d],i)=>`<path fill="${i?'url(#ink'+(i-1)+')':'currentColor'}" d="${d}"/>`).join('')}
  </svg>`
}
export const wordmark=renderMark()
