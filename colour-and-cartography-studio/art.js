(()=>{
'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value;
const styles=[
 ['Firefly','Luminous points on dark backgrounds','93a6d9ea3b54478193ba566ab9d8b748'],
 ['Watercolor','Painted washes and edges','936edb7f57334763a8247d1019a9de51'],
 ['Pen and Ink','Illustrated linework','236a170ca687438d83fef046297d243f'],
 ['Sketch','Hand-drawn marks','365ce8ecdaa242ce9aabcd1668f8f660'],
 ['Hachure','Engraved terrain strokes','87abe491604e45629e562903450947b7'],
 ['Imhof','Relief and atmospheric colour','1f25b31793cd4e7391b0cd51b9b79783'],
 ['Paper Cut','Layered paper relief','6c01b3d015ce40eca7846941d6313fe8'],
 ['Cross Stitch','Embroidered symbols','16d986275e62408fa1027dee5b257028']
];
for(const [title,note,id] of styles){
 const a=document.createElement('a');a.href='https://www.arcgis.com/home/item.html?id='+id;
 a.target='_blank';a.rel='noopener noreferrer';a.textContent=title+' ↗';
 const sub=document.createElement('small');sub.textContent=note;a.append(sub);$('styleItems').append(a);
}
$('styleBtn').onclick=()=>$('styleShelf').showModal();
for(const opt of $('treatment').options){
 const b=document.createElement('button');b.textContent=opt.text;
 b.onclick=()=>{$('styleShelf').close();$('treatment').value=opt.value;$('mapBtn').click()};
 $('effectBtns').append(b);
}
// Read only transport and hydrography from Mapbox vector tiles.
function reader(bytes){
 let i=0;
 function number(){
  let result=0,k=1;while(i<bytes.length&&k<2**70){
   const b=bytes[i++];result+=(b&127)*k;if(b<128)return result;k*=128;
  }throw Error('Invalid vector tile');
 }
 function fields(){
  const map={};while(i<bytes.length){
   const key=number(),wire=key&7,id=key>>3;
   if(wire===1||wire===5){i+=wire===1?8:4;continue}
   let v;if(!wire)v=number();else if(wire===2){const n=number();v=bytes.subarray(i,i+n);i+=n}else throw Error('Unknown tile encoding');
   (map[id]??=[]).push(v);
  }return map;
 }
 return {fields,number,more:()=>i<bytes.length};
}
function streets(bytes,ox,oy){
 const decode=b=>new TextDecoder().decode(b),result=[];
 const zig=n=>n&1?-(n+1)/2:n/2;
 for(const part of reader(bytes).fields()[3]||[]){
  const layer=reader(part).fields(),name=decode(layer[1][0]),extent=layer[5]?.[0]||4096;
  if(!['water','waterway','transportation'].includes(name))continue;
  const keys=(layer[3]||[]).map(decode),values=(layer[4]||[]).map(b=>decode(reader(b).fields()[1]?.[0]));
  for(const f of layer[2]||[]){
   const item=reader(f).fields();if(!item[4]||item[3]?.[0]===1)continue;
   const tags=reader(item[2]?.[0]||[]);let kind='';
   while(tags.more()){const k=keys[tags.number()],v=values[tags.number()];if(k==='class')kind=v}
   const rank=name==='water'?0:name==='waterway'?1:['motorway','trunk','primary'].includes(kind)?5:['secondary','tertiary'].includes(kind)?4:['minor','residential','unclassified'].includes(kind)?3:2;
   const path=new Path2D(),cmd=reader(item[4][0]);let x=0,y=0;
   while(cmd.more()){
    const h=cmd.number(),id=h&7,count=h>>3;
    if(id===7){path.closePath();continue}
    for(let k=0;k<count;k++){x+=zig(cmd.number());y+=zig(cmd.number());path[id===1?'moveTo':'lineTo'](ox+x/extent,oy+y/extent)}
   }
   result.push([rank,path,ox,oy]);
  }
 }
 return result;
}
const poster=$('poster'),g=poster.getContext('2d'),pi=Math.PI,rad=pi/180;
let geo,mode=0,serial=0,roadMap,brisbane,terrain,region,marks=[],land,frame,statusText;
const presets=[null,['#264653','#287271','#2A9D8F','#8AB17D'],['#501635','#B4442D','#E68952','#FFCE72'],['#171C58','#1648BD','#859BFF','#AECE40'],['#1D292F','#536069','#818D91','#B4AB97']];
const setText=(id,t)=>$(id).textContent=t;
const status=t=>{statusText=t;setText('artStatus',t)};
const cityName=c=>c[0]+' · '+c[1]+' ('+c[3]+', '+c[2]+')';
function init(){
 geo=window.geography;
 for(const [code,name] of [...geo.countries].sort((a,b)=>a[1].localeCompare(b[1])))$('region').add(new Option(name,code));
 $('place').oninput=()=>{
  const q=val('place').trim().toLowerCase(),list=$('cityList');list.replaceChildren();
  if(!q)return;
  for(const c of geo.cities){
   if(cityName(c).toLowerCase()===q){$('alat').value=c[3];$('alon').value=c[2];return}
   if(c[0].toLowerCase().includes(q)&&list.children.length<40)list.append(new Option(cityName(c)));
  }
 };
}
$('artBtn').onclick=()=>{
 if(!geo)init();
 $('art').showModal();if(!roadMap)choose(0);else draw();
};
$('art').onclose=()=>{if($('art').open)return;serial++;$('locate').disabled=false};
const coords=(lat,lon,z)=>{
 const n=2**z;return [(lon+180)/360*n,(1-Math.asinh(Math.tan(lat*rad))/pi)/2*n];
};
function example(){
 serial++;$('locate').disabled=false;
 if(mode===0){
  if(!brisbane)brisbane=geo.tiles.flatMap((s,i)=>streets(Uint8Array.from(atob(s),c=>c.charCodeAt(0)),Math.floor(i/2),i%2)).sort((a,b)=>a[0]-b[0]);
  roadMap={paths:brisbane,x:1.192,y:.518,span:.96};
 }else terrain=geo.dem;
 const [name,lat,lon]=mode?['Everest',27.988,86.925]:['Brisbane',-27.47,153.026];
 $('artName').value=name;$('place').value='';$('alat').value=lat;$('alon').value=lon;
 frame=lat.toFixed(3)+'°  /  '+lon.toFixed(3)+'°';
 $('area').selectedIndex=1;
 draw();
}
function choose(i){
 serial++;mode=i;$('locate').disabled=false;
 [...$('formats').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 $('localArt').hidden=i>1;$('regionArt').hidden=i<2;
 const [a,b,x,y]=[['Street weight','Street detail',40,83],['Vertical relief','Number of ridges',52,48],['River weight','Tributary detail',47,86],['Tower height','Viewing angle',52,50]][i];
 setText('aLabel',a);setText('bLabel',b);$('strength').value=x;$('detail').value=y;
 setText('provider',i?'AWS Terrain Tiles':'OpenFreeMap');
 $('area').replaceChildren(...(i?['Regional','Mountain','Summit']:['Metro','City centre','Neighbourhood']).map((s,j)=>new Option(s,(i?8:12)+j)));
 if(i<2)example();
 else{
  $('region').value=i===2?'BRA':'IND';setRegion();
 }
}
[...$('formats').children].forEach((b,i)=>b.onclick=()=>choose(i));
$('artReset').onclick=example;
$('locate').onclick=async()=>{
 const lat=+val('alat'),lon=+val('alon'),z=+val('area'),q=val('place').trim();
 if(q&&!geo.cities.some(c=>cityName(c)===q)){
  const match=geo.cities.find(c=>c[0].toLowerCase()===q.toLowerCase());
  if(!match)return status('Select a search result or clear the search and enter coordinates.');
  $('place').value=cityName(match);$('alat').value=match[3];$('alon').value=match[2];return $('locate').onclick();
 }
 if(!val('alat')||!val('alon')||Math.abs(lat)>85||Math.abs(lon)>180)return status('Enter latitude from −85 to 85 and longitude from −180 to 180.');
 const token=++serial;status('Loading geography…');$('locate').disabled=true;
 const [x,y]=coords(lat,lon,z),left=Math.floor(x-.5),top=Math.floor(y-.5);
 try{
  const fetchTile=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Tile unavailable');return r};
  const template=mode===0?(await (await fetchTile('https://tiles.openfreemap.org/planet')).json()).tiles[0]:'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  if(!template.startsWith(mode===0?'https://tiles.openfreemap.org/':'https://s3.amazonaws.com/'))throw Error();
  const tmp=document.createElement('canvas');tmp.width=tmp.height=512;const ctx=tmp.getContext('2d');
  const pieces=await Promise.all([0,1,2,3].map(async i=>{
   const a=i%2,b=Math.floor(i/2),n=2**z;
   const r=await fetchTile(template.replace('{z}',z).replace('{x}',(left+a+n)%n).replace('{y}',top+b));
   if(token!==serial)return [];
   if(!mode)return streets(new Uint8Array(await r.arrayBuffer()),a,b);
   const bitmap=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});ctx.drawImage(bitmap,a*256,b*256);bitmap.close();return [];
  }));
  if(token!==serial)return;
  if(!mode){
   const paths=pieces.flat().sort((a,b)=>a[0]-b[0]);if(!paths.some(p=>p[0]>1))return status('No roads here. Try a different area. Previous poster retained.');
   roadMap={paths,x:x-left,y:y-top,span:.98};
  }else{
   const pixels=ctx.getImageData(Math.round((x-left-.5)*256),Math.round((y-top-.5)*256),256,256).data;
   terrain=Array.from({length:65536},(_,i)=>pixels[4*i]*256+pixels[4*i+1]-32768);
  }
  $('artName').value=q.split(' · ')[0]||(mode?'Ridgelines':'City streets');frame=lat.toFixed(3)+'°  /  '+lon.toFixed(3)+'°';draw();
 }catch{if(token===serial)status('Could not load online tiles. The previous poster is unchanged. Try Example for offline data.')}
 finally{if(token===serial)$('locate').disabled=false}
};
$('region').onchange=setRegion;
function setRegion(){
 region=geo.countries.find(c=>c[0]===val('region'));
 $('artName').value=region[1];land=region[2];
 setText('regionNote',mode===2?'Natural Earth river lines clipped to the selected outline. Colour varies by river rank.':'An oblique view of populated places. Tower height scales with the square root of the city estimate. Hover or tap to inspect.');
 draw();
}
let W,H,paper,ink,C,a,b;
function route(points,project){
 const p=new Path2D();for(const [lon,lat] of points)p.lineTo(...project(lon,lat));return p;
}
function paintStreets(){
 const {paths,x,y,span}=roadMap,k=Math.max(W,H)/span;
 g.translate(W/2-k*x,H/2-k*y);g.scale(k,k);g.lineCap='round';
 let count=0;
 for(const [rank,path,ox,oy] of paths){
  if(rank>=2&&rank<5-Math.round(b*3))continue;
  g.save();g.beginPath();g.rect(ox,oy,1,1);g.clip();
  if(!rank){g.fillStyle=C.at(-1);g.globalAlpha=.58;g.fill(path,'evenodd')}
  else{g.strokeStyle=rank===1?C.at(-1):C[Math.floor((5-rank)*(C.length-1)/4)];
   g.lineWidth=[0,1,.45,.85,1.8,3][rank]*(.3+a*2.7)/k;g.stroke(path);count++}
  g.restore();
 }
 status(count+' line features in the loaded tiles · '+frame);
}
function paintRidges(){
 const rows=25+Math.round(b*115),low=Math.min(...terrain),high=Math.max(...terrain);
 const amp=H*(.08+a*.53);
 g.lineWidth=Math.min(2.5,H/rows*.25);g.lineJoin='round';
 for(let i=0;i<rows;i++){
  const t=i/(rows-1),p=new Path2D();
  for(let j=0;j<256;j++){
   const h=(terrain[Math.round(255*t)*256+j]-low)/Math.max(1,high-low);
   p.lineTo(j*W/255,amp+(H-amp)*t-h*amp);
  }
  g.strokeStyle=C[Math.min(C.length-1,Math.floor(t*C.length))];g.stroke(p);
  p.lineTo(W,H+5);p.lineTo(0,H+5);g.fillStyle=paper;g.fill(p);
 }
 status(rows+' ridges · '+low.toLocaleString()+' to '+high.toLocaleString()+' m · '+frame);
}
function paintRegion(){
 const rings=land,cols=mode===3,theta=cols?(b-.5)*pi*.86:0,tilt=cols?.58:1;
 // Centre longitudes on the largest ring to limit antimeridian distortion.
 const big=rings.reduce((x,y)=>x.length>y.length?x:y);
 const ref=big[0][0],cos=Math.max(.2,Math.cos(rad*big.reduce((v,p)=>v+p[1],0)/big.length));
 const rotate=(lon,lat)=>{
  const x=((lon-ref+540)%360-180)*cos;
  return [x*Math.cos(theta)+lat*Math.sin(theta),(x*Math.sin(theta)-lat*Math.cos(theta))*tilt];
 };
 let l=Infinity,r=-Infinity,t=Infinity,d=-Infinity;
 for(const ring of rings)for(const p of ring){const [x,y]=rotate(...p);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y)}
 const head=cols?H*(.08+a*.36):0,k=Math.min((W-24)/(r-l),(H-head-24)/(d-t));
 const project=(lon,lat)=>{const [x,y]=rotate(lon,lat);return [W/2+(x-(r+l)/2)*k,(H+head)/2+(y-(t+d)/2)*k]};
 const shape=new Path2D();for(const ring of rings){const p=route(ring,project);p.closePath();shape.addPath(p)}
 g.fillStyle=ink;g.globalAlpha=.07;g.fill(shape);g.globalAlpha=.48;g.strokeStyle=ink;g.lineWidth=1.25;g.stroke(shape);g.globalAlpha=1;
 if(!cols){
  g.clip(shape);g.lineJoin='round';g.lineCap='round';
  let count=0;
  const edges=rings.flat(),xs=edges.map(p=>p[0]),ys=edges.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  for(const [rank,pts] of geo.rivers){
   if(rank>2+Math.round(b*11)||!pts.some(([x,y])=>x>=minX&&x<=maxX&&y>=minY&&y<=maxY))continue;
   g.strokeStyle=C[Math.min(C.length-1,Math.floor(Math.max(0,rank-1)/11*C.length))];
   g.lineWidth=(.45+3*a)*Math.max(.42,2.4-rank*.19);g.stroke(route(pts,project));count++;
  }
  status(count?'River networks · Natural Earth 1:10m · small streams may be absent.':'No river lines available at this detail. Try another region or increase detail.');
 }else{
  const points=geo.cities.filter(c=>c[1]===region[0]&&c[4]>0).map(c=>[...project(c[2],c[3]),c]).sort((p,q)=>p[1]-q[1]);
  const max=Math.max(1,...points.map(p=>p[2][4]));
  for(const [x,y,c] of points){
   const f=Math.sqrt(c[4]/max),h=Math.max(2,f*head),w=3+9*f;
   const colour=C[Math.min(C.length-1,Math.floor(f*C.length))];
   function face(vertices,fill){g.beginPath();for(const [u,v] of vertices)g.lineTo(x+u,y+v);g.closePath();g.fillStyle=fill;g.fill()}
   const left=[[-w,0],[0,w/2],[0,w/2-h],[-w,-h]],right=[[0,w/2],[w,0],[w,-h],[0,w/2-h]];
   const top=[[0,w/2-h],[w,-h],[0,-w/2-h],[-w,-h]];
   for(const s of [left,right,top])face(s,colour);
   face(right,'#0005');face(top,'#fff6');marks.push({x,y,h,w,c});
  }
  status(points.length?points.length+' places · tallest tower '+max.toLocaleString()+' people · city estimates, not gridded density.':'No city estimates here. Try a larger country.');
 }
}
function draw(){
 const [width,height]=[[1000,1320],[1100,1100],[1440,960]][$('ratio').selectedIndex];
 poster.width=width*2;poster.height=height*2;g.scale(2,2);marks=[];
 paper=['#F8F5EB','#102536','#fff'][$('aPaper').selectedIndex];ink=paper==='#102536'?'#EFF5EE':'#183342';
 C=(presets[$('coloursArt').selectedIndex]||studio.colours()).slice();
 if(paper==='#102536')C=C.map(h=>'#'+h.slice(1).match(/../g).map(n=>Math.round(parseInt(n,16)*.74+66).toString(16).padStart(2,'0')).join(''));
 a=+val('strength')/100;b=+val('detail')/100;
 const title=$('caption').checked;
 W=width-96;H=height-(title?235:102);
 g.fillStyle=paper;g.fillRect(0,0,width,height);
 g.save();g.translate(48,40);g.beginPath();g.rect(0,0,W,H);g.clip();
 if(!mode)paintStreets();else if(mode===1)paintRidges();else paintRegion();
 g.restore();g.fillStyle=ink;g.textAlign='center';
 if(title){
  g.font='600 58px Georgia,serif';g.fillText(val('artName'),width/2,height-106,W);
  g.font='600 17px Arial';g.fillText(['CITY STREETS   /   '+frame,'RIDGELINES   /   '+frame,'RIVER NETWORK   /   '+region?.[1],'CITY POPULATION   /   HEIGHT ∝ √POPULATION'][mode],width/2,height-65,W);
 }
 const credit=['OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors · openstreetmap.org/copyright','Terrain Tiles · Mapzen / AWS · NASA SRTM, USGS & contributors · github.com/tilezen/joerd','Natural Earth · Rivers and lake centerlines','Natural Earth · Populated places · POP_MAX estimates'][mode];
 g.font='15px Arial';g.fillText(credit,width/2,height-23,W);
 $('artCredit').innerHTML=['<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>','<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles sources and attribution</a>','<a href="https://www.naturalearthdata.com/">Natural Earth</a>','<a href="https://www.naturalearthdata.com/">Natural Earth</a>'][mode].replaceAll('<a ','<a target="_blank" rel="noopener" ');
 setText('dimensions',poster.width+' × '+poster.height);
}
poster.onpointermove=poster.onpointerdown=e=>{
 if(mode!==3)return;
 const rect=poster.getBoundingClientRect(),x=(e.clientX-rect.left)*poster.width/2/rect.width-48,y=(e.clientY-rect.top)*poster.height/2/rect.height-40;
 const p=marks.findLast(m=>Math.abs(m.x-x)<m.w+5&&y>=m.y-m.h-7&&y<=m.y+7);
 setText('artStatus',p?p.c[0]+' · '+p.c[4].toLocaleString()+' people':statusText);
};
$('design').oninput=draw;
$('artDownload').onclick=()=>{
 const a=document.createElement('a');a.download=(val('artName').replace(/[^a-z0-9_-]+/gi,'-')||'map')+'.png';
 poster.toBlob(blob=>{a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)});
};
})();

