const icons={
 head:'<path d="M3 15v-3a9 9 0 0 1 18 0v3M5 13h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H6a3 3 0 0 1-3-3v-3a2 2 0 0 1 2-2Zm14 0h-2a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h1a3 3 0 0 0 3-3v-3a2 2 0 0 0-2-2Z"/>',
 book:'<path d="M12 6c-2.5-2-7-2.5-10-1.5v14c3-1 7-.5 10 1.5 3-2 7-2.5 10-1.5v-14C19 3.5 14.5 4 12 6Zm0 0v14"/>',
 notes:'<rect x="5" y="3" width="15" height="18" rx="2.3"/><path d="M3 7h4m-4 5h4m-4 5h4m4-9h5m-5 4h3"/>',
 flag:'<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4-7 4Z"/>',
 saved:'<path fill="currentColor" d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4-7 4Z"/>',
 fire:'<path stroke="none" fill="#149e97" d="M12 1c.2 5.7-5.9 6.8-4.9 12-1.8-1-2.3-3.6-2.3-3.6C-.5 19 7.4 23 12 23c5.4 0 9-4 9-9.2 0-3-1.8-6.7-5.4-9 .7 2-.1 3.5-.7 4C15.5 5.5 14 2.9 12 1Z"/><path stroke="none" fill="#96f5d5" d="M12.8 12c.7 3.5 3.4 4.5 3.2 7-.1 2.4-2 4-4.2 4-3 0-4.5-2.5-3.7-5.5.4.9.9 1.2 1.5 1.4-.7-3.1 1.8-3.6 3.2-6.9"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5.4 2 2 4-4"/>',
 time:'<circle cx="12" cy="12" r="9.1"/><path d="M12 6.8v5.5l3.7 2.1"/>',
 level:'<path d="M4 19v-4M10 19V9m6 10V4" stroke-width="3.1"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 right:'<path d="m9 6 6 6-6 6"/>',
 left:'<path d="m15 6-6 6 6 6"/>',
 play:'<path fill="currentColor" stroke-width="1.3" d="M6 4.3c0-1.3 1-1.7 2-1.1l12.2 7.5c1.1.7 1.1 1.9 0 2.6L8 20.8c-1 .6-2 .1-2-1.1Z"/>',
 pause:'<path stroke-width="4.6" d="M7.5 5v14m9-14v14"/>',
 stop:'<rect fill="currentColor" x="5" y="5" width="14" height="14" rx="2"/>',
 prev:'<path fill="currentColor" d="M19 5v14c0 .9-.7 1.4-1.6.8L7 12.9c-.7-.5-.7-1.3 0-1.8l10.4-6.9C18.3 3.6 19 4.1 19 5Z"/><path d="M4.5 4.5v15" stroke-width="2.65"/>',
 next:'<path fill="currentColor" d="M5 5v14c0 .9.7 1.4 1.6.8L17 12.9c.7-.5.7-1.3 0-1.8L6.6 4.2C5.7 3.6 5 4.1 5 5Z"/><path d="M19.5 4.5v15" stroke-width="2.65"/>',
 repeat:'<path d="M16 2.5 19 5.5 16 8.5M19 5.5H7A4 4 0 0 0 3 9.5V13m5 8.5-3-3 3-3m-3 3h12a4 4 0 0 0 4-4V11M10.8 11.1 12.5 10v4" />',
 quiz:'<path d="M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M8.7 13.4l2.3 2.2 4.5-4.5"/><rect x="8" y="2.4" width="8" height="5" rx="1.7"/>',
 mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>',
 wave:'<path d="M3 10v4m4.5-8v12M12 3v18m4.5-13v8m4.5-6v4" stroke-width="2.4"/>',
 check:'<path d="m4.5 12.5 5 5L20 7" stroke-width="2.5"/>',
 close:'<path d="M6 6l12 12M6 18 18 6"/>',
 speaker:'<path d="m12 4-6 5H3v6h3l6 5ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 bulb:'<path d="M9 18c0-3-4-4.5-4-9a7 7 0 0 1 14 0c0 4.5-4 6-4 9Zm1 3h4M9 9q.5-2.5 3-3"/>',
 refresh:'<path d="M20 11a8 8 0 1 0-1.5 6M20 5v6h-6"/>',
 menu:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2"/>',
 pen:'<path d="m3 21 4.5-1 13-13q1-1 0-2l-2-2q-1-1-2 0l-13 13Zm11-15 4 4M4 16l4 4m5 1h8"/>'
};
function icon(name,size=20){return '<svg class="ico i-'+name+'" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'}

icons.chat='<path d="M21.5 11.5a9.5 8.5 0 0 1-9.5 8.5c-1.4 0-2.8-.2-4-.7l-5 1.5 1.5-4.7a8 8 0 0 1-2-4.6A9.5 8.5 0 0 1 12 3a9.5 8.5 0 0 1 9.5 8.5Z"/><path d="M8 11.5h.2m3.8 0h.2m3.8 0h.2" stroke-width="2.6"/>';
function thumb(j){return '<span class="thumb t'+j%5+'"><img src="'+mini[lessons[j].art]+'" alt=""></span>'}

document.addEventListener('error',e=>{
 if(e.target instanceof HTMLImageElement){
   const file=e.target.getAttribute('src');
   if(Object.hasOwn(mini,file))e.target.src=mini[file];
 }
},true);
