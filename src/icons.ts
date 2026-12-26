const icons:Record<string,string>={
 printer:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
 book:'M3 4h5l4 2 4-2h5v15h-5l-4 2-4-2H3zM12 6v15',
 arrow:'M4 12h16M13 5l7 7-7 7',launch:'M5 19 19 5M6 5h13v13',
 back:'M20 12H4m7-7-7 7 7 7',prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',
 handles:'M3 4h5v5H3z M16 3h5v5h-5z M10 16h5v5h-5z M8 6l8-1 M6 9l5 7 M18 8l-4 8',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M8 13h8m-8 4h5',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',open:'M3 6h7l2 3h9v10H3zM12 17V2m-4 4 4-4 4 4',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M7 8h10v8H7z',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',shrink:'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6',
 draw:'M3 4h18v16H3z M7 16h9L7 8zM16 8h2v2',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
 camera:'M3 5h18v14H3zM4 17l5-6 4 5 3-3 4 4M15 9a1 1 0 1 0 .01 0',
 help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
 layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 undo:'M4 10h10a6 6 0 0 1 0 12M10 4l-6 6 6 6',redo:'M20 10H10a6 6 0 0 0 0 12m4-18 6 6-6 6',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',x:'M5 5l14 14M5 19 19 5',
 check:'m4 12 5 5L20 6',ruler:'M2 16 16 2l6 6L8 22zM6 12l3 3m0-6 2 2m1-5 3 3m0-6 2 2',
 settings:'M3 7h4m5 0h9M7 4h5v6H7zM3 17h9m5 0h4m-9-3h5v6h-5z',save:'M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-8h10v8',
 split:'M2 5h20v14H2zM12 5v14',cross:'M12 1v7m0 8v7M1 12h7m0 0h8m0 0h7M12 5a7 7 0 1 0 .01 0'
}
export function icon(name:string,size=18){
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`
}

