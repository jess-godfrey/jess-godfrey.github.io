(()=>{
'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value,report=t=>$('issue').textContent=t;
function openTool(map){
 $('photoPanel').hidden=map;$('mapPanel').hidden=!map;
 $('toolTitle').textContent=map?'Map studio':'Palette from photo';
 report('');$('atlas').showModal();if(map){$('mapSearch').value='';mapChoices();if(!scheme&&island)$('look').value='island';draw()}
}
$('photoBtn').onclick=()=>openTool(false);$('mapBtn').onclick=()=>openTool(true);
const canvas=$('picture'),ctx=canvas.getContext('2d',{willReadFrequently:true});
let picks=[];
const hex=rgb=>'#'+Array.from(rgb.slice(0,3),v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase();
function chip(id,colour,text){
 const s=document.createElement('span');s.style.borderColor=colour;s.textContent=text;$(id).append(s);
}
function show(){const update=()=>$('applyPhoto').disabled=picks.length<2;studio.editRows($('samples'),picks,update,true);update()}
document.addEventListener('paste',e=>{
 if(!$('atlas').open||$('photoPanel').hidden)return;
 const img=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
 if(img){e.preventDefault();readPhoto(img)}
});
$('imageFile').onchange=e=>{const f=e.target.files[0];if(f)readPhoto(f);e.target.value=''};
async function readPhoto(f){
 try{
 const img=await createImageBitmap(f),k=Math.min(1,1400/Math.max(img.width,img.height));
 canvas.width=Math.max(1,img.width*k);canvas.height=Math.max(1,img.height*k);
 ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();canvas.hidden=false;extract();
 }catch{report('Choose a readable JPG, PNG or WebP image.')}
};
function extract(){
 if(canvas.hidden)return report('Choose a photo first.');
 const px=ctx.getImageData(0,0,canvas.width,canvas.height).data,bins=new Map();
 for(let i=0;i<px.length;i+=4){
 if(px[i+3]<128)continue;
 const key=(px[i]>>4)*256+(px[i+1]>>4)*16+(px[i+2]>>4);
 if(!bins.has(key))bins.set(key,[0,0,0,0]);
 const b=bins.get(key);for(let j=0;j<3;j++)b[j]+=px[i+j];b[3]++;
 }
 const groups=[...bins.values()].sort((a,b)=>b[3]-a[3]).map(b=>b.slice(0,3).map(x=>x/b[3]));
 const chosen=[],n=Math.max(2,Math.min(20,Math.round(+val('amount')||6)));
 for(const threshold of [54,28,1])for(const b of groups){
 if(chosen.length>=n)break;
 if(chosen.every(a=>Math.hypot(...a.map((x,i)=>x-b[i]))>=threshold))chosen.push(b);
 }
 picks=chosen.map(rgb=>({hex:hex(rgb),name:''}));show();report('Click to add samples. Clear to start picking by hand.');
}
$('auto').onclick=extract;
canvas.onclick=e=>{
 const r=canvas.getBoundingClientRect(),p=ctx.getImageData((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height,1,1).data;
 if(p[3]&&picks.length<40)picks.push({hex:hex(p),name:''});show();
};
$('undo').onclick=()=>{picks.pop();show()};$('clear').onclick=()=>{picks=[];show()};
$('applyPhoto').onclick=()=>{studio.loadPreset({name:val('photoName').trim()||'Photo colours',mode:'qualitative',colours:picks.map(r=>r.hex),names:picks.map(r=>r.name),exact:true});$('atlas').close()};
const feature=(type,coordinates,properties)=>({type:'Feature',geometry:{type,coordinates},properties});
function sample(){
 const a=[];
 for(let i=0;i<48;i++){
 const ring=[];
 for(let j=0;j<=160;j++){
 const t=j*Math.PI/80,r=(49-i)/49*(1+.08*Math.cos(4*t+i*.05)+.13*Math.sin(3*t)+.03*Math.cos(9*t));
 ring.push([145+1.4*r*Math.cos(t)+.25*Math.sin(4*r*Math.sin(t)),-37+r*Math.sin(t)*.8]);
 }
 ring[160]=ring[0];a.push(feature('Polygon',[ring],{Elevation:i*25,demo:true,Zone:'Band '+Math.floor(i/8)}));
 }return a;
}
function parse(text,name){
 if(/\.csv$/i.test(name)){
 const rows=text.trim().split(/\r?\n/).map(line=>line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.trim().replace(/^"|"$/g,'').replaceAll('""','"')));
 const keys=rows.shift(),x=keys.findIndex(k=>/^(lon|lng|longitude)$/i.test(k)),y=keys.findIndex(k=>/^(lat|latitude)$/i.test(k));
 if(x<0||y<0)throw Error('CSV needs lat and lon columns.');
 return rows.filter(r=>r[x]&&r[y]).map(r=>feature('Point',[+r[x],+r[y]],Object.fromEntries(keys.map((k,i)=>[k,r[i]]))));
 }
 if(/\.(kml|gpx)$/i.test(name)){
 const xml=new DOMParser().parseFromString(text,'application/xml'),a=[];
 for(const el of xml.querySelectorAll('Point,LineString,Polygon')){
 const rings=Array.from(el.querySelectorAll('coordinates'),n=>n.textContent.trim().split(/\s+/).map(p=>p.split(',').map(Number)));
 a.push(feature(el.localName,el.localName==='Polygon'?rings:el.localName==='Point'?rings[0][0]:rings[0],{name:el.closest('Placemark')?.querySelector('name')?.textContent||''}));
 }
 for(const el of xml.querySelectorAll('wpt,trkseg,rte')){
 const pos=p=>[+p.getAttribute('lon'),+p.getAttribute('lat')];
 a.push(feature(el.localName==='wpt'?'Point':'LineString',el.localName==='wpt'?pos(el):Array.from(el.querySelectorAll('trkpt,rtept'),pos),{name:el.querySelector('name')?.textContent||''}));
 }return a;
 }
 const obj=JSON.parse(text);return obj.features||[obj.type==='Feature'?obj:feature(obj.type,obj.coordinates,{})];
}
let data=[],zoom=1,dx=0,dy=0,project,styled,legend;
window.posterFeatures=()=>data[0]?.properties?.demo?[]:styled||[];
function load(features){
 let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
 const check=p=>{
 if(Array.isArray(p)&&Array.isArray(p[0]))return p.forEach(check);
 if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)throw Error('Use WGS84 longitude and latitude.');
 l=Math.min(l,p[0]);r=Math.max(r,p[0]);b=Math.min(b,p[1]);t=Math.max(t,p[1]);
 };
 if(!features.length||features.length>30000)throw Error('Choose 1–30,000 features.');
 for(const f of features){
 if(!/^(Multi)?(Polygon|Point|LineString)$/.test(f.geometry?.type))throw Error('Use points, lines or polygons.');check(f.geometry.coordinates);f.properties??={};
 }
 const aspect=Math.max(.01,Math.cos((b+t)*Math.PI/360)),scale=Math.min(850/((r-l)*aspect||.00001),490/(t-b||.00001));
 project=([x,y])=>[450+dx+(x-(l+r)/2)*scale*aspect*zoom,270+dy-(y-(b+t)/2)*scale*zoom];
 data=features;
 const keys=[...new Set(data.flatMap(f=>Object.keys(f.properties)))];
 $('field').replaceChildren();$('labels').replaceChildren(new Option('None',''));
 keys.forEach(k=>{for(const id of ['field','labels'])$(id).add(new Option(k,k))});
 if(!keys.length)$('field').add(new Option('Uniform',''));
 $('method').selectedIndex=keys.length?0:3;report('');fit();
}
function fit(){zoom=1;dx=dy=0;draw()}
$('geo').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{if(f.size>25000000)throw Error('Choose a file under 25 MB.');const features=parse(await f.text(),f.name);load(features);imported=features;
 $('islandView').lastElementChild.disabled=false;$('islandView').value='file';changeView()}
 catch(err){report('Could not load map. '+err.message)}e.target.value='';
};
const palettes=[null,['#264653','#287271','#2A9D8F','#8AB17D'],['#531A3A','#BB492E','#F3985D','#FFD087'],['#201B57','#1544CC','#8498FE','#D6F76C']];
const NS='http://www.w3.org/2000/svg';
function node(tag,props,parent,text){
 const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
 if(text!=null)el.textContent=String(text);parent?.append(el);return el;
}
// A fictional map in local illustration coordinates. No real-world georeferencing.
const islandScenes=[['Island overview',450,270,1],['Highland contours',289,186,2.15],['River valley',472,284,2.2],['Harbour city',591,376,3.25],['Lakes & forests',636,173,2.35]];
const islandRoles=['Sea','Land','Forest','Parks','Lakes','River','Streams','Roads','Settlements','Buildings','Contours','Labels'];
const islandBase=['#9ACCD2','#F6F0D9','#75A58C','#B6CF88','#67AFBC','#318398','#4096A6','#CE7850','#E8C9A2','#A16B57','#957B55','#193F47'];
let island=true,active=2,individual=null,scheme='',assignments=[],exceptions=new Map();
function islandMap(p){
 const c=p.values,scene=islandScenes[+$('islandView').value],topo=scene===islandScenes[1];
 const key=JSON.stringify([p.id,c]);
 if(key!==scheme){
  scheme=key;exceptions.clear();individual=null;
  const order=c.map((h,i)=>i).sort((a,b)=>ColourEngine.light(c[a])-ColourEngine.light(c[b]));
  assignments=p.id==='island'?c.map((_,i)=>i):[.7,1,.42,.77,.57,.16,.25,.22,.82,.3,.31,0].map(t=>order[Math.round(t*(c.length-1))]);
 }
 const colour=(i,id)=>c[exceptions.get(id)??assignments[i]];

 const select=(i,id)=>{active=i;individual=id||null;controls()};
 function controls(){
  $('mapStrip').replaceChildren(...c.map((h,j)=>{
   const b=document.createElement('button');b.style.backgroundColor=h;
   b.title=[p.names?.[j],h].filter(Boolean).join(' · ');b.setAttribute('aria-label','Apply '+b.title+' to '+(individual||islandRoles[active]));
   b.setAttribute('aria-pressed',j===(exceptions.get(individual)??assignments[active]));
   b.onclick=()=>{if(individual)exceptions.set(individual,j);else assignments[active]=j;draw()};return b;
  }));
  $('islandRoles').replaceChildren(...islandRoles.map((name,i)=>{
   const b=document.createElement('button'),dot=document.createElement('i');dot.style.backgroundColor=colour(i);
   b.append(dot,name);b.setAttribute('aria-pressed',i===active&&!individual);b.onclick=()=>select(i);return b;
  }));
  $('islandTarget').textContent=individual||islandRoles[active];
  $('allSimilar').hidden=!individual;
  $('allSimilar').textContent='Select all · '+islandRoles[active];
  $('allSimilar').onclick=()=>select(active);
  $('clearPatch').hidden=!exceptions.has(individual);
  $('clearPatch').onclick=()=>{exceptions.delete(individual);draw()};
  $('details').textContent='Fold Island · Fictional geography. Select a shape on the map or a feature type, then choose a swatch. Drag to pan.';
 }
 controls();
 const svg=node('svg',{viewBox:'0 0 900 540',xmlns:NS,role:'img','aria-label':'Fold Island · '+scene[0]},null);
 const defs=node('defs',{},svg);
 function shoreline(s){
  return s.replace(/L([\d ]+)/g,(_,pts,offset)=>{
   const [x,y]=s.slice(0,offset).match(/\d+/g).slice(-2).map(Number);
   const points=pts.trim().split(/ +/).map(Number);let u=x,v=y,d='';
   for(let k=0;k<points.length;k+=2){
    const a=points[k],b=points[k+1],n=Math.ceil(Math.hypot(a-u,b-v)/3);
    for(let j=1;j<n;j++)d+='L'+(u+(a-u)*j/n+Math.sin(u+j*4)*1.7).toFixed(1)+' '+(v+(b-v)*j/n+Math.cos(v+j*8)*1.6).toFixed(1);
    d+='L'+a+' '+b;u=a;v=b;
   }
   return d;
  });
 }
 const coast=shoreline('M70 300 Q99 282 85 263 L57 254 73 243 91 246 113 224 108 204 132 205 Q150 201 130 176 L143 145 173 139 184 113 209 119 228 94 255 96 263 76 285 79 307 49 333 55 340 71 376 74 396 95 433 87 446 100 Q433 128 466 128 L484 112 509 123 553 93 577 101 607 75 642 89 676 72 706 92 704 111 735 110 758 135 750 149 791 171 781 186 809 209 843 214 821 238 790 243 Q759 261 794 279 L817 280 810 303 771 322 750 313 739 332 705 346 698 372 660 386 654 403 631 408 620 425 Q584 410 568 420 L550 438 524 437 515 460 487 453 461 480 439 475 435 493 398 478 373 486 357 468 320 473 297 453 264 464 242 436 209 430 198 406 158 403 156 385 129 380 135 358 103 352 92 325 64 324Z');
 node('path',{d:coast},node('clipPath',{id:'foldCoast'},defs));
 const g=node('g',{id:'islandPan',transform:'translate('+(450+dx)+' '+(270+dy)+') scale('+zoom*scene[3]+') translate('+(-scene[1])+' '+(-scene[2])+')'},svg);
 function bind(el,i,id){
  el.style.cursor='pointer';el.onclick=()=>select(i,id);
  node('title',{},el,(id||islandRoles[i])+' · '+colour(i,id));return el;
 }
 bind(node('rect',{x:-50000,y:-50000,width:100000,height:100000,fill:colour(0)},g),0);
 const path=(parent,d,i,id,w,attrs={})=>bind(node('path',{d,fill:w?'none':colour(i,id),stroke:w?colour(i,id):'none','stroke-width':w||0,'stroke-linecap':'round','stroke-linejoin':'round',...attrs},parent),i,id);
 for(const [i,d] of ['M74 195l12 -23 21 7 -7 15 -18 9Z','M722 397l15 -25 29 -9 -3 19 -23 7Z','M739 411l19 -12 7 11 -20 10Z','M347 500l17 -9 16 12 -21 7Z','M487 83l20 -18 17 11 -5 17 -22 4Z'].entries())path(g,d,1,'Islet '+(i+1));
 path(g,coast,1);
 const land=node('g',{'clip-path':'url(#foldCoast)'},g);
 const woods=[
 'M90 159L168 95 310 52 339 78 323 124 302 130 292 158 251 165 214 204 194 192 172 227 127 219Z',
 'M338 68L421 73 452 126 478 144 454 170 405 154 389 178 366 150 375 124 352 115Z',
 'M523 90L702 55 782 134 770 186 740 217 712 204 680 246 646 229 618 244 584 215 547 225 556 188 526 164 545 135Z',
 'M110 320L152 313 172 337 194 321 219 338 256 319 293 351 288 380 330 413 314 457 253 471 188 440 104 371Z',
 'M322 461L347 407 381 397 399 370 435 378 448 417 469 426 446 507 374 498Z',
 'M680 317L716 263 726 239 767 224 811 283 769 314 744 308 717 339Z',
 'M279 235L293 207 319 210 332 195 354 201 377 236 340 252 317 242 300 253Z'];
 // Subdivide edges for a broken canopy outline, stable between repaints.
 function rough(d){
  const xy=d.match(/\d+ \d+/g).map(a=>a.split(' ').map(Number));let result='';
  xy.forEach(([x,y],k)=>{const [u,v]=xy[(k+1)%xy.length],n=Math.ceil(Math.hypot(u-x,v-y)/4);
   for(let j=0;j<n;j++)result+=(result?'L':'M')+(x+(u-x)*j/n+2.6*Math.sin(7*j+x)).toFixed(1)+' '+(y+(v-y)*j/n+3*Math.cos(4*j+y)).toFixed(1)});
  return result+'Z';
 }
 woods.forEach((d,i)=>path(land,rough(d),2,'Forest '+(i+1)));
 const hills=[[270,152,132,85],[370,128,74,57],[661,133,107,66],[234,388,93,58],[392,440,50,40],[739,276,53,32]];
 for(const [cx,cy,rx,ry] of hills){
  for(let j=1;j<=15;j++){
   let d='';const r=(16-j)/15;
   for(let k=0;k<96;k++){
    const t=k*Math.PI/48,a=r*(1+.12*Math.sin(3*t+cx)+.07*Math.sin(5*t+r)+.04*Math.cos(10*t+2*r));
    d+=(k?'L':'M')+(cx+rx*(a*Math.cos(t)+.16*r)).toFixed(1)+' '+(cy+ry*a*Math.sin(t)).toFixed(1);
   }
   const attrs={opacity:topo?.89:.53};
   if(topo){attrs.fill=c[Math.floor((j-1)*c.length/15)];attrs['fill-opacity']=.55}
   path(land,d+'Z',10,null,j%5===0?1.1:.48,attrs);
  }
 }
 const streams=[
 'M230 135Q224 148 242 157T249 185Q232 197 261 201T281 221',
 'M369 102Q347 124 357 137T338 168Q318 166 319 193T283 219',
 'M211 368Q203 358 225 341T255 310Q250 284 282 290T304 259',
 'M681 147Q705 163 684 181T648 191Q636 215 612 211T570 231Q575 253 539 246T508 291',
 'M656 127Q620 144 627 167T604 199L590 217',
 'M384 435Q404 418 389 397T407 367Q433 369 435 340T469 307',
 'M727 275Q700 277 696 295T657 307Q642 289 615 304T571 337',
 'M385 143Q414 152 401 177T413 208Q438 218 415 245T432 283'];
 streams.forEach((d,i)=>path(land,d,6,'Stream '+(i+1),1.6));
 const lakes=['M235 206Q252 193 271 204T308 207Q327 211 307 223T273 235Q259 223 238 229T235 206Z',
 'M589 166Q590 150 613 159T648 146Q661 145 657 166T626 189Q604 206 602 186T589 166Z',
 'M639 205Q661 186 682 188T694 208Q672 204 659 219T639 205Z',
 'M378 387Q387 369 400 392T389 409Q369 411 378 387Z'];
 lakes.forEach((d,i)=>path(land,d,4,['Lake Alder','Mirror Lake','Lake Fern','South Tarn'][i]));
 const river='M277 217 C311 225 266 253 304 259 S347 289 383 266 S407 307 442 284 S435 340 489 295 S523 338 548 326 Q564 318 571 337 C576 355 602 351 585 383 Q575 399 582 405 Q578 421 603 440';
 path(land,river,5,null,6);
 path(land,'M582 384 Q569 405 556 427 L611 433 Q584 412 588 384 Z',5);
 const towns=[[536,375,39,32,-16,'Port Lumen'],[632,360,33,31,-16,'Eastbank'],[173,269,28,19,14,'Westhaven'],[370,317,21,16,19,'Willow'],[503,182,25,17,-8,'Northfield'],[713,238,21,16,9,'Myrtle'],[316,397,15,12,21,'Briar'],[475,399,13,10,-6,'Reed'],[335,184,13,9,-15,'Alder'],[226,307,10,8,0,''],[664,276,9,8,7,''],[455,219,9,6,0,''],[301,329,11,8,15,''],[567,145,8,6,0,'']];
 for(const [x,y,w,h,a,name] of towns){
  const hood=node('g',{transform:'translate('+x+' '+y+') rotate('+a+')'},land);
  const d='M'+[-w,-h*.55]+'L'+[-w*.7,-h]+' '+[w*.65,-h]+' '+[w,-h*.5]+' '+[w*.95,h*.7]+' '+[w*.6,h]+' '+[-w*.8,h*.93]+'Z';
  path(hood,d,8,name||'Village '+x);
  let blocks='';
  for(let u=-w+3;u<w-5;u+=7)for(let v=-h+3;v<h-4;v+=6){
   if(Math.abs(u/w)+Math.abs(v/h)>1.4||Math.sin(u*35+v)> .85)continue;
   blocks+='M'+u+' '+v+'h2v3.7h-2zM'+(u+2.6)+' '+v+'h2.6v3.7h-2.6z';
  }
  if(blocks)path(hood,blocks,9,name?name+' buildings':null);
 }
 for(const [i,d] of ['M508 369l22 -6 4 13 -22 6Z','M608 351l14 -4 5 18 -14 4Z','M190 282Q213 266 237 282L215 298Z','M450 346L473 326 492 352 460 363Z','M476 159L488 147 511 159 498 174Z','M682 248L695 228 707 248Z'].entries())path(land,d,3,'Park '+(i+1));
 const roads=['M113 261L173 269Q200 277 226 307L301 329 370 317Q418 317 446 356L475 399 536 375 632 360 674 344Q702 338 714 303L713 238 743 199',
 'M173 269L218 247Q253 239 274 267L370 317 417 270 455 219 503 182 567 145 591 105',
 'M503 182Q498 215 546 248L594 270 664 276 713 238',
 'M335 184L372 192 455 219 489 259Q478 292 511 319L544 375',
 'M316 397L301 329 335 184','M316 397Q337 381 358 361L370 317','M632 360L642 319 664 276','M475 399L502 442','M173 269L155 224','M632 360L642 397','M536 375L553 415','M536 375L530 345 557 337 571 326 607 341 632 360'];
 roads.forEach((d,i)=>{
  node('path',{d,fill:'none',stroke:colour(1),'stroke-width':i<4?4:2.8,'pointer-events':'none'},land);
  path(land,d,7,'Road '+(i+1),i<4?2.3:1.4);
 });
 if($('placeLabels').checked){
  for(const [x,y,w,h,a,name] of towns)if(name){
   bind(node('text',{x,y:y-h-7,fill:colour(11),stroke:colour(1),'stroke-width':3,'paint-order':'stroke','text-anchor':'middle','font-family':'Georgia,serif','font-weight':'bold','font-size':w>35?17:w>18?13:10},g,name),11);
  }
  for(const [x,y,name] of [[265,219,'Lake Alder'],[625,175,'Mirror Lake'],[268,152,'Mt Finch'],[466,260,'Wren River']])
   bind(node('text',{x,y,fill:colour(11),stroke:colour(1),'stroke-width':2,'paint-order':'stroke','font-style':'italic','text-anchor':'middle','font-family':'Georgia,serif','font-size':11},g,name),11);
 }
 if(scene!==islandScenes[0])node('rect',{x:16,y:470,width:182,height:59,rx:5,fill:colour(1),opacity:.93},svg);
 node('text',{x:27,y:502,fill:colour(11),'font-family':'Georgia,serif','font-size':24},svg,'Fold Island');
 node('text',{x:29,y:519,fill:colour(11),'font-family':'sans-serif','font-size':9,'letter-spacing':2},svg,scene[0].toUpperCase());
 node('path',{d:'M858 47l-8 21 8 -5 8 5Z',fill:colour(11)},svg);
 node('text',{x:858,y:41,fill:colour(11),'font-size':12,'text-anchor':'middle'},svg,'N');
 $('drawing').replaceChildren(svg);$('key').replaceChildren();
 legend=islandRoles.map((k,i)=>[colour(i),k]);
 for(const [id,j] of exceptions)legend.push([c[j],id]);
 if(topo)legend.push(...c.map((h,i)=>[h,'Relief '+(i+1)]));
 legend.forEach(([h,k])=>chip('key',h,k));
}


let mapOptions=[],imported=null;
function changeView(){
 const v=val('islandView');island=v!=='terrain'&&v!=='file';individual=null;
 if(island)fit();else load(v==='file'?imported:sample());
}
$('islandView').onchange=changeView;
$('resetIsland').onclick=()=>{scheme='';draw()};
function mapChoices(){
 const list=$('look'),old=list.value,q=val('mapSearch').trim().toLowerCase();
 const [current,...library]=studio.artPalettes();
 const themes=palettes.slice(1).map((values,i)=>({name:['Estuary','Canyon','Alpine'][i],values,group:'Map presets',id:'theme-'+i}));
 themes.unshift({id:'island',name:'Fold Island',values:islandBase,names:islandRoles,group:'Map presets'});
 mapOptions=[current,...library,...themes];
 list.replaceChildren(new Option('Current · '+current.name,'current'));
 const groups=new Map();
 for(const p of [...library,...themes]){
  if(q&&p.id!==old&&!(p.name+' '+p.group).toLowerCase().includes(q))continue;
  if(!groups.has(p.group)){const section=document.createElement('optgroup');section.label=p.group;groups.set(p.group,section);list.append(section)}
  groups.get(p.group).append(new Option(p.name,p.id));
 }
 if(mapOptions.some(p=>p.id===old))list.value=old;
}
$('mapSearch').oninput=e=>{e.stopPropagation();mapChoices()};
document.addEventListener('publishedpalettes',()=>{if($('atlas').open&&!$('mapPanel').hidden){mapChoices();draw()}});
function draw(){
 $('mapPanel').classList.toggle('island',island);
 $('dataFields').hidden=$('dataTools').hidden=$('jsonOut').hidden=island;
 $('islandTools').hidden=$('islandTarget').hidden=!island;
 if(island)return islandMap(mapOptions.find(p=>p.id===val('look'))||{id:'island',values:islandBase,names:islandRoles});
 const colours=mapOptions.find(p=>p.id===val('look'))?.values||studio.colours(),n=colours.length;
 $('mapStrip').replaceChildren(...colours.map(h=>{const el=document.createElement('i');el.style.background=h;el.title=h;return el}));
 const values=data.map(f=>f.properties[val('field')]),valid=v=>v!=null&&String(v).trim()!=='';
 const nums=values.filter(valid).map(Number).filter(Number.isFinite).sort((a,b)=>a-b);
 let mode=$('method').selectedIndex;
 if(mode<2&&!nums.length){mode=2;$('method').selectedIndex=2}
 if(mode<2&&nums.length&&nums[0]===nums.at(-1))mode=2;
 const cats=[...new Set(values.filter(valid).map(String))],groups=new Map(cats.map((k,i)=>[k,i%n]));
 const cuts=Array.from({length:n},(_,i)=>mode===1?nums[Math.ceil((i+1)*nums.length/n)-1]:nums[0]+(nums.at(-1)-nums[0])*(i+1)/n);
 const treatment=val('treatment');
 const background=treatment==='Night glow'?'#152931':val('paper'),ink=background==='#152931'?'white':'#163745';
 const svg=node('svg',{viewBox:'0 0 900 540',xmlns:NS});
 node('rect',{width:900,height:540,fill:background},svg);
 const layer=node('g',{opacity:+val('alpha')/100},svg),labels=node('g',{},svg);
 const line=p=>'M'+p.map(project).join('L');
 let missing=false;
 styled=data.map((f,i)=>{
 const v=values[i],idx=mode===3?0:!valid(v)?-1:mode===2?groups.get(String(v)):cuts.findIndex((c,k)=>Number.isFinite(+v)&&(+v<=c||k===n-1));
 const color=colours[idx]||'#A7AEB4';if(idx<0)missing=true;
 const g=f.geometry,type=g.type.replace('Multi',''),parts=g.type.startsWith('Multi')?g.coordinates:[g.coordinates];
 const group=node('g',{},layer),border=$('edges').checked?background:'none';
 for(const p of parts){
 if(type==='Point'){const [cx,cy]=project(p);node('circle',{cx,cy,r:val('radius'),fill:color,stroke:border},group)}
 else if(type==='LineString')node('path',{d:line(p),fill:'none',stroke:color,'stroke-width':3},group);
 else node('path',{d:p.map(r=>line(r)+'Z').join(''),fill:color,stroke:border,'stroke-width':.7,'fill-rule':'evenodd'},group);
 }
 const desc=Object.entries(f.properties).map(([k,v])=>k+' = '+v).join(' · ');
 node('title',{},group,desc);group.onclick=()=>$('details').textContent=desc;
 if(val('labels')){
 let p=parts[0];if(type==='Polygon'){const ring=p[0].slice(1);p=[ring.reduce((v,q)=>[v[0]+q[0]/ring.length,v[1]+q[1]/ring.length],[0,0])]}
 const [x,y]=project(type==='Point'?p:p[Math.floor(p.length/2)]);
 node('text',{x,y:y-9,'font-size':14,'font-family':'sans-serif',fill:ink,stroke:background,'stroke-width':3,'paint-order':'stroke','text-anchor':'middle'},labels,f.properties[val('labels')]);
 }
 return {...f,properties:{...f.properties,...(type==='LineString'?{stroke:color}:type==='Point'?{'marker-color':color}:{fill:color,'fill-opacity':+val('alpha')/100})}};
 });
 if(treatment!=='Original'){
 const defs=node('defs',{},svg),fx=node('filter',{id:'brush',x:'-25%',y:'-25%',width:'150%',height:'150%'},defs);
 if(treatment==='Night glow'||treatment==='Paper layers'){
 const glow=treatment==='Night glow';
 node('feDropShadow',{dx:glow?0:3,dy:glow?0:5,stdDeviation:glow?5:2,'flood-color':glow?'#98ffe3':'#1a2531','flood-opacity':.8},fx);
 }else if(treatment==='Soft wash'){
 node('feTurbulence',{type:'fractalNoise',baseFrequency:.045,numOctaves:3,result:'noise'},fx);
 node('feDisplacementMap',{in:'SourceGraphic',in2:'noise',scale:6,xChannelSelector:'R',yChannelSelector:'G'},fx);
 node('feGaussianBlur',{stdDeviation:.7},fx);
 }
 if(treatment==='Ink outlines'){
 layer.querySelectorAll('path,circle').forEach(el=>{if(el.getAttribute('fill')!=='none'){el.setAttribute('fill-opacity',.38);el.setAttribute('stroke',ink);el.setAttribute('stroke-width',1.2)}else el.setAttribute('stroke-dasharray','9 2')});
 }else if(treatment==='Paper layers'&&data.length<150){
 for(const el of layer.children)el.setAttribute('filter','url(#brush)');
 }else layer.setAttribute('filter','url(#brush)');
 }
 $('drawing').replaceChildren(svg);$('key').replaceChildren();
 legend=mode===3?['All features']:mode===2?cats.slice(0,40):cuts.map(x=>'≤ '+Number(x.toPrecision(5)));
 legend=legend.map((k,i)=>[colours[i%n],k]);if(missing)legend.push(['#A7AEB4','No data']);
 legend.forEach(([c,k])=>chip('key',c,k));
 $('details').textContent=(data[0]?.properties?.demo?'Illustrative terrain · ':'')+data.length+' features · Drag to pan. Select a feature for details.'+(mode===2&&cats.length>n?' Colours repeat across categories.':'')+(mode===2&&cats.length>40?' First 40 shown.':'');
}
$('settings').oninput=draw;$('fit').onclick=fit;
function scale(k){if(zoom*k<.25||zoom*k>128)return;zoom*=k;dx*=k;dy*=k;draw()}
$('closer').onclick=()=>scale(1.5);$('farther').onclick=()=>scale(1/1.5);
const box=$('drawing');let pan;
box.ondragover=e=>e.preventDefault();
box.ondrop=e=>{e.preventDefault();$('geo').onchange({target:{files:e.dataTransfer.files}})};
box.onpointerdown=e=>{pan=[e.clientX,e.clientY,dx,dy]};
box.onpointermove=e=>{if(!pan||!e.buttons)return;const k=900/box.clientWidth;
 if(Math.hypot(e.clientX-pan[0],e.clientY-pan[1])<4)return;
 box.setPointerCapture(e.pointerId);dx=pan[2]+k*(e.clientX-pan[0]);dy=pan[3]+k*(e.clientY-pan[1]);
 if(island){
  const group=$('islandPan');group.setAttribute('transform',group.getAttribute('transform').replace(/^translate[^)]+[)]/,'translate('+(450+dx)+' '+(270+dy)+')'));
 }else draw()};
