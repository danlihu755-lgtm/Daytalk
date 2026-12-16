'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const main=$('#main'),player=$('#player'),clip=$('#clip'),modal=$('#dialog');
let state=cloud.start;
let d=state.day,p=state.progress[d],lesson=lessons[d],page,loop=false,loopIndex=0,playingKey='',mode='',reviewing={},filter='all',toastId,showZh=true,recording=null,mediaStream=null,requestId=0,recordTimer,recordUrl='',recordKey='',requesting=false,recordAt,calMonth=new Date(),seekWanted=0;
const dayLabel=j=>'Day '+String(j+1).padStart(2,'0');
const timeLabel=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const key=(a,b)=>a+'-'+b;

const has=(a,k)=>a.includes(k);
function swap(list,k){if(has(list,k))list.splice(list.indexOf(k),1);else list.push(k)}
const icobtn=(action,ic,t,b='',extra='')=>'<button type="button" data-act="'+action+'" class="iconbtn '+b+'" title="'+t+'" aria-label="'+t+'" '+extra+'>'+icon(ic,20)+'</button>';
function msg(message){let el=$('#toast');el.textContent=message;el.classList.add('on');clearTimeout(toastId);toastId=setTimeout(()=>el.classList.remove('on'),2700)}
function save(){cloud.changed(state,player.paused)}
const dateKey=(v=new Date())=>[v.getFullYear(),String(v.getMonth()+1).padStart(2,'0'),String(v.getDate()).padStart(2,'0')].join('-');
function streak(){
 let dt=new Date(),n=0;
 if(!has(state.dates,dateKey(dt)))dt.setDate(dt.getDate()-1);
 while(has(state.dates,dateKey(dt))){n++;dt.setDate(dt.getDate()-1)}
 return n;
}
const doneCount=()=>state.progress.filter(u=>u.done).length;
function header(){
 $('#nav').innerHTML=[['practice','head','今日练习'],['words','book','生词本'],['errors','notes','错题本'],['phrases','flag','表达库']].map(([id,ic,title])=>'<a href="#'+id+'" '+(page===id?'aria-current="page"':'')+'>'+icon(ic,19)+title+'</a>').join('');
 const today=has(state.dates,dateKey());
 $('#account').innerHTML='<button class="flame" data-act="stats" aria-label="连续打卡 '+streak()+' 天，查看学习记录">'+icon('fire',22)+'<span>连续 </span>'+streak()+' 天</button><button class="checkin '+(today?'checked':'')+'" data-act="'+(today?'stats':'checkin')+'">'+icon(today?'check':'calendar',17)+(today?'已打卡':'每日打卡')+'</button><button data-act="profile" class="avatar" aria-label="账户与云同步" title="'+esc(cloud.username+' · '+cloud.display)+'"><img alt="" src="'+mini["friends/8.webp"]+'" ></button>';
}
function checkin(auto=false){
 if(!has(state.dates,dateKey()))state.dates.push(dateKey());
 save();header();if(!auto){calMonth=new Date();statistics('今天已打卡');}
}
function statistics(title='学习记录'){
 const y=calMonth.getFullYear(),m=calMonth.getMonth(),offset=(new Date(y,m,1).getDay()+6)%7;
 const days=new Date(y,m+1,0).getDate(),isNow=(y===new Date().getFullYear()&&m===new Date().getMonth());
 modal.innerHTML='<div class="row apart"><h2 id="modalTitle">'+title+'</h2>'+icobtn('close','close','关闭')+'</div><div class="stats">'+[['连续打卡',streak(),'天'],['累计打卡',state.dates.length,'天'],['完成课程',doneCount(),' / '+lessons.length]].map(([a,b,c])=>'<div><b>'+b+'</b> '+c+'<small>'+a+'</small></div>').join('')+'</div><div class="row apart month">'+icobtn('month-','left','上个月')+'<strong>'+y+' 年 '+(m+1)+' 月</strong>'+icobtn('month+','right','下个月','',isNow?'disabled':'')+'</div><div class="calendar">'+Array.from('一二三四五六日',a=>'<small>'+a+'</small>').join('')+'<span></span>'.repeat(offset)+Array.from({length:days},(_,i)=>{
 const val=dateKey(new Date(y,m,i+1));return '<span class="'+(has(state.dates,val)?'marked ':'')+(val===dateKey()?'today':'')+'">'+(i+1)+'</span>'
 }).join('')+'</div><p class="muted">答完当课所有听力题并跟读 3 个重点句，即可完成本课并自动打卡。每天只记一次。进度、收藏和打卡会同步到你的账户。</p>'+(!has(state.dates,dateKey())?'<button class="btn full" data-act="checkin">今日打卡</button>':'');
 if(!modal.open)modal.showModal();
}

