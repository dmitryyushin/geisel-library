window.finishCampus=async function(T,mobile,images){
 const loader=new T.TextureLoader(),maps={}
 await Promise.all(Object.entries(images).map(async([key,data])=>{
  const t=maps[key]=await loader.loadAsync('data:image/webp;base64,'+data)
  t.flipY=false;t.name=key
  if(key.startsWith('light')){
   t.channel=1;t.generateMipmaps=false;t.minFilter=T.LinearFilter
  }else{
   t.colorSpace=T.SRGBColorSpace;t.anisotropy=mobile?2:4
  }
 }))
 for(const [k,c] of Object.entries({board:'#dedede',slab:'#e6e6e6',relief:'#8080ff',rough:'#cccccc'})){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1
  const ctx=canvas.getContext('2d');ctx.fillStyle=c;ctx.fillRect(0,0,1,1)
  const t=maps[k]=new T.CanvasTexture(canvas);t.name=k;t.flipY=false
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/3.6)
  t.offset.y=1-1/3.6;t.anisotropy=mobile?2:8
 }
 window.campusDetail=async files=>{
  await Promise.all(Object.entries(files).map(async([k,data])=>{
   const t=maps[k],tex=await loader.loadAsync('data:image/webp;base64,'+data)
   t.dispose();t.image=tex.image;t.needsUpdate=true
  }))
  window.campus.updateDetails()
 }
 const cache=new Map()
 return (o)=>{
  const terrain=o.name.startsWith('Terrain')
  let old=o.material,k=o.userData.lightAtlas,n=old.name,key=old.uuid+'/'+k+'/'+o.isInstancedMesh+'/'+!!o.geometry.attributes.uv+'/'+terrain
  if(cache.has(key))return o.material=cache.get(key)
  let m=o.material=old.clone()
  cache.set(key,m)
  if(o.name==='Garden'){m.color.setRGB(.036,.030,.013)}
  if(/^(glass|mirror)$/.test(n)){
   const upper=n==='glass'
   m=o.material=new T.MeshStandardMaterial({name:n,roughness:upper?.063:.082,metalness:upper?.92:.94,color:upper?0x9eb8d3:0x848e88,transparent:upper,opacity:upper?.81:1,depthWrite:!upper})
   cache.set(key,m)
  }
  if(/^(cast|pier|core|wall|edge)$/.test(n)){
   m.map=maps.board;m.normalMap=maps.relief;m.normalScale.set(.84,-.84)
   m.roughness=1;m.roughnessMap=maps.rough
  }else if(/^(deck|walk|roof|snake)$/.test(n))m.map=maps.slab
  else if(/^(soil|grove|grass|plant|asphalt|gravel)$/.test(n)&&o.geometry.attributes.uv){
   m.map=maps.rough
   m.onBeforeCompile=s=>{
    s.fragmentShader=`
    float groundHash(vec2 p){
     vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
     a+=dot(a,a.yzx+33.33);
     return fract((a.x+a.y)*a.z);
    }
    float variation(vec2 uv){
     vec2 p=floor(uv),t=fract(uv);t=t*t*(3.-2.*t);
     return mix(mix(groundHash(p),groundHash(p+vec2(1.,0.)),t.x),
                mix(groundHash(p+vec2(0.,1.)),groundHash(p+vec2(1.)),t.x),t.y)-.5;
    }
    `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 uvLand=vMapUv*3.6;
    float mottling=.32*variation(uvLand*.144)+.22*variation(uvLand*.68)+.17*variation(uvLand*2.8);
    float detail=1.-smoothstep(.06,.32,length(fwidth(uvLand)));
    diffuseColor.rgb*=vec3(.97,.98,.93)+vec3(1.,.75,.61)*(mottling+detail*.32*variation(uvLand*8.6));`)
   }
  }
  if(terrain&&/^(walk|snake|grass|soil|grove|asphalt|gravel)$/.test(n)){
   const concrete=n==='walk'||n==='snake',grass=n==='grass',soil=n==='soil'||n==='grove'||n==='gravel';
   m.customProgramCacheKey=()=> 'campus-ground-v2-'+n;
   m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 worldGround;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldGround=position.xz;');
    s.fragmentShader=`varying vec2 worldGround;
    float landHash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float landNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(landHash(i),landHash(i+vec2(1.,0.)),f.x),mix(landHash(i+vec2(0.,1.)),landHash(i+vec2(1.,1.)),f.x),f.y);}
    `+s.fragmentShader.replace('#include <map_fragment>',`
     vec3 groundBase=diffuseColor.rgb;
     #include <map_fragment>
     vec2 gp=worldGround;
     float distanceGround=length(vViewPosition);
     float closeGround=(1.-smoothstep(18.,65.,distanceGround));
     float grainFade=1.-smoothstep(.012,.065,length(fwidth(gp)));
     float macro=landNoise(gp*.44);
     float patches=landNoise(gp*2.7);
     float grit=landNoise(gp*${grass?'vec2(17.,31.)':'37.'});
     float fine=(grit-.5)*grainFade;
     float groundHeight=0.;
     ${concrete?`
      // The central Library Walk is light jointed concrete; the confirmed
      // sloping flanks have darker, aggregate-rich footpath surfacing.
      float side=${n==='walk'?'smoothstep(5.05,6.35,abs(gp.x))*smoothstep(39.,41.5,gp.y)*(1.-smoothstep(53.5,56.5,gp.y))*(1.-smoothstep(19.,23.,abs(gp.x)))':'0.'};
      vec3 aggregate=groundBase*vec3(.60,.62,.62)*(.87+.22*patches+.16*fine);
      diffuseColor.rgb=mix(diffuseColor.rgb*(.96+.07*macro+.075*fine),aggregate,side);
      groundHeight=(fine*.0022+(.5-patches)*.0015)*(1.+side*.75)*closeGround;
     `:grass?`
      // Closely mown grass: distinct mottling, narrow blade texture and
      // gentle furrows without extra ground-cover draw calls.
      vec3 turf=mix(vec3(.67,.87,.49),vec3(1.05,1.09,.85),macro*.72+patches*.28);
      diffuseColor.rgb*=turf*(.96+.24*fine+.07*(patches-.5));
      // Low planted islands with gravel, around the actual photo 49 flanks.
      vec2 bedp=vec2(abs(gp.x),gp.y);
      float bedD=min(min(length((bedp-vec2(17.,58.5))/vec2(4.,2.4)),length((bedp-vec2(26.,59.))/vec2(5.1,2.7))),length((bedp-vec2(33.,65.4))/vec2(4.8,2.7)));
      float bed=1.-smoothstep(.72,1.12,bedD+(patches-.5)*.23+(macro-.5)*.28);
      vec3 dry=mix(vec3(.135,.108,.073),vec3(.30,.26,.18),macro*.58+patches*.42)*(1.+.35*fine);
      diffuseColor.rgb=mix(diffuseColor.rgb,dry,bed);
      groundHeight=(fine*mix(.009,.013,bed)+(patches-.5)*.003)*closeGround;
     `:soil?`
      // Dry soil / mulch: granular, warmer and rougher than mown grass.
      float pebbles=smoothstep(.57,.84,grit)*grainFade;
      diffuseColor.rgb*=mix(vec3(.71,.61,.48),vec3(1.12,1.,.79),macro*.6+patches*.4)*(1.+.21*fine+.15*pebbles);
      groundHeight=(fine*.018+pebbles*.005+(patches-.5)*.005)*closeGround;
     `:`
      diffuseColor.rgb*=.91+.14*macro+.11*fine;
      groundHeight=fine*.003*closeGround;
     `}
    `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     // Derivative bump in view space, attenuated by distance and footprint.
     vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
     vec3 r1=cross(sy,normal),r2=cross(normal,sx);
     float det=dot(sx,r1)*faceDirection;
     vec3 grad=sign(det)*(dFdx(groundHeight)*r1+dFdy(groundHeight)*r2);
     if(abs(det)>1e-10)normal=normalize(abs(det)*normal-grad);
    `);
   }
  }
  if(o.isInstancedMesh&&/^(canopy|understory|spray)$/.test(n)){
   const herb=n==='understory',extra=n==='spray'
   m.side=T.DoubleSide;m.shadowSide=T.DoubleSide
   m.map=maps.foliage;m.alphaTest=.32;m.alphaToCoverage=true;m.transparent=false
   m.roughness=1;m.metalness=0
   m.customProgramCacheKey=()=> 'grove-'+n
   m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 leafTone;\n'+(extra?'attribute vec3 bud;\n':'')+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 origin=instanceMatrix[3].xyz;
     float seed=fract(sin(dot(origin.xz,vec2(4.333,7.011)))*232.53);
     leafTone=mix(vec3(.64,.79,.78),vec3(1.28,1.03,.73),seed)*${herb?'(.46+.74*clamp(position.y,0.,1.))':'(.46+.76*position.y)'};
     ${extra?'transformed=mix(position,bud,smoothstep(LOD0,LOD1,distance(cameraPosition,origin)));'.replace('LOD0',mobile?'54.0':'76.0').replace('LOD1',mobile?'84.0':'117.0'):''}`)
    s.fragmentShader='varying vec3 leafTone;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     diffuseColor.rgb*=leafTone;`).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
     vec3 N=inverseTransformDirection(normal,viewMatrix)*faceDirection;
     N=normalize(vec3(N.x*.48, .82+abs(N.y)*.38, N.z*.48));
     normal=normalize(mat3(viewMatrix)*N);`).replace('vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;', 'vec3 totalSpecular = (reflectedLight.directSpecular + reflectedLight.indirectSpecular)*0.08;')
   }
  }
  if(n==='sideroxylon'){
   m.roughness=.92
   m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 bark;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbark=position;')
    s.fragmentShader='varying vec3 bark;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float broad=cos(239.*bark.x+4.*sin(27.*bark.y)+sin(251.*bark.z+7.*bark.y));
     float streak=sin(730.*bark.z+2.6*broad+36.*bark.y);
     float close=1.-smoothstep(20.,50.,length(vViewPosition));
     float fine=sin(1601.*bark.x+731.*bark.z+9.*streak+189.*bark.y);
     vec3 pigment=mix(vec3(.48,.46,.41),vec3(1.18,1.34,1.52),smoothstep(-.78,.44,broad+.74*streak));
     diffuseColor.rgb*=mix(vec3(.89,.99,1.07),pigment*(1.+.11*fine),close)*smoothstep(-.19,.15,bark.y);`)
   }
  }
  if(Number.isInteger(k)){
   if(!o.geometry.attributes.uv1)throw new Error('Missing UV1 '+o.name)
   m.lightMap=maps['light'+k];m.lightMapIntensity=0
   m.customProgramCacheKey=()=> 'cycles-direct-indirect'
   m.onBeforeCompile=s=>{
    const term='vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;'
    if(!s.fragmentShader.includes(term))throw new Error('Lighting shader mismatch')
    // Cycles DIFFUSE without COLOR includes sun and indirect, linear radiance / unit albedo.
    // Replace both runtime diffuse terms. Only normal-dependent specular remains live.
    s.fragmentShader=s.fragmentShader.replace(term,`vec3 E=texture2D(lightMap,vLightMapUv).rgb;
    vec3 totalDiffuse=diffuseColor.rgb*(2.0*E*E);`)
   }
  }
  return m
 }
}