box.onpointerup=box.onpointercancel=()=>pan=null;
function save(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='studio-map.'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function exportMap(){
 const svg=box.firstChild.cloneNode(true),height=560+Math.ceil(legend.length/4)*28;
 svg.setAttribute('viewBox','0 0 900 '+height);svg.setAttribute('width',900);svg.setAttribute('height',height);
 if(island){
  const panel=node('svg',{width:900,height:540,overflow:'hidden'},null);
  while(svg.firstChild)panel.append(svg.firstChild);svg.append(panel);
 }
 node('rect',{y:540,width:900,height:height-540,fill:'white'},svg);
 legend.forEach(([c,k],i)=>{const x=12+222*(i%4),y=551+Math.floor(i/4)*28;
 node('rect',{x,y,width:18,height:18,fill:c},svg);node('text',{x:x+24,y:y+14,'font-family':'sans-serif','font-size':13},svg,k.slice(0,24))});
 return new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml'});
}
$('svgOut').onclick=()=>save(exportMap(),'svg');
$('jsonOut').onclick=()=>save(new Blob([JSON.stringify({type:'FeatureCollection',features:styled})],{type:'application/geo+json'}),'geojson');
$('png').onclick=()=>{
 const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=1800;c.height=img.height*2;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);c.toBlob(b=>save(b,'png'))};img.src=URL.createObjectURL(exportMap());
};
})();