function setDay(j,tab,ln){
 stopEverything();modal.close();loop=false;showZh=true;state.day=d=j;week=Math.floor(j/7);p=state.progress[d];lesson=lessons[d];
 if(tab)p.tab=tab;if(ln!=null)p.line=ln;
 save();if(page!=='practice')location.hash='practice';else{practice();window.scrollTo({top:0,behavior:'instant'})}
}
const rates=[0.65,0.8,0.9,1,1.1,1.25,1.5];
const speedName=n=>(n===1?'1.0':n)+'×';
function speeds(){return '<div class="speed-wrap"><button class="speed" aria-label="播放速度 '+speedName(state.speed)+'" data-act="speeds" aria-expanded="false">'+speedName(state.speed)+icon('down',16)+'</button><div class="speed-menu" hidden>'+rates.map(v=>'<button data-act="rate" data-id="'+v+'" '+(state.speed===v?'class="orange"':'')+'>'+speedName(v)+'</button>').join('')+'</div></div>'}
// Some private media responses lack byte ranges. A local Blob gives all
// playback elements a seekable timeline, including the first request.
const mediaFiles=new Map();
let mainFile,mainLoad=0,clipJob=0;
function audioFile(path){
 if(path.startsWith('blob:'))return Promise.resolve(path);
 if(mediaFiles.has(path))return mediaFiles.get(path);
 const request=(async()=>{
  for(let attempt=0;attempt<2;attempt++){
   try{
    const res=await fetch(path,{credentials:'same-origin',cache:attempt?'reload':'default'});
    if(!res.ok||res.headers.get('content-type')?.includes('html'))throw Error('Missing audio');
    const b=await res.blob();
    if(b.size<2000)throw Error('Incomplete audio');
    return URL.createObjectURL(new Blob([b],{type:'audio/mpeg'}));
   }catch(err){if(attempt)throw err}
  }
 })();
 mediaFiles.set(path,request);
 request.catch(()=>{if(mediaFiles.get(path)===request)mediaFiles.delete(path)});
 return request;
}
function loadMain(){
 const seq=++mainLoad;
 player.removeAttribute('src');player.load();
 mainFile=audioFile('tracks/'+(d+1)+'.mp3').then(url=>{
   if(mainLoad!==seq)return false;
   player.src=url;player.playbackRate=state.speed;player.load();return true
 }).catch(()=>{if(mainLoad===seq)mainFile=null;return false});
}
function practice(){
 main.innerHTML='<div class="learn"><section class="lesson">'+
 '<button data-act="mobilePlan" class="mobileJump">'+icon('menu') +lessons.length+' 天计划 · '+dayLabel(d)+' · '+dateShort(d)+' · '+state.hour+icon('down',16)+'</button>'+
 '<div class="card hero-player"><div class="hero h'+d+'"><div class="title"><div class="eyebrow">'+dayLabel(d)+' <span>'+dateShort(d)+'</span></div><h1>'+lesson.title+'</h1><div class="subtitle" lang="en">'+lesson.en+'</div><div class="meta">'+icon('level',17)+'B1 中级 <i></i>'+icon('time',17)+''+state.hour+' – '+endTime()+'</div></div><div class="illustration"><img alt="" src="'+lesson.art+'" fetchpriority="high"></div></div>'+
 '<div class="player"><div class="timeline"><time id="at">0:00</time><div class="scrub"><div class="bars">'+lesson.wave.map(a=>'<i style="height:'+Math.max(7,Math.round(a*.97))+'%"></i>').join('')+'</div><input id="seek" aria-label="音频进度" type="range" min="0" max="'+lesson.dur+'" value="0" step=".01"></div><time>'+timeLabel(lesson.dur)+'</time></div>'+
 '<div class="controlRow">'+speeds()+'<div class="transport">'+icobtn('prev','prev','上一句')+'<button data-act="play" id="play" class="play" aria-label="播放整段对话">'+icon('play',29)+'</button>'+icobtn('next','next','下一句')+'</div><button class="loop" title="单句循环" aria-label="单句循环" data-act="loop" aria-pressed="'+loop+'">'+icon('repeat',21)+'<span>单句循环</span></button></div></div></div>'+
 '<section class="card activities"><div class="tabs" role="group" aria-label="练习环节"></div><div id="activity"></div></section>'+
 '<div id="endLesson"></div></section><aside id="plan" class="card">'+plan()+'</aside></div>';
 seekWanted=Math.min(lesson.dur,p.pos||0);
 loadMain();
 updateTimeline(seekWanted);
 $('#seek').oninput=e=>{stopClip();seek(+e.target.value);loopIndex=currentLine(+e.target.value)};
 activity();

}
function activity(){
 if(page!=='practice')return;
 $('.tabs').innerHTML=[['quiz','quiz','听力理解'],['text','book','原文解析'],['speak','mic','跟读练习'],['talk','chat','语音对话']].map(([id,ic,t])=>'<button data-act="tab" data-id="'+id+'" aria-pressed="'+(p.tab===id)+'">'+icon(ic,20)+t+'</button>').join('');
 $('#activity').innerHTML=p.tab==='quiz'?quizView():p.tab==='text'?transcript():p.tab==='talk'?talkView():shadow();
 $('#endLesson').innerHTML=p.done?'<div class="complete row apart"><span>'+icon('check')+' 本课已完成</span><button class="btn" data-act="'+(doneCount()===lessons.length?'stats':'continue')+'">'+(doneCount()===lessons.length?'查看学习记录':'继续下一课')+'</button></div>':'';
 paintClip();paintStar();highlightLine();
 save();
}
function changeTab(t){stopRec();stopClip();if(t==='speak'||t==='talk')player.pause();p.tab=t;activity()}
function listenButton(j,i,label='重听原句',kind='link'){
 const id=key(j,i);
 return '<button class="listen '+kind+'" data-act="clip" data-id="'+id+'" aria-label="'+(label||'播放第 '+(i+1)+' 句')+'"><span>'+icon('speaker',18)+'</span>'+label+'</button>';
}
function star(j,i){return '<button data-act="star" data-id="'+key(j,i)+'" class="iconbtn star"></button>'}
function paintStar(){$$('[data-act="star"]').forEach(el=>{let added=has(state.stars,el.dataset.id);el.setAttribute('aria-pressed',added);el.title=added?'取消收藏':'收藏表达';el.setAttribute('aria-label',el.title);el.innerHTML=icon(added?'saved':'flag',18)})}
function paintClip(){
 $$('.listen').forEach(el=>{const on=el.dataset.id===playingKey&&!clip.paused;el.classList.toggle('playing',on);el.querySelector('span').innerHTML=icon(on?'pause':'speaker',18);el.setAttribute('aria-pressed',on)})
 const rec=$('#mine');if(rec)rec.innerHTML=icon(playingKey==='mine'&&!clip.paused?'stop':'play',15)+'回听录音'
}
function question(j,i,isReview=false){
 const q=lessons[j].quiz[i],id=key(j,i),choice=isReview?reviewing[id]:p.answers[i],answered=Number.isInteger(choice);
 const correct=choice===q.ans;
 return '<div class="question"><div class="row apart">'+(isReview?'<span class="muted">'+dayLabel(j)+' · '+lessons[j].title+'</span>':'<span class="muted">第 '+(i+1)+' 题 / '+lesson.quiz.length+'</span>')+(isReview?'<button class="link" data-act="reviewPlay" data-id="'+j+'">'+icon('head',17)+'重听对话</button>':'<button class="link" id="replay" data-act="replay">'+(player.paused?icon('refresh',16)+'重听对话':icon('pause',16)+'暂停播放')+'</button>')+'</div><h3 lang="en">'+q.en+'</h3><details class="help" '+(answered?'open':'')+'><summary>中文提示 '+icon('down',15)+'</summary><p>'+q.zh+'</p></details><div class="options">'+q.options.map((o,k)=>'<button lang="en" data-act="'+(isReview?'retryAnswer':'answer')+'" data-id="'+id+'-'+k+'" class="option '+(answered?(k===q.ans?'ok':k===choice?'wrong':''):'')+'" '+(answered?'disabled':'')+'><i>'+'ABC'[k]+'</i>'+o+(answered&&k===q.ans?icon('check'):answered&&k===choice?icon('close'):'')+'</button>').join('')+'</div>'+
 (answered?'<div class="feedback '+(correct?'correct':'')+'"><b>'+(correct?'答对了！':isReview?'再听一次，留意这句。':'已收入错题本')+'</b><p>'+q.why+'</p>'+listenButton(j,q.ref)+'</div>':'')+
 (isReview?'<div class="actions">'+(answered?'<button class="btn outline" data-act="retry" data-id="'+id+'">再答一次</button>':'')+'<button class="btn subtle" data-act="removeMistake" data-id="'+id+'">'+(correct?'已掌握，移出错题本':'移出错题本')+'</button></div>':answered?'<div class="actions"><button class="btn" data-act="nextQ">'+(i===lesson.quiz.length-1?'查看结果':'下一题')+'</button></div>':'')+'</div>';
}
function quizView(){
 if(!p.started)return '<div class="intro"><div class="intro-pic"><img alt="" src="'+mini["friends/8.webp"]+'" ></div><div><h2>'+(p.heard?'听完了，来试试吧！':'先听对话，再来答题')+'</h2><p>共 '+lesson.quiz.length+' 道题，答错会自动加入错题本。</p></div><button class="btn start" data-act="start">开始答题</button></div>';
 if(!p.summary)return question(d,p.q);
 const score=p.answers.filter((x,i)=>lesson.quiz[i].ans===x).length;
 return '<div class="result"><div class="row apart"><h2>听力理解完成</h2><b>'+score+' / '+lesson.quiz.length+' 答对</b></div><p>'+(score===lesson.quiz.length?'全对！接下来把对话里的常用表达说出口。':'错题已自动保存。听听原句，再试着跟读。')+'</p>'+lesson.quiz.map((q,i)=>'<div class="summaryline"><span class="'+(q.ans===p.answers[i]?'green':'orange')+'">'+icon(q.ans===p.answers[i]?'check':'close',16)+'</span><span>'+q.en+'</span>'+listenButton(d,q.ref,'','iconbtn')+'</div>').join('')+'<div class="actions"><button class="link" data-act="again">重做题目</button><button class="btn outline" data-act="tab" data-id="text">原文解析</button><button class="btn" data-act="tab" data-id="speak">开始跟读</button></div></div>'
}
function answer(j,i,k,review){
 const id=key(j,i),q=lessons[j].quiz[i];
 if(review){reviewing[id]=k;refreshError(id);return}
 if(Number.isInteger(p.answers[i]))return;
 p.answers[i]=k;
 if(k!==q.ans&&!has(state.mistakes,id))state.mistakes.unshift(id);
 activity();showRelevant('.feedback')
}
function showRelevant(sel){const el=$(sel);if(el&&el.getBoundingClientRect().bottom>innerHeight-10)el.scrollIntoView({block:'nearest',behavior:'smooth'})}
function focusPanel(){const el=$('.activities');if(el&&(el.getBoundingClientRect().top>innerHeight*.42||el.getBoundingClientRect().top<0))el.scrollIntoView({block:'start',behavior:'instant'})}
function validateDone(){
 if(p.done||!p.summary||!lesson.key.every(i=>has(p.spoken,i)))return;
 p.done=true;checkin(true);$('#plan').innerHTML=plan();msg('本课已完成，今天已打卡！')
}
function transcript(){
 return '<div class="script"><div class="row apart readBar"><span class="muted">点词查义 · '+lesson.lines.length+' 句</span><button class="link" id="readAlong" data-act="playText">'+icon(player.paused?'play':'pause',15)+(player.paused?'播放全文':'暂停全文')+'</button><button class="link" data-act="toggleZh">'+(showZh?'隐藏中文':'显示中文')+'</button></div>'+lesson.lines.map(([en,zh,note],i)=>'<div class="line" data-line="'+i+'">'+listenButton(d,i,'','iconbtn')+'<div><small>'+lesson.people[i%2]+' · '+timeLabel(lesson.starts[i])+'</small><strong lang="en">'+clickWords(en,d,i)+'</strong>'+(showZh?'<p>'+zh+'</p>':'')+'<div class="minirow">'+(note?'<details class="help"><summary>表达解析 '+icon('down',15)+'</summary><p>'+note+'</p></details>':'')+'<button class="link" data-act="practiceLine" data-id="'+i+'">跟读</button></div></div>'+star(d,i)+'</div>').join('')+'<div class="actions"><button class="btn" data-act="tab" data-id="speak">跟读练习</button></div></div>'
}
const spokenCount=()=>lesson.key.filter(i=>has(p.spoken,i)).length;
function shadow(){
 let i=p.line;const ids=[...lesson.key,...lesson.lines.map((l,index)=>index).filter(v=>!has(lesson.key,v))],pos=ids.indexOf(i);
 const k=lesson.key.indexOf(i),freestyle=i<0;
 return '<div class="shadow"><div class="row apart"><span class="muted">重点跟读 '+spokenCount()+' / 3</span><select aria-label="选择跟读句子" id="chooseLine">'+ids.map((a,b)=>'<option value="'+a+'" '+(i===a?'selected':'')+'>'+(has(p.spoken,a)?'✓ ':'')+(b<3?'重点句 '+(b+1):'原文第 '+(a+1)+' 句')+'</option>').join('')+'<option value="-1" '+(freestyle?'selected':'')+'>自由接话</option></select></div>'+
 (freestyle?'<h3>轮到你开口了</h3><p>'+lesson.prompt+'</p><details class="help"><summary>看看参考回答 '+icon('down',16)+'</summary><p lang="en">'+lesson.example+'</p></details>':'<div class="row apart shadowTitle"><h3 lang="en">'+clickWords(lesson.lines[i][0],d,i)+'</h3>'+star(d,i)+'</div><p>'+lesson.lines[i][1]+'</p><div class="tip">'+icon('bulb',19)+'<span>'+(lesson.lines[i][2]||'听一遍原句，模仿说话人的停顿和语调。')+'</span></div>')+
 '<div class="recordrow">'+(freestyle?'':listenButton(d,i,'听原句','btn outline'))+'<button class="btn" data-act="record" id="record">'+icon('mic',18)+'开始录音</button><button class="link" data-act="mine" id="mine" '+(recordKey===key(d,i)&&recordUrl?'':'disabled')+'>'+icon('play',15)+'回听录音</button></div><p id="recInfo" class="muted">'+(freestyle?'尝试不看提示，用自己的方式接话。':'听一句，模仿重音和停顿，再回听对比。')+'录音仅在本页暂存。</p><div class="actions">'+(pos>0||freestyle?'<button class="link" data-act="practiceLine" data-id="'+(freestyle?lesson.key[2]:ids[pos-1])+'">上一句</button>':'')+(freestyle?'<button class="btn outline" data-act="backQuiz">'+(p.summary?'查看听力结果':'去答题')+'</button>':'<button class="btn outline" data-act="practiceLine" data-id="-1">自由接话</button><button class="btn dark" data-act="spoken">'+(has(p.spoken,i)?'下一句':'已跟读'+(k===2?'':'，下一句'))+'</button>')+'</div></div>'
}
function setLine(i){stopRec();stopClip();player.pause();p.line=i;p.tab='speak';activity();focusPanel()}
function markSpoken(){
 const i=p.line;if(i<0)return;
 if(!has(p.spoken,i))p.spoken.push(i);
 const n=lesson.key.indexOf(i);
 validateDone();
 if(n>=0&&spokenCount()===3)setLine(lesson.key[n+1]??-1);
 else if(n>=0)setLine(lesson.key.find((a,b)=>b>n&&!has(p.spoken,a))??lesson.key.find(a=>!has(p.spoken,a))??-1);
 else setLine(lesson.lines.findIndex((_,j)=>j>i&&!has(lesson.key,j)));
 if(p.done)showRelevant('#endLesson')
}
function collectionHead(title,description){return '<div class="collectionHead"><div><h1>'+title+'</h1><p>'+description+'</p></div><button class="btn outline" data-act="resume">'+icon('head',18)+'继续练习</button></div>'}
function errors(){
 main.innerHTML='<section class="collection">'+collectionHead('错题本','共 '+state.mistakes.length+' 道错题 · 重新听一遍，再试着独立回答。')+
 (state.mistakes.length?state.mistakes.map(id=>'<article class="card errorQ" id="err'+id+'">'+question(...id.split('-').map(Number),true)+'</article>').join(''):'<div class="empty card">'+thumb(1)+'<h2>还没有错题</h2><p>听力理解里答错的题会自动保存在这里。</p><button class="btn" data-act="resume">去练习</button></div>')+'</section>';
}
function refreshError(id){$('#err'+id).innerHTML=question(...id.split('-').map(Number),true);paintClip()}
function phrases(){
 let list=filter==='stars'?state.stars.slice().reverse():filter==='review'?lessons.flatMap((x,j)=>x.lines.flatMap(([en],i)=>/Saturday works for me|something.s come up/i.test(en)?[key(j,i)]:[])):lessons.flatMap((l,j)=>l.key.map(i=>key(j,i)));
 if(filter==='all')list=[...list,...state.stars.filter(v=>!has(list,v))];
 main.innerHTML='<section class="collection">'+collectionHead('表达库','把喜欢的句子存下来，随时重听、跟读。')+
 '<div class="filters">'+[['all','常用表达'],['review','旧句复习'],['stars','我的收藏 '+state.stars.length]].map(([id,t])=>'<button data-act="filter" data-id="'+id+'" aria-pressed="'+(filter===id)+'">'+t+'</button>').join('')+'</div>'+
 (list.length?list.map(id=>{
 const [j,i]=id.split('-').map(Number),l=lessons[j],line=l.lines[i];
 return '<article class="card phrase"><div class="row apart"><span class="muted">'+dayLabel(j)+' · '+l.title+'</span>'+star(j,i)+'</div><h3 lang="en">'+clickWords(line[0],j,i)+'</h3><p>'+line[1]+'</p><div class="tip">'+icon('bulb',18)+'<span>'+(line[2]||'点英文单词查看发音和释义。')+'</span></div><div class="phraseActions">'+listenButton(j,i,'重听原句')+'<button class="link" data-act="fromBook" data-id="'+id+'">'+icon('mic',17)+'跟读这句</button></div></article>'
 }).join(''):'<div class="empty card">'+icon('flag',36)+'<h2>还没有收藏的表达</h2><p>在原文、跟读或常用表达中点书签，就能收进这里。</p><button class="btn" data-act="filter" data-id="all">浏览常用表达</button></div>')+'</section>';
 paintStar();paintClip();
}
function route(){
 stopEverything();modal.close();loop=false;reviewing={};page=['errors','phrases','words'].includes(location.hash.slice(1))?location.hash.slice(1):'practice';
 header();if(page==='errors')errors();else if(page==='phrases')phrases();else if(page==='words')wordBook();else practice();
 window.scrollTo(0,0);
}
function stopEverything(){resetChat();if(!player.paused&&player.readyState>=1)p.pos=player.currentTime;player.pause();stopClip();stopRec();closeSpeed();save()}
function currentLine(t=player.readyState>=1?player.currentTime:seekWanted){return Math.max(0,lesson.starts.findLastIndex(s=>t>=s-.009))}
let cut=0;
function stopClip(){++clipJob;clearInterval(cut);clip.onloadedmetadata=null;stopVoice();stopInput();clip.pause();playingKey='';mode='';clip.loop=false;paintClip()}
async function playClip(id,src,type='line',at=0,len=0){
 if(id===playingKey&&!clip.paused){stopClip();return}
 stopRec();player.pause();stopClip();playingKey=id;mode=type;
 const request=clipJob;
 try{src=await audioFile(src)}catch{
   if(request===clipJob){stopClip();msg('音频载入失败，请重试。')}return
 }
 if(request!==clipJob)return;
 if(clip.getAttribute('src')!==src)clip.src=src;
 const position=()=>{clip.currentTime=at;if(len)cut=setInterval(()=>{if(clip.currentTime>=at+len)stopClip()},22)};
 if(clip.readyState>=1)position();else clip.onloadedmetadata=position;
 clip.playbackRate=type==='mine'?1:state.speed;
 clip.play().catch(e=>{if(e.name!=='AbortError'){msg('音频未能播放，请重试。');stopClip()}});
}
function playOne(j,i){playClip(key(j,i),'tracks/'+(j+1)+'.mp3','line',lessons[j].starts[i],lessons[j].lens[i])}
function paintReview(){
 $$('.question [data-act="reviewPlay"]').forEach(el=>el.innerHTML=playingKey==='full'+el.dataset.id&&!clip.paused?icon('stop',16)+'停止播放':icon('head',17)+'重听对话')
}
clip.onplay=clip.onpause=()=>{paintClip();paintReview();highlightLine()};
clip.onended=()=>{stopClip();paintReview();highlightLine()};
function highlightLine(){
 if(page!=='practice'||p.tab!=='text')return;
 const i=!clip.paused&&mode==='line'?+playingKey.split('-')[1]:!player.paused?currentLine():-1;
 $$('.line').forEach((el,j)=>{
  const entering=i===j&&!el.classList.contains('active');el.classList.toggle('active',i===j);
  if(entering&&!player.paused&&$('.activities')?.getBoundingClientRect().top<innerHeight*.28){
   const r=el.getBoundingClientRect();
   if(r.bottom>innerHeight-18||r.top<112)el.scrollIntoView({block:'center',behavior:'smooth'});
  }
 });
}
function updateTimeline(t){
 if(!$('#seek'))return;
 const ratio=t/lesson.dur;
 $('#seek').value=String(t);$('#at').textContent=timeLabel(t);
 $$('.bars i').forEach((bar,i)=>bar.classList.toggle('elapsed',i/lesson.wave.length<ratio));
 highlightLine();
}
function seek(t){
 t=Math.min(lesson.dur,Math.max(0,t));seekWanted=t;
 if(player.readyState>=1)player.currentTime=t;
 p.pos=t;updateTimeline(t);save()
}
async function playMain(){
 stopClip();stopRec();
 const request=clipJob;
 if(!mainFile)loadMain();
 if(!await mainFile){if(request===clipJob)msg('音频加载失败，点击播放重试。');return}
 if(request!==clipJob||page!=='practice')return;
 if(player.ended||player.currentTime>=lesson.dur-.04){seek(0);loopIndex=0}
 player.playbackRate=state.speed;
 player.play().catch(e=>{if(e.name!=='AbortError')msg('音频加载失败，请检查网络后重试。')});
}
function moveLine(direction){
 const target=Math.min(lesson.lines.length-1,Math.max(0,currentLine()+direction));
 loopIndex=target;seek(lesson.starts[target]);playMain()
}
function screenPlay(){
 const replay=$('#replay');if(replay)replay.innerHTML=player.paused?icon('refresh',16)+'重听对话':icon('pause',16)+'暂停播放';
 const readBtn=$('#readAlong');
 if(readBtn)readBtn.innerHTML=icon(player.paused?'play':'pause',15)+(player.paused?'播放全文':'暂停全文');
 if(!$('#play'))return;
 $('#play').innerHTML=icon(player.paused?'play':'pause',29);
 $('#play').setAttribute('aria-label',player.paused?'播放对话':'暂停播放');
 highlightLine()
}
let ticker=0,lastAutosave=0;
function tick(){
 if(page!=='practice'||player.paused)return;
 if(loop&&player.currentTime>=lesson.starts[loopIndex]+lesson.lens[loopIndex]-.015)player.currentTime=lesson.starts[loopIndex];
 if(performance.now()-lastAutosave>60){updateTimeline(player.currentTime);lastAutosave=performance.now()}
 ticker=requestAnimationFrame(tick)
}
player.onloadedmetadata=()=>{if(seekWanted>0&&Math.abs(player.currentTime-seekWanted)>.02)player.currentTime=seekWanted;player.playbackRate=state.speed};
player.onplay=()=>{screenPlay();cancelAnimationFrame(ticker);tick()};
player.onpause=()=>{cancelAnimationFrame(ticker);screenPlay();save();cloud.flush()};
player.ontimeupdate=()=>{
 if(player.readyState<1||page!=='practice'||!$('#seek'))return;
 if(loop&&!player.paused&&player.currentTime>=lesson.starts[loopIndex]+lesson.lens[loopIndex])player.currentTime=lesson.starts[loopIndex];
 if(player.seeking||(!player.currentTime&&seekWanted>0&&player.paused&&!player.ended))return; p.pos=Math.min(lesson.dur,player.currentTime);updateTimeline(p.pos);save();
};
player.onended=()=>{
 if(page!=='practice')return;
 if(loop){seek(lesson.starts[loopIndex]);playMain();return}
 p.heard=true;p.pos=0;updateTimeline(lesson.dur);save();if(!p.started&&p.tab==='quiz')activity();
};
function closeSpeed(){
 if($('.speed-menu')){$('.speed-menu').hidden=true;$('.speed').setAttribute('aria-expanded','false')}
}
function changeRate(v){
 state.speed=v;player.playbackRate=v;if(mode!=='mine')clip.playbackRate=v;
 $('.speed-wrap').outerHTML=speeds();save()
}
function stopRec(discard=true){
 ++requestId;requesting=false;clearInterval(recordTimer);
 if(recording){
  recording.discard=discard;
  if(recording.state!=='inactive')recording.stop();
  recording=null;
 }
 if(mediaStream){mediaStream.getTracks().forEach(t=>t.stop());mediaStream=null}
 if($('#record')){$('#record').innerHTML=icon('mic',18)+'开始录音';$('#record').classList.remove('recording')}
}
async function record(){
 if(recording){stopRec(false);return}if(requesting){stopRec();return}
 stopClip();player.pause();
 const info=$('#recInfo'),btn=$('#record'),id=key(d,p.line),req=++requestId;
 requesting=true;
 try{
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('unsupported');
  btn.textContent='等待授权，点击取消';
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(req!==requestId){stream.getTracks().forEach(t=>t.stop());return}
  requesting=false;mediaStream=stream;
  const rec=new MediaRecorder(stream),parts=[];recording=rec;
  rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
  rec.onstop=()=>{
   stream.getTracks().forEach(t=>t.stop());
   if(rec.discard)return;
   if(!parts.length){info.textContent='没录到声音，请再试一次。';return}
   if(recordUrl)URL.revokeObjectURL(recordUrl);
   recordUrl=URL.createObjectURL(new Blob(parts,{type:rec.mimeType||parts[0].type}));
   recordKey=id;
   if($('#mine')&&id===key(d,p.line)){$('#mine').disabled=false;info.textContent='录音已就绪。可以和原句交替听，比较重音和节奏。'}
  };
  rec.onerror=()=>{stopRec();info.textContent='录音中断了，请重试。'};
  rec.start();recordAt=Date.now();btn.classList.add('recording');
  info.textContent='录音中，最长 45 秒。点击停止后可回听。';
  const count=()=>{let s=Math.round((Date.now()-recordAt)/1000);btn.innerHTML=icon('stop',15)+'停止 '+timeLabel(s);if(s>=45)stopRec(false)};
  count();recordTimer=setInterval(count,250)
 }catch(e){
  if(requestId!==req)return;
  stopRec();
  info.textContent=e.name==='NotAllowedError'?'麦克风权限未开启。可在浏览器的网站设置中允许麦克风，或直接开口跟读。':'暂时无法使用麦克风。请检查设备和浏览器，或直接听原句跟读。';
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!e.target.closest('.speed-wrap'))closeSpeed();
 if(!el||el.disabled)return;
 const a=el.dataset.act,id=el.dataset.id||'',v=Number(id),args=id.split('-').map(Number);
 switch(a){
  case 'day':setDay(v);break;
  case 'continue':{let j=(d+1)%lessons.length;while(state.progress[j].done&&j!==d)j=(j+1)%lessons.length;setDay(j);break}
  case 'resume':location.hash='practice';break;
  case 'mobilePlan':mobilePlan();break;
  case 'close':modal.close();break;
  case 'checkin':checkin();break;
  case 'stats':calMonth=new Date();statistics();break;
  case 'month-':case 'month+':calMonth=new Date(calMonth.getFullYear(),calMonth.getMonth()+(a==='month-'?-1:1),1);statistics();break;
  case 'tab':changeTab(id);focusPanel();break;
  case 'play':if(player.paused)playMain();else player.pause();break;
  case 'playText':if(!player.paused){player.pause();break}loop=false;$('.loop').setAttribute('aria-pressed','false');playMain();break;
  case 'replay':if(!player.paused){player.pause();break}loop=false;$('.loop').setAttribute('aria-pressed','false');seek(0);playMain();break;
  case 'prev':case 'next':moveLine(a==='prev'?-1:1);break;
  case 'loop':loop=!loop;el.setAttribute('aria-pressed',String(loop));if(loop){loopIndex=player.ended?0:currentLine();seek(lesson.starts[loopIndex]);playMain();msg('正在循环第 '+(loopIndex+1)+' 句')}else msg('已恢复整段播放');break;
  case 'clip':playOne(...args);break;
  case 'reviewPlay':playClip('full'+v,'tracks/'+(v+1)+'.mp3','full');break;
  case 'speeds':$('.speed-menu').hidden=!$('.speed-menu').hidden;el.setAttribute('aria-expanded',String(!$('.speed-menu').hidden));break;
  case 'rate':changeRate(v);break;
  case 'start':player.pause();stopClip();p.started=true;activity();focusPanel();break;
  case 'answer':answer(...args,false);break;
  case 'nextQ':player.pause();stopClip();if(p.q<lesson.quiz.length-1)p.q++;else{p.summary=true;validateDone()}activity();focusPanel();break;
  case 'again':p.q=0;p.summary=false;p.answers=[];activity();focusPanel();break;
  case 'backQuiz':p.started=true;changeTab('quiz');break;
  case 'toggleZh':showZh=!showZh;activity();break;
  case 'practiceLine':setLine(v);break;
  case 'record':record();break;
  case 'mine':if(recordUrl&&recordKey===key(d,p.line))playClip('mine',recordUrl,'mine');break;
  case 'spoken':markSpoken();break;
  case 'star':swap(state.stars,id);save();msg(has(state.stars,id)?'已收藏到表达库':'已取消收藏');if(page==='phrases')phrases();else paintStar();break;
  case 'fromBook':setDay(args[0],'speak',args[1]);break;
  case 'filter':filter=id;stopClip();phrases();break;
  case 'retryAnswer':answer(...args,true);break;
  case 'retry':delete reviewing[id];refreshError(id);break;
  case 'removeMistake':stopClip();state.mistakes=state.mistakes.filter(k=>k!==id);delete reviewing[id];save();errors();msg('已移出错题本');break;
 }
});
document.addEventListener('change',e=>{if(e.target.id==='chooseLine')setLine(+e.target.value)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSpeed();if(e.code==='Space'&&!e.repeat&&e.target===document.body&&page==='practice'&&!modal.open){e.preventDefault();$('#play').click()}});
modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}};
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',stopEverything);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopInput();if(recording)stopRec(false);save()}else header()});
