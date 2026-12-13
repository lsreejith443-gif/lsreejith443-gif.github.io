const byId = id => document.getElementById(id);
const status = byId('status'), log = byId('log'), mic = byId('mic'), scroll = byId('scroll');
const mute = byId('mute'), stop = byId('stop'), threads = byId('threads');
const synthesis = window.speechSynthesis;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = Recognition ? new Recognition() : null;
const storagePrefix = 'mritha:chat:';
let history = [], threadId = '', active = false, muted = false, listening = false;
let discard = false, pending = null, engine, restartTimer;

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
  speaking=voice;refresh();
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
    speaking=null;restWave();playNext();refresh();
  };
  voice.onerror=()=>{
    if(speaking!==voice)return;
    cancelSpeech();speechIssue='Voice playback is unavailable on this device.';
    active=false;refresh(speechIssue);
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

function refresh(message){
  mic.textContent=active?'End voice chat':'Start voice chat';
  mic.setAttribute('aria-pressed', String(active));
  mute.textContent=muted?'Unmute mic':'Mute mic';
  mute.setAttribute('aria-pressed', String(muted));
  mute.disabled=!active;
  stop.disabled=!pending && !speaking;
  status.textContent=message || (speaking?'Mritha is speaking…':pending?'Mritha is thinking…':
    active?(muted?'Microphone muted':listening?'Listening…':'Getting ready to listen…'):
    recognition?'Start voice chat to talk to Mritha.':'Voice recognition is unavailable in this browser.');
  clearTimeout(restartTimer);
  if(active && !muted && !listening && !pending && !speaking){
    restartTimer=setTimeout(listen,220);
  }
}

function listen(){
  if(!recognition || listening || !active || muted || pending || speaking)return;
  discard=false;
  try{recognition.start();listening=true;refresh();}
  catch{active=false;refresh('Could not start the microphone. Try again.');}
}
function pauseMic(){
  if(listening){discard=true;recognition.abort();}
}
function getWorker(){
  engine ??= new Worker(new URL('./engine.js?v=voice4',import.meta.url),{type:'module'});
  return engine;
}
function warmUp(){
  try{
    const worker=getWorker();
    worker.onerror=()=>{if(engine===worker){engine.terminate();engine=null;}};
    worker.postMessage({type:'prepare'});
  }catch{}
}
function cancelReply(){
  if(pending){
    clearTimeout(pending.timeout);
    engine?.terminate();engine=null;
    pending.user.parentNode.remove();pending.reply.parentNode.remove();
    pending=null;
    warmUp();
  }
  cancelSpeech();
}
function addMessage(role,text){
  const box=document.createElement('div'),label=document.createElement('b'),body=document.createElement('span');
  box.className='message '+role;
  label.textContent=role==='user'?'You':'Mritha';
  body.textContent=text;
  box.append(label,body); log.append(box);
  scroll.scrollTop=scroll.scrollHeight;
  return body;
}
function directAnswer(messages){
  const text=messages.at(-1).content.trim();
  const question=text.toLowerCase().replace(/[’]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();
  const userName=messages.filter(message=>message.role==='user').map(message=>
    /(?:^|[.!?]\s+)(?:my name is|call me)\s+([\p{L}][\p{L}'’-]*(?:[ ]+[\p{L}][\p{L}'’-]*){0,3})(?=[.!?,]|$)/iu.exec(message.content)?.[1]
  ).filter(Boolean).at(-1);
  if (/\b(?:your (?:real )?name|what (?:are|were) you called|what (?:do|should|can) (?:i|we) call you|who are you|what are you)\b/.test(question)){
    return "My name is Mritha. I'm your AI voice assistant.";
  }
  if (/\b(?:what(?:'s| is) my name|do you (?:know|remember) my name|what (?:did i ask you to|do you) call me)\b/.test(question)){
    return userName ? "You told me to call you "+userName+"." : "I don't have your name in this conversation yet. What should I call you?";
  }
  if (/^(?:my name is|call me)\b/.test(question) && userName && !text.includes('?')){
    return "Nice to meet you, "+userName+". I'm Mritha.";
  }
  if (/^(?:(?:are you|you are|you're|youre|can you be) (?:really )?(?:(?:a|an|the) )?(?:flying )?(?:bird|parrot|eagle|animal|human|person)(?: (?:right|aren't you))?|(?:can|do) you fly)$/.test(question)){
    return "I'm Mritha, an AI voice assistant. I don't have a physical body or the ability to fly.";
  }
  if (/\b(?:latest news|current time|current weather|weather (?:today|tomorrow|right now)|stock price right now|news today)\b/.test(question)){
    return "I don't have live information in this chat. If you share what you're looking at, I can help you make sense of it.";
  }
  if (/^(?:what did i (?:just|last) say|what was my last message)$/.test(question)){
    const previous=messages.slice(0,-1).findLast(message=>message.role==='user');
    return previous ? "You said: "+previous.content : "This is your first message in this conversation.";
  }
  if (messages.length===1 && /^(?:tell me more|what about that|what did (?:i|we) say|what does (?:that|it) mean)$/.test(question)){
    return "What are you referring to? Give me a little context and I'll try to help.";
  }
}

function ask(text){
  const turn={text,user:addMessage('user',text),reply:addMessage('assistant','…'),streamed:false};
  pending=turn;
  refresh();
  const messages=[...history,{role:'user',content:text}];
  const grounded=directAnswer(messages);
  if(grounded){
    turn.reply.textContent=grounded;
    queueSpeech(grounded,true);
    pending=null;
    history.push({role:'user',content:text},{role:'assistant',content:grounded});
    saveThread();
    refresh(speechIssue);
    return;
  }
  function fail(){
    if(pending!==turn)return;
    cancelReply();
    active=false;
    refresh('Could not get a reply. Start voice chat to try again.');
  }
  try{
    const worker=getWorker();
    turn.timeout=setTimeout(fail,90000);
    worker.onerror=fail;
    worker.onmessage=({data})=>{
      if(pending!==turn)return;
      if(data.error){fail();return;}
      if(data.chunk){
        if(!turn.streamed)turn.reply.textContent='';
        turn.streamed=true;
        turn.reply.textContent+=data.chunk;
        scroll.scrollTop=scroll.scrollHeight;
        queueSpeech(data.chunk);
      }
      if(data.answer){
        clearTimeout(turn.timeout);
        turn.reply.textContent=data.answer;
        queueSpeech(turn.streamed?'':data.answer,true);
        pending=null;
        history.push({role:'user',content:text},{role:'assistant',content:data.answer});
        saveThread();
        refresh(speechIssue);
      }
    };
    worker.postMessage(messages);
  }catch{fail();}
}
if(recognition){
  recognition.lang=navigator.language || 'en-US';
  recognition.onresult=event=>{
    const text=event.results[event.resultIndex]?.[0]?.transcript.trim();
    if(text && active && !muted && !discard && !pending){
      ask(text);
      pauseMic();
    }
  };
  recognition.onend=()=>{listening=false;refresh();};
  recognition.onerror=event=>{
    if(['aborted','no-speech'].includes(event.error))return;
    active=false;
    const message=event.error==='not-allowed'?'Allow microphone access to start voice chat.':'Microphone recognition is unavailable right now.';
    recognition.onend=()=>{listening=false;refresh(message);};
    refresh(message);
  };
}
mic.disabled=!recognition;
mic.onclick=()=>{
  synthesis?.resume();
  active=!active;
  muted=false;
  if(!active){pauseMic();cancelReply();refresh();return;}
  recognition.onend=()=>{listening=false;refresh();};
  refresh();
  listen();
};
mute.onclick=()=>{
  muted=!muted;
  if(muted)pauseMic();
  refresh();
};
stop.onclick=()=>{cancelReply();refresh();};

function savedThreads(){
  try{
    return Object.keys(localStorage).filter(key=>key.startsWith(storagePrefix)).flatMap(key=>{
      try{
        const chat=JSON.parse(localStorage.getItem(key));
        if(chat.messages?.length && chat.messages.every(m=>['user','assistant'].includes(m.role) && typeof m.content==='string')){
          return [{...chat,id:key.slice(storagePrefix.length)}];
        }
      }catch{}
      return [];
    }).sort((a,b)=>b.updated-a.updated);
  }catch{return [];}
}
function refreshThreads(){
  threads.replaceChildren(new Option('New conversation',''));
  for(const chat of savedThreads())threads.add(new Option(chat.messages[0].content.slice(0,48),chat.id));
  threads.value=threadId;
}
function saveThread(){
  try{
    threadId ||= crypto.randomUUID();
    localStorage.setItem(storagePrefix+threadId,JSON.stringify({updated:Date.now(),messages:history}));
    localStorage.setItem('mritha:active',threadId);
    refreshThreads();
  }catch{}
}
function openThread(chat){
  pauseMic();cancelReply();
  active=false;muted=false;
  threadId=chat?.id || '';history=chat?.messages || [];
  log.replaceChildren();
  for(const item of history)addMessage(item.role,item.content);
  try{localStorage.setItem('mritha:active',threadId);}catch{}
  refreshThreads();refresh();
}
threads.onchange=()=>openThread(savedThreads().find(chat=>chat.id===threads.value));
byId('fresh').onclick=()=>openThread();
try{openThread(savedThreads().find(chat=>chat.id===localStorage.getItem('mritha:active')));}
catch{openThread();}
warmUp();

