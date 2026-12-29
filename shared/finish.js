window.finishCampus=(T,mats,mobile)=>{
 let seed=9701
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function tile(type){
  let c=document.createElement('canvas'),s=c.width=c.height=mobile?256:512,ctx=c.getContext('2d')
  ctx.fillStyle='#eee';ctx.fillRect(0,0,s,s)
  for(let n=4;n<=s;n*=2){
   let src=document.createElement('canvas');src.width=src.height=n
   let b=src.getContext('2d'),d=b.createImageData(n,n)
   for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=rnd()*255;d.data[i+3]=255}
   b.putImageData(d,0,0);ctx.globalAlpha=(n===s?.17:.053)*(type=='land'?2:1);ctx.drawImage(src,0,0,s,s)
  }
  ctx.globalAlpha=1
  if(type=='cast'){
   for(let x=0;x<s;x+=s/24){ctx.fillStyle='rgba(50,41,33,'+rnd()*.059+')';ctx.fillRect(x,0,s/24,s)}
   ctx.fillStyle='#867f76';for(let i=0;i<s;i+=s/3)ctx.fillRect(i,0,.8,s)
   for(let i=s/6;i<s;i+=s/3)for(let y=s/12;y<s;y+=s/6){ctx.beginPath();ctx.arc(i,y,s*.004,0,7);ctx.fill()}
  }else if(type=='pave'){ctx.fillStyle='#8c8781';for(let j=0;j<s;j+=s/2){ctx.fillRect(0,j,s,1.3);ctx.fillRect(j,0,1.3,s)}}
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=mobile?2:8;return map
 }
 const cast=tile('cast'),pave=tile('pave'),land=tile('land')
 for(let m of mats){
  let n=m.name
  if(/cast|pier|core|wall|edge|roof/.test(n))m.map=cast
  if(/walk|deck|snake/.test(n))m.map=pave
  if(/soil|grove|grass|plant|asphalt/.test(n))m.map=land
  if(m.map){if(!mobile||m.map==cast){m.bumpMap=m.map;m.bumpScale=.022}m.needsUpdate=true}
 }
}
