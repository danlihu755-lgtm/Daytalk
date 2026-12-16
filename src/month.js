'use strict';
state.start ||= dateKey();
state.hour ||= '20:30';
state.words ||= [];
state.chats ||= [];
let week=Math.floor(d/7),wordFilter='new',focusWord=null;
const pad=n=>String(n).padStart(2,'0');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const scheduleDate=i=>{const v=new Date(state.start+'T12:00:00');v.setDate(v.getDate()+i);return v};
function dateShort(i){const v=scheduleDate(i);return pad(v.getMonth()+1)+'/'+pad(v.getDate())}
function endTime(){const [h,m]=state.hour.split(':').map(Number);return pad((h+Math.floor((m+20)/60))%24)+':'+pad((m+20)%60)}
const heading=t=>'<div class="row apart dialogTitle"><h2 id="modalTitle">'+t+'</h2>'+icobtn('close','close','关闭')+'</div>';
function lessonItem(j,full=false){
 const now=j===d,done=state.progress[j].done,dt=scheduleDate(j);
 const label=dateKey(dt)===dateKey()?'今天':'周'+'日一二三四五六'[dt.getDay()];
 return '<button class="day '+(now?'current':'')+'" data-act="day" data-id="'+j+'" '+(now?'aria-current="step"':'')+'>'+thumb(j)+'<span class="daycopy"><small>'+dayLabel(j)+' · '+dateShort(j)+' '+label+(full?' · '+timeLabel(lessons[j].dur):'')+'</small><strong>'+lessons[j].title+'</strong></span>'+(done?'<span class="done" aria-label="已完成">'+icon('check',15)+'</span>':now?icon('wave',22):'<span class="circle" aria-label="未完成"></span>')+'</button>'
}
function plan(){
 const n=doneCount();
 return '<div class="row apart planhead"><h2>'+lessons.length+' 天学习计划</h2><span class="fraction"><b>'+n+'</b> / '+lessons.length+'</span></div><div class="track" aria-label="已完成 '+n+' 课"><i style="width:'+100*n/lessons.length+'%"></i></div><div class="row apart weekbar"><button class="dailytime" data-act="schedule" title="修改练习时间">'+icon('time',16)+'每天 '+state.hour+' – '+endTime()+icon('pen',15)+'</button><div class="row">'+icobtn('earlier','left','上一周','',week?'':'disabled')+'<b>第 '+(week+1)+' 周</b>'+icobtn('later','right','下一周','',week===Math.floor((lessons.length-1)/7)?'disabled':'')+'</div></div><div class="days">'+lessons.slice(week*7,week*7+7).map((_,idx)=>lessonItem(week*7+idx)).join('')+'</div><button class="seeAll" data-act="allDays">'+icon('calendar',17)+'查看完整月历</button>'
}
function allDays(){
 modal.innerHTML=heading(''+lessons.length+' 天学习计划')+'<div class="row apart monthSummary"><span>'+state.start+' 至 '+dateKey(scheduleDate(lessons.length-1))+'</span><button class="link" data-act="schedule">'+icon('pen',15)+'调整时间</button></div><div class="longPlan">'+lessons.map((_,i)=>lessonItem(i,true)).join('')+'</div>';
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function mobilePlan(){allDays()}
function schedule(){
 modal.innerHTML=heading('练习时间')+'<form id="timing"><label>第一课日期<input type="date" name="begin" min="2000-01-01" max="2099-12-01" value="'+state.start+'" required></label><label>每天开始时间<input type="time" name="clock" value="'+state.hour+'" required></label><p class="muted">每天预留 20 分钟听对话、做题和开口练习。修改计划会更新课表，保留已有的学习记录。</p><button class="btn full">保存时间</button></form>';
 if(!modal.open)modal.showModal();modal.scrollTop=0;
 $('#timing').onsubmit=e=>{
  e.preventDefault();const data=new FormData(e.target);
  state.start=data.get('begin');state.hour=data.get('clock');save();modal.close();
  stopEverything();practice();msg('已更新课表');
 };
}
function clickWords(en,j,i){
 return en.replace(/[A-Za-z]+(?:['’][A-Za-z]+)*/g,w=>{
  const q=w.toLowerCase().replaceAll('’',"'");if(!Object.hasOwn(vocab,q))return w;
  return '<button class="term" data-act="define" data-id="'+key(j,i)+'" data-word="'+esc(q)+'">'+w+'</button>';
 })
}
function exists(w){return state.words.find(z=>z.w===w)}
function soundButton(w){return '<button class="pronounce" aria-label="播放单词发音" data-act="sound" data-word="'+esc(w)+'">'+icon('speaker',20)+'</button>'}
function wordPopup(w,j,i){
 player.pause();stopClip();stopRec();
 focusWord={w,j,i};
 const v=vocab[w],line=lessons[j].lines[i],saved=exists(w);
 audioFile('sounds/'+v[2]+'.mp3').catch(()=>{});
 modal.innerHTML='<div class="wordPopup"><div class="row apart"><div class="row"><h2 id="modalTitle" lang="en">'+esc(w)+'</h2>'+soundButton(w)+'</div>'+icobtn('close','close','关闭')+'</div><div class="ipa">美音 &nbsp;/'+v[0]+'/</div><div class="meaning">'+esc(v[1])+'</div><div class="context"><div class="row apart"><span class="muted">'+dayLabel(j)+' · '+lessons[j].title+'</span>'+listenButton(j,i)+'</div><h3 lang="en">'+line[0]+'</h3><p>'+line[1]+'</p>'+(line[2]?'<p class="usage">'+line[2]+'</p>':'')+'</div><button data-act="saveWord" class="btn full '+(saved?'outline':'')+'">'+icon(saved?'saved':'flag',18)+(saved?'已加入 · 移出生词本':'加入生词本')+'</button></div>';
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function wordBook(){
 const count=state.words.filter(x=>x.mastered).length;
 const list=state.words.filter(x=>wordFilter==='new'?!x.mastered:x.mastered);
 main.innerHTML='<section class="collection">'+collectionHead('生词本','已收藏 '+state.words.length+' 个单词 · 保留原句和发音，方便回到场景里复习。')+
 '<div class="filters">'+[['new','待复习 '+(state.words.length-count)],['known','已掌握 '+count]].map(([a,b])=>'<button data-act="wordFilter" data-id="'+a+'" aria-pressed="'+(wordFilter===a)+'">'+b+'</button>').join('')+'</div>'+
 (list.length?list.map(({j,i,w,mastered})=>{
 const v=vocab[w],line=lessons[j].lines[i];
 return '<article class="card phrase vocabRow"><div class="row apart"><div class="row"><button class="bookWord" data-act="define" data-word="'+esc(w)+'" data-id="'+key(j,i)+'">'+esc(w)+'</button>'+soundButton(w)+'</div><button class="link" data-act="master" data-word="'+esc(w)+'">'+icon('check',16)+(mastered?'重新复习':'标为已掌握')+'</button></div><div class="ipa">/'+v[0]+'/</div><details class="help"><summary>查看释义和原句 '+icon('down',16)+'</summary><div class="meaning">'+esc(v[1])+'</div><h3>'+clickWords(line[0],j,i)+'</h3><p>'+line[1]+'</p></details><div class="row apart wordFoot"><span class="muted">'+dayLabel(j)+' · '+lessons[j].title+'</span>'+listenButton(j,i)+'</div></article>'
 }).join(''):'<div class="card empty">'+thumb(8)+'<h2>'+(wordFilter==='known'?'还没有标为已掌握的单词':count?'今天的生词都复习完了':'从一句对话开始')+'</h2><p>在「原文解析」里点英文单词，就能查词、听发音并收藏。</p><button class="btn" data-act="openText">去原文查词</button></div>')+'</section>';
 paintClip();
}
modal.addEventListener('close',()=>{if(focusWord){focusWord=null;stopClip()}});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
 const {act,id,word}=el.dataset;
 switch(act){
 case 'allDays':allDays();break;
 case 'earlier':case 'later':week=Math.max(0,Math.min(Math.floor((lessons.length-1)/7),week+(act==='later'?1:-1)));$('#plan').innerHTML=plan();break;
 case 'schedule':schedule();break;
 case 'define':wordPopup(word,...id.split('-').map(Number));break;
 case 'sound':{
  const [,,part,at,len]=vocab[word];
  stopClip();player.pause();snippet('sounds/'+part+'.mp3',at,len,el,null,1);break
 }
 case 'saveWord':{
  const {w,j,i}=focusWord;
  if(exists(w))state.words=state.words.filter(x=>x.w!==w);else state.words.unshift({w,j,i,mastered:false});
  save();wordPopup(w,j,i);if(page==='words')wordBook();break
 }
 case 'wordFilter':wordFilter=id;stopClip();wordBook();break;
 case 'master':{const item=exists(word);item.mastered=!item.mastered;stopClip();save();wordBook();msg(item.mastered?'已标为掌握':'已移回待复习');break}
 case 'openText':setDay(d,'text');break;
 }
});
