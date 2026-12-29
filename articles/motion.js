// One clock survives navigation so opening an article never restarts the scene.
const art=['tide','blossom','koi'].map(name=>{
 const img=new Image()
 img.src=name+'.webp'
 return img
})
const palettes=[
 ['100f0d','f5e6ca','f26242','42372b','090806','e54a2c','baa98f'],
 ['330911','fff5da','ffcf62','905238','a50000','ffe083','f2c4b6'],
 ['19191b','ffffff','eeeeee','626264','e5e3e2','f5e6ca','c9c9c9']
].map(row=>row.map(hex=>hex.match(/../g).map(pair=>parseInt(pair,16))))
const properties=['base','paper','red','line','sky','mark','dim']
const stage=document.createElement('div')
stage.className='scene'
stage.setAttribute('aria-hidden','true')
const layers=art.map(img=>{
 const layer=document.createElement('div'), sea=document.createElement('canvas')
 sea.width=1942;sea.height=156
 layer.append(img,sea);stage.append(layer)
 return {layer,ctx:sea.getContext('2d')}
})
const particles=document.createElement('canvas')
stage.append(particles)
particles.width=1456;particles.height=607
const brush=particles.getContext('2d')
let elapsed=0,last=0,request,home=true
function mountScene(){
 home=!!document.querySelector('.hero')
 stage.classList.toggle('margin-art',!home)
 ;(home?document.querySelector('.hero'):document.body).prepend(stage)
 paint()
}
function paint(){
 const t=elapsed/1000,phase=Math.floor(t/18)%3,next=(phase+1)%3
 const f=Math.max(0,(t%18-8)/10)
 const mix=f*f*(3-2*f)
 const weights=[0,0,0]
 weights[phase]=1-mix;weights[next]=mix
 const root=document.documentElement.style
 properties.forEach((name,i)=>{
 const rgb=palettes[phase][i].map((v,j)=>Math.round(v+(palettes[next][i][j]-v)*mix))
 root.setProperty('--'+name,'rgb('+rgb.join(',')+')')
 })
 // Feather the moving boundary so two faces never linger over one another.
 const edge=119-mix*145
 const mask='linear-gradient(104deg,transparent '+(edge-18)+'%, black '+(edge+18)+'%)'
 layers.forEach(({layer},i)=>{
 layer.style.opacity=i===phase||i===next?1:0
 layer.style.zIndex=i===next?1:0
 layer.style.maskImage=i===next?mask:'none'
 })
 const light=innerWidth<=680?weights[2]:phase===1?Math.max(0,Math.min(1,(mix-.56)*3.8)):phase===2?1-Math.max(0,Math.min(1,(mix-.56)*3.8)):0
 root.setProperty('--mono',light)
 if(home&&stage.getBoundingClientRect().bottom<0)return
 brush.clearRect(0,0,1456,607)
 weights.forEach((weight,i)=>{
 if(!weight)return
 const img=art[i],ctx=layers[i].ctx
 if(home&&img.naturalWidth&&i!==2){
 for(let y=0;y<156;y+=2){
 const dx=y/156*(14*Math.sin(2*t+y*.042)+6*Math.cos(t*2.8-y*.11))
 ctx.drawImage(img,0,653+y,1942,2,dx,y,1942,2)
 }
 }
 for(let n=0;n<23;n++){
 const a=t*.65+n*17,v=(t*(.043+n%4*.009)+n*.31)%1
 brush.save()
 brush.translate(720+(n*347%865)-200*v+55*Math.sin(a),(i===2?1-v:v)*607)
 brush.globalAlpha=weight*Math.sin(v*Math.PI)*.86
 if(i===2){
 brush.strokeStyle='#121214';brush.lineWidth=1.4
 brush.beginPath();brush.arc(0,0,3+n%10,0,Math.PI*2);brush.stroke()
 brush.fillStyle='white';brush.fillRect(-2,-3,3,3)
 }else{
 brush.rotate(a*1.7);brush.scale(.5+n%5*.18,Math.cos(a))
 brush.fillStyle=i?'#ffbccc':n%3?'#d4421c':'#ffaf58'
 brush.beginPath();brush.moveTo(-11,0)
 if(i){brush.bezierCurveTo(0,-11,14,-10,9,-1);brush.bezierCurveTo(14,7,0,11,-11,0)}
 else{brush.quadraticCurveTo(-2,-8,11,0);brush.quadraticCurveTo(1,6,-11,0)}
 brush.fill()
 }
 brush.restore()
 }
 })
}
function tick(now){
 request=requestAnimationFrame(tick)
 if(now-last<40)return
 elapsed+=Math.min(now-last,100);last=now;paint()
}
const preference=matchMedia('(prefers-reduced-motion: reduce)')
function motion(){
 cancelAnimationFrame(request)
 if(preference.matches){elapsed=0;paint()}
 else request=requestAnimationFrame(tick)
}
preference.onchange=motion
Promise.allSettled(art.map(img=>img.decode())).then(motion)

