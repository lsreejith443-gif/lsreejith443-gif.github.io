const byId = id => document.getElementById(id);
const prompt = byId('prompt'), status = byId('status'), read = byId('read');
const log = byId('log'), mic = byId('mic'), scroll = byId('scroll');
const history = [];
let engine, busy = false, recognition, listening = false;
const initialStatus = 'First message downloads the model (136 MB).';
const synthesis = window.speechSynthesis;
read.disabled = !synthesis;
read.onchange = () => { if (!read.checked) synthesis?.cancel(); };

function drawPortrait() {
  const ctx = byId('portrait').getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#232c25'; ctx.fillRect(0,0,700,580);
  ctx.fillStyle = '#435044';
  for(let x=12;x<700;x+=24) for(let y=12;y<580;y+=24) ctx.fillRect(x,y,1.5,1.5);
  ctx.save(); ctx.translate(350,273); ctx.rotate(-0.19);
  for(let row=0;row<112;row++){
    const v=(row-55.5)/56, radius=Math.sqrt(1-v*v);
    ctx.beginPath();
    for(let col=0;col<=200;col++){
      const angle=col*Math.PI/200;
      const x=225*radius*Math.cos(angle);
      const y=169*v+radius*(45*Math.sin(2.5*angle+3*v)+28*Math.cos(4*angle-4*v));
      if(col===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.strokeStyle='hsl('+(255+24*row/111)+' 78% '+(68+16*Math.sin(row/111*Math.PI))+'%)';
    ctx.lineWidth=1.75; ctx.stroke();
  }
  ctx.restore();
}
drawPortrait();

function addMessage(role,text){
  const box=document.createElement('div'), label=document.createElement('b'), body=document.createElement('span');
  box.className='message '+role; label.textContent=role==='user'?'You':'Mira'; body.textContent=text;
  box.append(label,body); log.append(box); scroll.scrollTop=scroll.scrollHeight;
  return body;
}
function lock(value){
  busy=value; byId('send').disabled=value || listening;
  mic.disabled=value || !recognition;
}
function resetWorker(){ engine?.terminate(); engine=null; }
function send(){
  const text=prompt.value.trim();
  if(!text || busy || listening) return;
  synthesis?.cancel(); byId('welcome').hidden=true;
  const user=addMessage('user',text), reply=addMessage('assistant','…');
  prompt.value=''; lock(true); status.textContent='Loading local model…';
  function fail(message){
    resetWorker(); user.parentNode.remove(); reply.parentNode.remove();
    byId('welcome').hidden=history.length>0;
    if(!prompt.value) prompt.value=text;
    status.textContent='Couldn’t reply. '+message;
    lock(false);
  }
  try {
    engine ??= new Worker(new URL('./engine.js',import.meta.url),{type:'module'});
    engine.onerror=()=>fail('Check your connection and try again.');
    engine.onmessage=({data})=>{
      if(data.error){fail(data.error);return;}
      if(data.status) status.textContent=data.status;
      if(data.chunk){if(reply.textContent==='…') reply.textContent='';reply.textContent+=data.chunk;scroll.scrollTop=scroll.scrollHeight;}
      if(data.answer){
        reply.textContent=data.answer;
        history.push({role:'user',content:text},{role:'assistant',content:data.answer});
        lock(false);status.textContent='Reply ready.';scroll.scrollTop=scroll.scrollHeight;
        if(read.checked && synthesis) synthesis.speak(new SpeechSynthesisUtterance(data.answer));
      }
    };
    engine.postMessage([...history.slice(-8),{role:'user',content:text}]);
  } catch(error){fail(error.message);}
}
document.querySelector('form').onsubmit=event=>{event.preventDefault();send();};
prompt.onkeydown=event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();send();}};
byId('ideas').onclick=event=>{if(event.target.tagName==='BUTTON'){prompt.value=event.target.textContent;send();}};
byId('fresh').onclick=()=>{
  if(listening) recognition.abort();
  synthesis?.cancel(); if(busy) resetWorker();history.length=0;log.replaceChildren();
  prompt.value='';byId('welcome').hidden=false;status.textContent=initialStatus;lock(false);prompt.focus();
};
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognition){
  recognition=new SpeechRecognition(); recognition.lang='en-US';
  mic.title='Your browser may send audio to its speech service. Review the transcript before sending.';
  mic.onclick=()=>{
    if(listening){recognition.stop();return;}
    synthesis?.cancel();
    try{recognition.start();}catch{status.textContent='Microphone unavailable. Try again or type a message.';}
  };
  recognition.onstart=()=>{listening=true;lock(false);mic.textContent='■ Stop dictation';status.textContent='Listening…';};
  recognition.onresult=event=>{prompt.value=(prompt.value+' '+event.results[0][0].transcript).trim().slice(0,3000);status.textContent='Review your message, then send.';};
  recognition.onerror=event=>{status.textContent='Dictation ended ('+event.error+'). You can type your message.';};
  recognition.onend=()=>{listening=false;lock(busy);mic.textContent='◉ Dictate';if(status.textContent==='Listening…')status.textContent='Dictation ended.';prompt.focus();};
}else{mic.disabled=true;mic.textContent='Dictation unavailable';}
