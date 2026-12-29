const main=document.querySelector('main')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let posts=[], paused=reduced.matches, frame
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const meta=p=>`<div class="meta">${esc(p.topic)} <span>· &nbsp;${new Date(p.date+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})} &nbsp; · &nbsp; ${Math.ceil(p.body.trim().split(/\s+/).length/200)} min read</span></div>`
function cards(list){
 return list.map(p=>`<a href="#read/${p.id}"><div class="cover"><img alt="" src="${esc(p.image)}"></div>${meta(p)}<h3>${esc(p.title)}</h3></a>`).join('')||'No articles found.'
}
function reader(p){
 return `<article><a class="all" href="#articles">← All articles</a>${meta(p)}<h1>${esc(p.title)}</h1><img src="${esc(p.image)}" alt="">${p.body.trim().split(/\n\s*\n/).map(block=>{
 const tag=block.startsWith('## ')?'h2':block.startsWith('> ')?'blockquote':'p'
 return '<'+tag+'>'+esc(block.replace(/^(##|>) /,''))+'</'+tag+'>'
 }).join('')}${posts.length>1?'<a class="all" href="#read/'+posts[(posts.indexOf(p)+1)%posts.length].id+'">Next article →</a>':''}</article>`
}
function show(){
 cancelAnimationFrame(frame)
 const [page,id]=(location.hash.slice(1)||'home').split('/')
 const post=posts.find(p=>p.id===id)
 document.title=(post?post.title+' — ':'')+'Ink & Tide — Sreejith L'
 document.querySelectorAll('nav a').forEach(a=>{
 if(a.hash==='#'+(page==='read'?'articles':page))a.setAttribute('aria-current','page')
 else a.removeAttribute('aria-current')
 })
 if(page==='home'){
 main.innerHTML=`<div class="hero"><div class="scene"><img src="tide.webp" alt=""><canvas></canvas></div><div class="wrap"><div class="over">A personal journal</div><h1>Ink <em>&amp;</em> Tide</h1><p>Notes on AI, code, and the art of building.</p><a class="cta" href="#latest">Explore articles <span>↓</span></a></div><button class="pause"></button></div>
 <section class="wrap" id="latest"><div class="row"><h2>Latest articles</h2><a class="all" href="#articles">View all <span>→</span></a></div><div class="grid">${cards(posts.slice(0,3))}</div></section>`
 main.querySelector('.cta').onclick=e=>{e.preventDefault();document.querySelector('#latest').scrollIntoView({behavior:reduced.matches?'instant':'smooth'})}
 animate()
 }else if(page==='about'){
 main.innerHTML='<article><div class="over">About this journal</div><h1>Sreejith L</h1><p>I’m a computer science student at Mangalam College of Engineering in Kerala. I’m learning how to build machine learning systems, from a virtual fitting room to a study planner that runs in the browser.</p><p>Ink & Tide is where I take one small question from a project and work through it in writing.</p><a class="all" href="https://lsreejith443-gif.github.io/">Visit my portfolio ↗</a></article>'
 }else if(post)main.innerHTML=reader(post)
 else{
 const search=page==='search'
 main.innerHTML=`<section class="wrap"><div class="row"><h2>${search?'Search':'All articles'}</h2></div>${search?'<input type="search" aria-label="Search" placeholder="Search by title, topic or text…">':''}<div class="grid">${cards(posts)}</div></section>`
 if(search){
 const input=main.querySelector('input')
 input.focus()
 input.oninput=()=>main.querySelector('.grid').innerHTML=cards(posts.filter(p=>[p.title,p.topic,p.body].join(' ').toLowerCase().includes(input.value.trim().toLowerCase())))
 }
 }
 scrollTo(0,0)
}
function animate(){
 const c=main.querySelector('canvas'),img=main.querySelector('img'),ctx=c.getContext('2d'),btn=main.querySelector('button')
 c.width=1942;c.height=809
 let last=0,t=0
 function draw(now){
 if(paused||!c.isConnected)return
 frame=requestAnimationFrame(draw)
 if(now-last<33||!img.naturalWidth||scrollY>900)return
 t+=Math.min(60,now-last)/1000;last=now
 ctx.clearRect(0,0,1942,809)
 // Move narrow bands of the wave print with increasing amplitude towards the viewer.
 for(let y=653;y<809;y+=2){
 const u=(y-653)/156
 const dx=u*(14*Math.sin(2*t+y*.042)+6*Math.cos(t*2.8-y*.11))
 ctx.drawImage(img,0,y,1942,2,dx, y,1942,2)
 }
 for(let i=0;i<15;i++){
 const a=t*.55+i*17,v=(t*(.035+i%4*.009)+i*.31)%1
 ctx.save()
 ctx.translate(820+(i*347%1240)-270*v+65*Math.sin(a),v*790)
 ctx.rotate(a*1.7);ctx.scale(.55+i%5*.22,Math.cos(a))
 ctx.globalAlpha=Math.sin(v*Math.PI)*.9
 ctx.fillStyle=i%3?'#d4421c':'#ffaf58'
 ctx.beginPath();ctx.moveTo(-11,0);ctx.quadraticCurveTo(-2,-8,11,0);ctx.quadraticCurveTo(1,6,-11,0);ctx.fill();ctx.restore()
 }
 }
 function update(){
 btn.textContent=paused?'▶':'Ⅱ'
 btn.setAttribute('aria-label',paused?'Play animation':'Pause animation')
 cancelAnimationFrame(frame)
 if(!paused)frame=requestAnimationFrame(draw)
 }
 btn.onclick=()=>{paused=!paused;update()};update()
}
fetch('posts.json',{cache:'no-cache'}).then(r=>r.json()).then(data=>{
 posts=data;show()
 window.onhashchange=()=>document.startViewTransition&&!reduced.matches?document.startViewTransition(show):show()
}).catch(()=>main.textContent='Could not load the journal. Please refresh the page.')
