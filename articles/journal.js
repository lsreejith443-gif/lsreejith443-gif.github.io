const main=document.querySelector('main')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let posts=[]
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const meta=p=>`<div class="meta">${esc(p.topic)} <span>· &nbsp;${new Date(p.date+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})} &nbsp; · &nbsp; ${Math.ceil(p.body.trim().split(/\s+/).length/200)} min read</span></div>`
function cards(list){
 return list.map(p=>`<a href="#read/${p.id}"><div class="cover"><img alt="" src="${esc(p.image)}"></div>${meta(p)}<h3>${esc(p.title)}</h3></a>`).join('')||(posts.length?'No articles found.':'No articles published yet.')
}
function reader(p){
 return `<article><a class="all" href="#articles">← All articles</a>${meta(p)}<h1>${esc(p.title)}</h1><img src="${esc(p.image)}" alt="">${p.body.trim().split(/\n\s*\n/).map(block=>{
 const tag=block.startsWith('## ')?'h2':block.startsWith('> ')?'blockquote':'p'
 return '<'+tag+'>'+esc(block.replace(/^(##|>) /,''))+'</'+tag+'>'
 }).join('')}${posts.length>1?'<a class="all" href="#read/'+posts[(posts.indexOf(p)+1)%posts.length].id+'">Next article →</a>':''}</article>`
}
function show(){

 const [page,id]=(location.hash.slice(1)||'home').split('/')
 const post=posts.find(p=>p.id===id)
 document.title=(post?post.title+' — ':'')+'Ink & Tide — Sreejith L'
 document.querySelectorAll('nav a').forEach(a=>{
 if(a.hash==='#'+(page==='read'?'articles':page))a.setAttribute('aria-current','page')
 else a.removeAttribute('aria-current')
 })
 if(page==='home'){
 main.innerHTML=`<div class="hero"><div class="wrap"><h1>Ink <em>&amp;</em> Tide</h1></div></div>
 ${posts.length?`<section class="wrap"><div class="row"><h2>Articles</h2><a class="all" href="#articles">View all <span>→</span></a></div><div class="grid">${cards(posts.slice(0,3))}</div></section>`:""}`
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
 mountScene()
 scrollTo(0,0)
}
fetch('posts.json?rev='+Date.now(),{cache:'no-cache'}).then(r=>r.json()).then(data=>{
 posts=data;show()
 window.onhashchange=()=>document.startViewTransition&&!reduced.matches?document.startViewTransition(show):show()
}).catch(()=>main.textContent='Could not load the journal. Please refresh the page.')
