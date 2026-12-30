(()=>{
'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value,report=t=>$('issue').textContent=t;
function openTool(map){
 $('photoPanel').hidden=map;$('mapPanel').hidden=!map;
 $('toolTitle').textContent=map?'Map studio':'Palette from photo';
 report('');$('atlas').showModal();if(map){$('mapSearch').value='';mapChoices();draw()}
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
 try{if(f.size>25000000)throw Error('Choose a file under 25 MB.');load(parse(await f.text(),f.name))}
 catch(err){report('Could not load map. '+err.message)}e.target.value='';
};
const palettes=[null,['#264653','#287271','#2A9D8F','#8AB17D'],['#531A3A','#BB492E','#F3985D','#FFD087'],['#201B57','#1544CC','#8498FE','#D6F76C']];
const NS='http://www.w3.org/2000/svg';
function node(tag,props,parent,text){
 const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
 if(text!=null)el.textContent=String(text);parent?.append(el);return el;
}
let mapOptions=[];
function mapChoices(){
 const list=$('look'),old=list.value,q=val('mapSearch').trim().toLowerCase();
 const [current,...library]=studio.artPalettes();
 const themes=palettes.slice(1).map((values,i)=>({name:['Estuary','Canyon','Alpine'][i],values,group:'Map presets',id:'theme-'+i}));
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
$('settings').oninput=draw;$('demo').onclick=()=>load(sample());$('fit').onclick=fit;
function scale(k){if(zoom*k<.25||zoom*k>128)return;zoom*=k;dx*=k;dy*=k;draw()}
$('closer').onclick=()=>scale(1.5);$('farther').onclick=()=>scale(1/1.5);
const box=$('drawing');let pan;
box.ondragover=e=>e.preventDefault();
box.ondrop=e=>{e.preventDefault();$('geo').onchange({target:{files:e.dataTransfer.files}})};
box.onpointerdown=e=>{pan=[e.clientX,e.clientY,dx,dy]};
box.onpointermove=e=>{if(!pan||!e.buttons)return;const k=900/box.clientWidth;
 if(Math.hypot(e.clientX-pan[0],e.clientY-pan[1])<4)return;
 box.setPointerCapture(e.pointerId);dx=pan[2]+k*(e.clientX-pan[0]);dy=pan[3]+k*(e.clientY-pan[1]);draw()};
box.onpointerup=box.onpointercancel=()=>pan=null;
function save(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='studio-map.'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function exportMap(){
 const svg=box.firstChild.cloneNode(true),height=560+Math.ceil(legend.length/4)*28;
 svg.setAttribute('viewBox','0 0 900 '+height);svg.setAttribute('width',900);svg.setAttribute('height',height);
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
load(sample());
})();



