function profile(importOnly=false){
 player.pause();stopClip();stopRec();
 modal.innerHTML=heading(importOnly?'带上之前的进度':'账户与云同步')+
 '<div class="identity"><img src="'+mini["friends/8.webp"]+'" alt=""><div><strong>'+esc(cloud.username)+'</strong><p id="syncLabel" role="status">'+cloud.display+'</p></div></div>'+
 (cloud.canImport?'<section class="old"><h3>发现此浏览器的旧版记录</h3><p>如果是你之前的进度，可以合并到上面的账户。共用设备上，请先确认这些记录属于你。</p><button class="btn full" id="import">导入旧版进度</button><button class="link" data-act="close">暂不导入</button></section>':'')+
 '<p class="fine">播放位置、答题、跟读完成情况、打卡和收藏会跨设备同步。录音和对话文本不会保存到学习账户。</p>'+
 '<div class="row apart"><button class="link" data-act="stats">学习记录</button><button class="link" id="syncNow">立即同步</button><button class="link leave" id="leave">退出登录</button></div>';
 if(!modal.open)modal.showModal();
 $('#syncNow').onclick=async()=>{await cloud.pull();msg(cloud.display)};
 $('#leave').onclick=async()=>{stopEverything();await cloud.logout()};
 const btn=$('#import');
 if(btn)btn.onclick=async()=>{btn.disabled=true;const ok=await cloud.import();modal.close();msg(ok?'旧版学习记录已导入并同步':'记录已合并到本机，联网后会继续同步')};
}
document.addEventListener('click',e=>{if(e.target.closest('[data-act="profile"]'))profile()});
cloud.attach(newState=>{
 const listening=!player.paused;
 state=structuredClone(newState);if(listening){state.day=d;state.progress[d].pos=player.currentTime}
 d=state.day;p=state.progress[d];lesson=lessons[d];week=Math.floor(d/7);
 if(!listening&&!recording&&!chat&&clip.paused)route();else header();
});
if(cloud.canImport)profile(true);
