'use strict';
const sample=$('#voice'),Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
let voiceJob=0,stopAt=0,recognizer=null,chat=null;
function stopVoice(){
 ++voiceJob;clearInterval(stopAt);sample.onended=sample.onloadedmetadata=sample.onerror=null;sample.pause();
 $$('.sounding').forEach(b=>b.classList.remove('sounding'));
}
async function snippet(src,at,len,button,after,speed=state.speed){
 stopVoice();
 const job=voiceJob;
 let ended=false;
 const finish=(failed=false)=>{
  if(job!==voiceJob||ended)return;
  ended=true;stopVoice();
  if(failed)msg('音频未能播放，点喇叭可以重试。');
  else if(after)after();
 };
 button?.classList.add('sounding');
 try{src=await audioFile(src)}catch{finish(true);return}
 if(job!==voiceJob)return;
 if(sample.getAttribute('src')!==src)sample.src=src;
 const position=()=>{
  if(job!==voiceJob)return;
  sample.currentTime=at;
  sample.playbackRate=speed;
  stopAt=setInterval(()=>{if(!sample.seeking&&sample.currentTime>=at+len)finish()},18);
 };
 if(sample.readyState>=1)position();else sample.onloadedmetadata=position;
 sample.onended=()=>finish();sample.onerror=()=>finish(true);
 sample.play().catch(e=>{if(e.name!=='AbortError')finish(true)});
}
function stopInput(){
 if(recognizer){const active=recognizer;recognizer=null;active.abort();const b=$('#say');if(b){b.classList.remove('recording');b.innerHTML=icon('mic',18)+'点击说话'}}
}
function resetChat(){stopInput();stopVoice();chat=null}
function cueButton(n){
 return '<button class="bubblePlay iconbtn" data-act="hearChat" data-id="'+n+'" aria-label="重听对方第 '+(Math.floor(n/3)+1)+' 轮'+(n%3?'回应':'提问')+'">'+icon('speaker',18)+'</button>'
}
function partnerLine(n){const r=lesson.role[Math.floor(n/3)];return r[[0,4,6][n%3]]}
function speakCue(idx,done){
 stopInput();player.pause();stopVoice();
 snippet('tracks/'+(d+1)+'r.mp3',lesson.cues.starts[idx],lesson.cues.lens[idx],$('.bubblePlay[data-id="'+idx+'"]'),done);
}
function talkView(){
 audioFile('tracks/'+(d+1)+'r.mp3').catch(()=>{});
 const intro='<div class="talk"><div class="row apart"><div class="row"><img class="buddy" alt="" src="'+mini[lesson.art]+'"><strong>'+lesson.people[0]+'</strong></div><span class="muted">'+(chat?'第 '+Math.min(3,chat.round+1)+' / 3 轮':has(state.chats,d)?'已完成 · 3 轮对话':'3 轮对话')+'</span></div>';
 if(!chat)return intro+'<h3>和 '+lesson.people[0]+' 聊聊「'+lesson.title+'」</h3><p>听完对方的问题，点击麦克风用英语回答。对方会根据你说的关键词接话，没听清可以重听或打字。</p><button class="btn" data-act="startChat">'+icon('chat',20)+'开始对话</button><p class="muted">语音识别由浏览器提供，可能会将音频发送给其语音服务。本站不保存你的对话录音或内容。</p></div>';
 const history=chat.messages.map(m=>typeof m==='number'?'<div class="bubble them" lang="en">'+cueButton(m)+'<span>'+partnerLine(m)+'</span></div>':'<div class="bubble me" lang="en">'+esc(m)+'</div>').join('');
 let html=intro+'<div class="log" aria-live="polite">'+history+'</div>';
 if(chat.round===3)return html+'<div class="finish"><strong>'+icon('check',18)+' 完成 3 轮对话</strong><p>再练一次，试着换个选择，或者补充一句原因。</p><button class="btn" data-act="startChat">再聊一次</button></div></div>';
 const row=lesson.role[chat.round];
 html+='<div class="reply"><details class="help"><summary>需要一点提示 '+icon('down',15)+'</summary><p>'+row[1]+'</p><p lang="en">'+row[2]+'</p></details>'+
 '<div id="notice" role="status">'+esc(chat.info||(!Recognizer?'浏览器不支持语音识别。可以先开口回答，再输入英文。':''))+'</div>';
 if(chat.manual)html+='<form id="send"><input aria-label="输入英文回答" lang="en" maxlength="240" placeholder="用英语回复…" autocomplete="off" value="'+esc(chat.draft)+'" required><button class="btn">发送</button></form>';
 html+='<div class="row apart chatTools">'+(Recognizer?chat.manual?'<button class="link" data-act="keyboard">'+icon('mic',16)+'切换到语音</button>':'<button class="btn" data-act="say" id="say">'+icon('mic',18)+'点击说话</button><button class="link" data-act="keyboard">打字回答</button>':'')+'<button class="link" data-act="startChat">'+icon('refresh',16)+'重新开始</button></div></div></div>';
 return html;
}
function updateChat(){
 if(page!=='practice'||p.tab!=='talk'||!chat)return;
 $('#activity').innerHTML=talkView();
 const log=$('.log');log.scrollTop=log.scrollHeight;
 showRelevant('.talk .chatTools, .talk .finish');
}
function startChat(){
 player.pause();stopClip();
 chat={messages:[0],round:0,manual:!Recognizer,draft:'',info:''};updateChat();speakCue(0);
}
function normalSpeech(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim()}
function matchReply(text,row){
 const phrase=' '+normalSpeech(text)+' ';
 if(normalSpeech(text)===normalSpeech(row[2]))return 1;
 const scores=[3,5].map(c=>Math.max(0,...row[c].split(',').map(raw=>{
  const word=normalSpeech(raw);if(!word)return 0;
  const at=phrase.indexOf(' '+word+' ');if(at<0)return 0;
  const prefix=phrase.slice(0,at);
  if(/\b(not|cant|dont|isnt|wont|no|avoid|instead of|rather than|except|not on|cant do|not the|dont want|dont like|cant make)\s*$/.test(prefix))return 0;
  return 1+(/\b(prefer|go with|like|take|rather|but|choose|prefer the|pick|stick with)\s*$/.test(prefix)?3:0)+(word.includes(' ')?1:0);
 })));
 return scores[0]===scores[1]?0:scores[0]>scores[1]?1:2;
}
function reply(text){
 const s=text.trim();if(!chat||chat.round===3||!s)return;
 stopInput();stopVoice();
 const row=lesson.role[chat.round],branch=matchReply(s,row);
 if(!branch){
  chat.draft=s;chat.info='还没听出你的选择。试着用 “'+row[3].split(',')[0]+'” 或 “'+row[5].split(',')[0]+'” 再回答一次。'+(chat.manual?'':' 刚才听到 “'+s+'”');updateChat();return;
 }
 const idx=chat.round*3+branch;
 chat.draft='';chat.info='';chat.messages.push(s,idx);chat.round++;
 const next=chat.round*3;
 if(chat.round<3)chat.messages.push(next);
 else if(!has(state.chats,d)){state.chats.push(d);save()}
 updateChat();speakCue(idx,next<9?()=>speakCue(next):null);
}
function speakNow(){
 if(recognizer){recognizer.stop();return}
 if(!Recognizer||!chat)return;
 stopClip();player.pause();
 const sr=recognizer=new Recognizer();
 sr.lang='en-US';sr.continuous=false;sr.interimResults=true;sr.maxAlternatives=1;
 const note=$('#notice');
 const fallback=why=>{
  if(recognizer!==sr)return;
  recognizer=null;chat.info=why;chat.manual=true;updateChat();
 };
 sr.onresult=e=>{
  if(recognizer!==sr)return;
  const last=e.results[e.resultIndex];
  note.textContent=last[0].transcript;
  if(last.isFinal){recognizer=null;reply(last[0].transcript)}
 };
 sr.onerror=e=>{
  if(recognizer!==sr)return;
  if(e.error==='no-speech'){note.textContent='没听清，请点麦克风再说一次。';stopInput();return}
  fallback(['not-allowed','service-not-allowed'].includes(e.error)?'没有麦克风权限。请在浏览器中允许，或用英文打字回答。':'语音识别暂时不可用。可以打字回答，或切回语音重试。')
 };
 sr.onend=()=>{if(recognizer===sr){stopInput();note.textContent='没听清，请再说一次。'}};
 try{
  sr.start();$('#say').classList.add('recording');$('#say').innerHTML=icon('stop',15)+'说完了';note.textContent='正在听，请用英语回答…'
 }catch{fallback('暂时无法启动语音识别，请用英文打字回答。')}
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='send')return;
 e.preventDefault();reply(e.target.querySelector('input').value);
});
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
 switch(el.dataset.act){
  case 'startChat':startChat();break;
  case 'hearChat':speakCue(+el.dataset.id);break;
  case 'keyboard':stopInput();chat.manual=!chat.manual;chat.info='';updateChat();$('#send input')?.focus();break;
  case 'say':speakNow();break;
 }
});
route();
