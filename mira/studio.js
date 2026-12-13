const byId = id => document.getElementById(id);
const prompt = byId('prompt'), status = byId('status');
const log = byId('log'), mic = byId('mic'), scroll = byId('scroll');
let history = [];
let threadId = '';
const threads = byId('threads');
const storagePrefix = 'mritha:chat:';
let engine, busy = false, recognition, listening = false;
const initialStatus = '';
const synthesis = window.speechSynthesis;


function drawPortrait(phase = 0) {
  const ctx = byId('portrait').getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#232c25'; ctx.fillRect(0,0,700,580);
  ctx.fillStyle = '#435044';
  for(let x=12;x<700;x+=24) for(let y=12;y<580;y+=24) ctx.fillRect(x,y,1.5,1.5);
  ctx.save(); ctx.translate(350,273); ctx.rotate(-0.19);
  for(let row=0;row<112;row+=2){
    const v=(row-55.5)/56, radius=Math.sqrt(1-v*v);
    ctx.beginPath();
    for(let col=0;col<=200;col+=2){
      const angle=col*Math.PI/200;
      const x=225*radius*Math.cos(angle);
      const y=169*v+radius*(45*Math.sin(2.5*angle+3*v+phase)+28*Math.cos(4*angle-4*v-phase));
      if(col===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.strokeStyle='hsl('+(255+24*row/111)+' 78% '+(68+16*Math.sin(row/111*Math.PI))+'%)';
    ctx.lineWidth=1.75; ctx.stroke();
  }
  ctx.restore();
}
drawPortrait();

let frame, speaking, speechBuffer = '', speechQueue = [], preferredVoice;
let speechIssue = '';
function chooseVoice(){
  const voices = synthesis?.getVoices() || [];
  const english = voices.filter(voice => /^en(?:[-_]|$)/i.test(voice.lang));
  preferredVoice = english.find(voice => /natural|neural|premium|enhanced/i.test(voice.name))
    || english.find(voice => voice.default) || english[0];
}
chooseVoice();
synthesis?.addEventListener('voiceschanged', chooseVoice);
function restWave(){
  if(frame !== undefined){cancelAnimationFrame(frame);frame=undefined;drawPortrait();}
}
function cancelSpeech(){
  speechQueue=[]; speechBuffer=''; speaking=null; speechIssue='';
  synthesis?.cancel(); restWave();
}
function playNext(){
  if(speaking || !speechQueue.length || !synthesis) return;
  const voice=new SpeechSynthesisUtterance(speechQueue.shift());
  if(preferredVoice) voice.voice=preferredVoice;
  voice.lang=preferredVoice?.lang || 'en-US';
  speaking=voice;
  let lastFrame=0;
  function animate(time){
    if(speaking!==voice) return;
    if(time-lastFrame>=40){drawPortrait(time/650);lastFrame=time;}
    frame=requestAnimationFrame(animate);
  }
  voice.onstart=voice.onresume=()=>{
    if(speaking===voice && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      cancelAnimationFrame(frame); frame=requestAnimationFrame(animate);
    }
  };
  voice.onpause=()=>{if(speaking===voice)restWave();};
  voice.onend=()=>{
    if(speaking!==voice)return;
    speaking=null;restWave();playNext();
  };
  voice.onerror=()=>{
    if(speaking!==voice)return;
    cancelSpeech();speechIssue='Voice playback is unavailable on this device.';
    status.textContent=speechIssue;
  };
  synthesis.speak(voice);
}
function queueSpeech(chunk,final=false){
  if(!synthesis || speechIssue)return;
  speechBuffer+=chunk;
  let match;
  while((match=/^([\s\S]*?[.!?](?:["’”])?)(?=\s|$)/.exec(speechBuffer))){
    speechQueue.push(match[1].trim());
    speechBuffer=speechBuffer.slice(match[0].length).trimStart();
  }
  if(final && speechBuffer.trim())speechQueue.push(speechBuffer.trim());
  if(final)speechBuffer='';
  playNext();
}

function addMessage(role,text){
  const box=document.createElement('div'), label=document.createElement('b'), body=document.createElement('span');
  box.className='message '+role; label.textContent=role==='user'?'You':'Mritha'; body.textContent=text;
  box.append(label,body); log.append(box); scroll.scrollTop=scroll.scrollHeight;
  return body;
}
function lock(value){
  busy=value; byId('send').disabled=value || listening;
  byId('send').textContent=value?'Sent ✓':'Send ↑';
  mic.disabled=value || !recognition;
}
function resetWorker(){ engine?.terminate(); engine=null; }
function getWorker(){
  engine ??= new Worker(new URL('./engine.js?v=chat2',import.meta.url),{type:'module'});
  return engine;
}
function warmUp(){
  try {
    const worker = getWorker();
    worker.onerror = () => { if (engine === worker) resetWorker(); };
    worker.postMessage({type:'prepare'});
  } catch { resetWorker(); }
}
warmUp();
function send(){
  const text=prompt.value.trim();
  if(!text || busy || listening) return;
  cancelSpeech(); synthesis?.resume(); byId('welcome').hidden=true;
  const user=addMessage('user',text), reply=addMessage('assistant','…');
  prompt.value=''; lock(true); status.textContent='Mritha is thinking…';
  let streamed = '';
  function fail(message){
    cancelSpeech();
    resetWorker(); user.parentNode.remove(); reply.parentNode.remove();
    byId('welcome').hidden=history.length>0;
    if(!prompt.value) prompt.value=text;
    status.textContent='Couldn’t reply. '+message;
    lock(false);
  }
  try {
    getWorker();
    engine.onerror=()=>fail('Check your connection and try again.');
    engine.onmessage=({data})=>{
      if(data.error){fail(data.error);return;}
      if(data.status) status.textContent=data.status;
      if(data.chunk){streamed+=data.chunk;queueSpeech(data.chunk);if(reply.textContent==='…') reply.textContent='';reply.textContent+=data.chunk;scroll.scrollTop=scroll.scrollHeight;}
      if(data.answer){
        reply.textContent=data.answer;
        history.push({role:'user',content:text},{role:'assistant',content:data.answer});
        lock(false);status.textContent='Reply ready.';scroll.scrollTop=scroll.scrollHeight;
        queueSpeech(streamed ? '' : data.answer,true);
        if(speechIssue)status.textContent=speechIssue;
        saveThread();
      }
    };
    engine.postMessage([...history.slice(-8),{role:'user',content:text}]);
  } catch(error){fail(error.message);}
}
document.querySelector('form').onsubmit=event=>{event.preventDefault();send();};
prompt.onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();send();}};
byId('ideas').onclick=event=>{if(event.target.tagName==='BUTTON'){prompt.value=event.target.textContent;send();}};
function openThread(id, messages){
  if(listening) recognition.abort();
  cancelSpeech();
  if(busy){resetWorker();warmUp();}
  threadId=id;history=messages;log.replaceChildren();
  for(const item of history)addMessage(item.role,item.content);
  byId('welcome').hidden=history.length>0;
  prompt.value=''; status.textContent=initialStatus;lock(false);
  try{localStorage.setItem('mritha:active',id);}catch{}
  threads.value=id;
}
function savedThreads(){
  const saved=[];
  for(const key of Object.keys(localStorage)){
    if(!key.startsWith(storagePrefix))continue;
    try{
      const chat=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(chat.messages) && chat.messages.length && chat.messages.every(m=>
        ['user','assistant'].includes(m.role) && typeof m.content==='string')){
        saved.push({...chat,id:key.slice(storagePrefix.length)});
      }
    }catch{}
  }
  return saved.sort((a,b)=>b.updated-a.updated);
}
function refreshThreads(){
  threads.replaceChildren(new Option('Chat history',''));
  for(const item of savedThreads()){
    threads.add(new Option(item.messages[0].content.slice(0,48),item.id));
  }
  threads.value=threadId;
}
function saveThread(){
  try{
    threadId ||= crypto.randomUUID();
    localStorage.setItem(storagePrefix+threadId,JSON.stringify({updated:Date.now(),messages:history}));
    localStorage.setItem('mritha:active',threadId);
    refreshThreads();
  }catch{status.textContent='This chat could not be saved on this device.';}
}
threads.onchange=()=>{
  try{
    const selected=savedThreads().find(item=>item.id===threads.value);
    openThread(selected?.id || '',selected?.messages || []);
  }catch{status.textContent='History is unavailable.';}
};
byId('fresh').onclick=()=>{openThread('',[]);prompt.focus();};
try{
  refreshThreads();
  const active=savedThreads().find(item=>item.id===localStorage.getItem('mritha:active'));
  if(active)openThread(active.id,active.messages);
}catch{}
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognition){
  recognition=new SpeechRecognition(); recognition.lang='en-US';
  mic.title='Your browser may send audio to its speech service. Review the transcript before sending.';
  mic.onclick=()=>{
    if(listening){recognition.stop();return;}
    cancelSpeech();
    try{recognition.start();}catch{status.textContent='Microphone unavailable. Try again or type a message.';}
  };
  recognition.onstart=()=>{listening=true;lock(false);mic.textContent='■ Stop dictation';status.textContent='Listening…';};
  recognition.onresult=event=>{prompt.value=(prompt.value+' '+event.results[0][0].transcript).trim().slice(0,3000);status.textContent='Review your message, then send.';};
  recognition.onerror=event=>{status.textContent='Dictation ended ('+event.error+'). You can type your message.';};
  recognition.onend=()=>{listening=false;lock(busy);mic.textContent='◉ Dictate';if(status.textContent==='Listening…')status.textContent='Dictation ended.';prompt.focus();};
}else{mic.disabled=true;mic.textContent='Dictation unavailable';}
