// Only learning data is persisted. User speech, microphone data and messages never go into this object.
const list = a=>Array.isArray(a)?a:[];
const unique = a=>[...new Set(a)];
const equal = (a,b)=>JSON.stringify(a)===JSON.stringify(b);
const localDate=()=>{const d=new Date();return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const dateOK=s=>typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const idx=(n,arr)=>Number.isInteger(n)&&n>=0&&n<arr.length;
function normalize(raw={}){
 const legacy=raw?.progress?.length===7;
 const progress=lessons.map((l,j)=>{
   const a=raw?.progress?.[j]||{};
   const map=i=>legacy&&j<7?l.migration?.[i]??i:i;
   let pos=Number.isFinite(a.pos)?Math.min(Math.max(0,a.pos),l.dur):0;
   if(legacy&&pos&&l.oldTimes)pos=l.starts[map(Math.max(0,l.oldTimes.findLastIndex(x=>x<=pos)))]||0;
   const answers=list(a.answers).slice(0,l.quiz.length).map((n,i)=>idx(n,l.quiz[i].options)?n:null);
   const q=legacy&&a.summary?Math.min(l.quiz.length-1,3):idx(a.q,l.quiz)?a.q:0;
   return {pos,heard:!!a.heard,started:!!a.started,q,answers,summary:!!a.summary&&!legacy,
    spoken:unique(list(a.spoken).map(map).filter(i=>idx(i,l.lines))),line:a.line===-1?-1:idx(map(a.line),l.lines)?map(a.line):l.key[0],
    tab:['quiz','text','speak','talk'].includes(a.tab)?a.tab:'quiz',done:!!a.done}
 });
 const pairs=(keys,field)=>unique(list(keys).filter(k=>typeof k==='string'&&/^\d+-\d+$/.test(k)).flatMap(k=>{
  let [j,i]=k.split('-').map(Number);
  if(legacy&&field==='lines')i=lessons[j]?.migration?.[i]??i;
  return idx(j,lessons)&&idx(i,lessons[j][field])?[j+'-'+i]:[];
 }));
 const words=new Map();
 for(const a of list(raw?.words))if(a&&typeof a.w==='string'&&Object.hasOwn(vocab,a.w)&&idx(a.j,lessons)&&idx(a.i,lessons[a.j].lines))
  words.set(a.w,{w:a.w,j:a.j,i:a.i,mastered:!!a.mastered});
 return {day:idx(raw?.day,lessons)?raw.day:0,speed:[.65,.8,.9,1,1.1,1.25,1.5].includes(raw?.speed)?raw.speed:1,progress,
  dates:unique(list(raw?.dates).filter(dateOK)),stars:pairs(raw?.stars,'lines'),mistakes:pairs(raw?.mistakes,'quiz'),
  start:dateOK(raw?.start)?raw.start:localDate(),hour:typeof raw?.hour==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.hour)?raw.hour:'20:30',
  words:[...words.values()],chats:unique(list(raw?.chats).filter(j=>idx(j,lessons)))};
}
// Reapply only changes made on this device, including deliberate removals.
function mergeChanges(base,mine,remote){
 const out=structuredClone(remote);
 for(const k of ['speed','day','start','hour'])if(mine[k]!==base[k])out[k]=mine[k];
 function combine(before,after,current){
  const old=new Set(before),now=new Set(after);
  return unique([...after.filter(x=>!old.has(x)),...current.filter(x=>!old.has(x)||now.has(x))]);
 }
 for(const k of ['dates','stars','mistakes','chats'])out[k]=combine(base[k],mine[k],remote[k]);
 const words=s=>new Map(s.words.map(v=>[v.w,v]));
 const b=words(base),m=words(mine),r=words(remote);
 out.words=combine([...b.keys()],[...m.keys()],[...r.keys()]).map(k=>equal(m.get(k),b.get(k))?r.get(k):m.get(k));
 mine.progress.forEach((p,j)=>{
  const a=base.progress[j],t=out.progress[j];
  for(const k of Object.keys(p))if(!equal(p[k],a[k])){
    if(k==='spoken')t.spoken=unique([...t.spoken,...p.spoken]);
    else if(['done','heard','started'].includes(k))t[k]=t[k]||p[k];
    else if(k==='answers'&&p.answers.length>=a.answers.length)p.answers.forEach((v,i)=>{if(v!==a.answers[i])t.answers[i]=v});
    else t[k]=p[k];
  }
 });
 return normalize(out);
}
function details(s,base){
 const word_details=Object.fromEntries(s.words.filter(v=>!base.words.some(z=>z.w===v.w)).map(({w,i,j})=>[w,[vocab[w][0],vocab[w][1],lessons[j].lines[i][0]]]));
 const question_details=Object.fromEntries(s.mistakes.filter(id=>!base.mistakes.includes(id)).map(id=>{
   const [j,i]=id.split('-').map(Number),q=lessons[j].quiz[i];return [id,[q.en,q.options[s.progress[j].answers[i]]||null,q.options[q.ans]]];
 }));
 return {word_details,question_details};
}
