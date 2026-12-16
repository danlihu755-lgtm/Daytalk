import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const read=file=>readFileSync(file,'utf8');
const html=read('src/template.html'), thumb={};
for(const file of readdirSync('src/mini')){
 thumb['friends/'+file]='data:image/webp;base64,'+readFileSync('src/mini/'+file).toString('base64');
}
const scripts=[...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].filter(m=>!['lessons.js','lexicon.js'].includes(m[1])).map(m=>read('src/'+m[1])).join('\n;\n');
const css=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>read('src/'+m[1])).join('\n');
const mini='const mini='+JSON.stringify(thumb)+';\n';
const api=process.env.VITE_SUPABASE_URL, key=process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const override=api&&key&&/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(api)&&/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key);
if((api||key)&&!override)console.warn('Using bundled public Daytalk project settings.');
const foundation=['project','lessons','lexicon','sync','cloud'] .map(k=>k==='project'&&override?'const API='+JSON.stringify(api)+',publicKey='+JSON.stringify(key)+';':read('src/'+k+'.js')).join('\n;\n');
const code="(function(){'use strict';\n"+mini+foundation+"\nfunction launch(cloud){\n"+scripts+"\n"+read('src/profile.js')+"\n}\n})();";
new Function(code);
if(/<\/script/i.test(code))throw Error('cannot embed');
const mark='data:image/svg+xml;base64,'+readFileSync('dist/mark.svg').toString('base64');
const output=html.replaceAll('mark.svg',mark).replace(/<script defer src="([^"]+)"><\/script>/g,'').replace(/<link rel="stylesheet" href="([^"]+)">/g,'').replace('</head>',()=>'<style>'+css+'</style>\n</head>').replace('</body>',()=>'<script>'+code+'</script>\n</body>');
writeFileSync('dist/index.html',output);
