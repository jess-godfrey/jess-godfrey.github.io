(()=>{
'use strict';
const $=id=>document.getElementById(id),val=id=>$(id).value;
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
  if(!['water','waterway','transportation','park','landcover','building'].includes(name))continue;
  const keys=(layer[3]||[]).map(decode),values=(layer[4]||[]).map(b=>decode(reader(b).fields()[1]?.[0]));
  for(const f of layer[2]||[]){
   const item=reader(f).fields();if(!item[4]||item[3]?.[0]===1)continue;
   const tags=reader(item[2]?.[0]||[]);let kind='';
   while(tags.more()){const k=keys[tags.number()],v=values[tags.number()];if(k==='class')kind=v}
   if(name==='landcover'&&!['wood','grass','park','forest'].includes(kind))continue;
   const rank=name==='park'||name==='landcover'?-3:name==='building'?-2:['rail','transit'].includes(kind)?-1:kind==='path'?6:name==='water'?0:name==='waterway'?1:['motorway','trunk','primary'].includes(kind)?5:['secondary','tertiary'].includes(kind)?4:['minor','residential','unclassified'].includes(kind)?3:2;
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
const roles=['Streets','Water','Parks','Buildings','Background','Lettering'];
let choices=[],activeRole=0,overrides={},lastKey='';
const picked=()=>choices.find(p=>p.id===val('coloursArt'))||choices[0];
const neutral=()=>['#F8F5EB','#102536','#FFFFFF'][idx('aPaper')];
const contrast=h=>ColourEngine.textOn(h).toUpperCase()==='#FFFFFF'?'#F8F5EB':'#183342';
function defaults(){
 const p=picked(),v=p.values;
 const ordered=v.slice().sort((a,b)=>ColourEngine.light(a)-ColourEngine.light(b));
 const saved=p.id.startsWith('saved-')||p.id.startsWith('fold-')||p.id.startsWith('public-');
 const bg=saved?ordered.at(-1):neutral();
 const dark=ColourEngine.light(bg)<55;
 const road=dark?ordered.at(-1):ordered[0];
 const accents=v.filter(h=>h!==road&&h!==bg);
 const tones=accents.length?accents:[road];
 return [road,tones.at(-1),tones[0],tones[Math.floor(tones.length/2)],bg,contrast(overrides[4]||bg)];
}
function assignment(){
 return defaults().map((h,i)=>overrides[i]||h);
}
function enableLayer(i){
 const toggle=['','water','parks','blocks'][i];if(toggle)$(toggle).checked=true;
}
function showRoles(){
 const p=picked(),v=assignment();
 $('layerRoles').replaceChildren();
 roles.forEach((name,i)=>{
  if(mode!==0&&i<4)return;
  const row=document.createElement('div'),btn=document.createElement('button'),dot=document.createElement('input');
  row.className='layerRow';btn.type='button';btn.textContent=name;btn.setAttribute('aria-pressed',activeRole===i);
  const code=document.createElement('code');code.textContent=v[i];btn.append(code);
  btn.onclick=()=>{activeRole=i;showRoles()};
  dot.type='color';dot.value=v[i].slice(0,7);dot.setAttribute('aria-label','Custom '+name.toLowerCase()+' colour');
  dot.oninput=()=>{enableLayer(i);overrides[i]=dot.value.toUpperCase()+v[i].slice(7);code.textContent=overrides[i];redraw()};
  dot.onchange=()=>{activeRole=i;showRoles()};
  row.append(btn,dot);$('layerRoles').append(row);
 });
 $('artSwatches').replaceChildren();
 p.values.forEach((h,i)=>{
  const b=document.createElement('button');b.type='button';b.style.backgroundColor=h;
  const name=[p.names?.[i],h].filter(Boolean).join(' · ');
  b.title=name;b.setAttribute('aria-label',name+' for '+roles[activeRole]);b.setAttribute('aria-pressed',h===v[activeRole]);
  b.onclick=()=>{
   overrides[activeRole]=h;
   enableLayer(activeRole);
   showRoles();redraw();
  };
  $('artSwatches').append(b);
 });
 setText('roleHint','Select a layer, then a swatch. The colour chip opens a custom picker.');
 $('applyStudio').disabled=p.id==='current';
}
function updatePalette(){
 const key=picked().id+JSON.stringify(picked().values);
 if(lastKey!==key){lastKey=key;overrides={}}
 showRoles();redraw();
}
function filterArtPalettes(){
 const list=$('coloursArt'),old=list.value,query=val('artFind').trim().toLowerCase();
 const filtered=choices.filter(p=>p.id!=='current'&&(p.name+' '+p.group).toLowerCase().includes(query));
 list.replaceChildren();
 const active=choices.find(p=>p.id===old)||choices[0];
 if(!filtered.includes(active)||query)list.add(new Option(query?'Selected · '+active.name:'Current · '+choices[0].name,query?active.id:'current'));
 else list.add(new Option('Current · '+choices[0].name,'current'));
 for(const title of new Set(filtered.map(p=>p.group))){
  const group=document.createElement('optgroup');group.label=title;
  for(const p of filtered.filter(p=>p.group===title))group.append(new Option(p.name,p.id));
  list.append(group);
 }
 list.value=active.id;
 setText('savedNotice',query?filtered.length+' matching palettes':choices.some(p=>p.group==='Fold Styles')?'':'Use Manage Fold Styles in Colour Studio to add favourites.');
}
function populatePalettes(){
 const built=presets.slice(1).map((values,i)=>({values,id:'theme-'+i,group:'Map presets',name:['Estuary','Canyon','Alpine','Graphite'][i]}));
 choices=[...studio.artPalettes(),...(snapshot?[snapshot]:[]),...built];$('artFind').value='';filterArtPalettes();updatePalette();
}
document.addEventListener('publishedpalettes',()=>{if($('art').open)populatePalettes()});
$('artFind').oninput=filterArtPalettes;
$('coloursArt').onchange=updatePalette;
$('resetRoles').onclick=()=>{overrides={};showRoles();redraw()};
$('aPaper').onchange=()=>{overrides[4]=neutral();showRoles();redraw()};
$('applyStudio').onclick=()=>{
 const p=picked();studio.applyArtPalette(p.id,p.name,p.values);
 $('art').close();
};
const googleFamilies=["Albert Sans","Bricolage Grotesque","DM Sans","Epilogue","Figtree","Fraunces","Gabarito","Hanken Grotesk","Inclusive Sans","Instrument Sans","Inter","Lexend","Manrope","Onest","Open Sans","Outfit","Plus Jakarta Sans","Poppins","Roboto","Roboto Mono","Schibsted Grotesk","Sora","Space Grotesk","Urbanist","Work Sans"];
const typefaces=['Georgia,serif','Arial,sans-serif','monospace','"Amatic SC"','"Bonheur Royale"',...googleFamilies.map(n=>'"'+n+'"')];
const fontDefaults={fontArt:0,fontSub:1,fontCoord:2,fontLocal:-1,fontCredit:1};
const labels=['Serif','Sans serif','Monospace','Amatic SC','Bonheur Royale',...googleFamilies];
for(const id of Object.keys(fontDefaults)){
 const select=$(id);
 select.replaceChildren(...labels.map(n=>new Option(n,n)));
 if(id==='fontLocal')select.add(new Option('Match title','match'));
 select.selectedIndex=fontDefaults[id]<0?labels.length:fontDefaults[id];
 select.oninput=loadTitleFont;
}
function fontIndex(id){
 const n=idx(id);return n===labels.length?idx('fontArt'):n;
}
function fontSpec(id,size){
 const i=fontIndex(id),weight=i===3?700:i===4?400:['fontArt','fontSub'].includes(id)?600:400;
 return weight+' '+size+'px '+typefaces[i];
}
let fontToken=0;
async function loadTitleFont(){
 const token=++fontToken,buttons=[$('artDownload'),$('printArt')];
 buttons.forEach(b=>b.disabled=true);
 try{
  const failed=[];
  await Promise.all(Object.keys(fontDefaults).map(async id=>{
   if(fontIndex(id)<3)return;
   try{const faces=await document.fonts.load(fontSpec(id,32));if(!faces.length)throw Error()}
   catch{failed.push(id)}
  }));
  if(token!==fontToken)return;
  if(failed.length){
   for(const id of failed)$(id).selectedIndex=1;
   setText('fontMessage','One or more font files are unavailable. Using sans serif.');
  }else setText('fontMessage','');
 }finally{if(token===fontToken){buttons.forEach(b=>b.disabled=false);redraw()}}
}
for(const el of $('art').querySelectorAll('input[type=range]')){
 const out=document.createElement('output');out.htmlFor=el.id;out.value=el.value;el.before(out);
 el.oninput=()=>out.value=el.value;
}

// Location is opt-in. Never serialise imported layers or fetched tile data.
function checkedView(v,kind){
 const within=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
 if(kind>1||!v||!within(v.lat,-85,85)||!within(v.lon,-180,180)||!within(v.km,1,3000)||
    !within(v.zoom,.6,12)||![v.panX,v.panY].every(x=>within(x,-100,100)))throw Error('Invalid template framing.');
 const {lat,lon,km,zoom,panX,panY}=v;
 const view={lat,lon,km,zoom,panX,panY};
 for(const [key,max] of Object.entries({place:160,title:44,subtitle:68,local:45})){
  if(typeof v[key]!=='string'||v[key].length>max)throw Error('Invalid template lettering.');
  view[key]=v[key];
 }
 if(v.builtin){
  const area=areaTemplates.areas[v.builtin];
  if(!areaTemplates.styles[kind].some(e=>e.place===v.builtin)||area.lat!==lat||area.lon!==lon||area.km!==km)throw Error('Invalid template area.');
  view.builtin=v.builtin;
 }
 return view;
}
function describeView(v){
 return [v.place,v.lat+'°, '+v.lon+'°',v.km+' km',Number(v.zoom.toFixed(3))+'× zoom',v.title,v.subtitle,v.local].filter(Boolean).join(' · ');
}
function captureView(){
 const {name,lat,lon,km,builtin}=currentPlace;
 return {place:name,lat,lon,km,builtin,zoom,panX,panY,title:val('artName'),subtitle:val('subtitle'),local:val('localTitle')};
}
function updateViewSummary(){
 const on=mode<2&&checked('saveView')&&currentPlace;
 $('viewSummary').hidden=!on;
 $('saveDesign').textContent=on?'Save template':'Save style';
 if(on)setText('viewSummary','Current poster · '+describeView(captureView())+' · Imported map layers are excluded.');
}
$('saveView').onchange=updateViewSummary;
const styleKey='jg-poster-styles-v1',kinds=['City streets','Ridgelines','Rivers','3D population'];
const common='layout fontArt fontSub fontCoord fontLocal fontCredit coordFormat letterSize caption showCoords showLocal edgeMap fadeOpacity fadeReach ratio widthPx heightPx aPaper margin vignette'.split(' ');
const specific=['water parks rails paths blocks','ridgeLook bearing pen smooth dry inset','riverView streams wide glow','tilt lift gap gridN sun altitude hexagons shadows ground'].map(s=>['strength','detail',...s.split(' ')]);
const fieldValue=el=>el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.selectedIndex:el.value;
let designs=[],snapshot=null;
const notice=t=>setText('designNotice',t);
function checkDesign(raw){
 if(!raw||raw.version!==1||typeof raw.name!=='string'||!raw.name.trim()||!Number.isInteger(raw.kind)||!kinds[raw.kind])throw Error('Choose a Map Art style file.');
 const colours=v=>{
  if(!Array.isArray(v)||v.length<2||v.length>40||v.some(h=>typeof h!=='string'||!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(h)))throw Error('Invalid style colours.');
  return v.slice();
 };
 const values=colours(raw.palette.values),layers=colours(raw.layers);
 if(layers.length!==roles.length)throw Error('Missing layer colours.');
 const settings={};
 for(const id of [...common,...specific[raw.kind]]){
  const el=$(id),v=raw.settings[id]??(id==='coordFormat'?0:id==='fontLocal'?labels.length:fontDefaults[id]);
  if(el.type==='checkbox'){if(typeof v!=='boolean')throw Error('Invalid switch.');settings[id]=v}
  else if(el.tagName==='SELECT'){if(!Number.isInteger(v)||!el.options[v])throw Error('Invalid selection.');settings[id]=v}
  else{
   const n=Number(v);if(!Number.isFinite(n)||n<Number(el.min)||n>Number(el.max))throw Error('Check '+id+' in the page or map settings.');
   settings[id]=String(n);
  }
 }
 const palette={name:String(raw.palette.name).slice(0,100),values,names:values.map((_,i)=>String(raw.palette.names?.[i]||'').slice(0,80))};
 return {name:raw.name.trim().slice(0,80),kind:raw.kind,version:1,palette,layers,settings,...(raw.view===undefined?{}:{view:checkedView(raw.view,raw.kind)})};
}
function captureDesign(name){
 const settings=Object.fromEntries([...common,...specific[mode]].map(id=>[id,fieldValue($(id))]));
 return checkDesign({name,version:1,kind:mode,settings,palette:picked(),layers:assignment(),view:mode<2&&checked("saveView")?captureView():undefined});
}
// Public styles are read-only snapshots. Only the reviewed selection leaves this browser.
let publishedDesigns=[];
const designCache='jg-public-map-styles-v1';
function validBatch(data){
 const unique=new Map();
 for(const batch of Object.values(data||{})){
  if(!Array.isArray(batch?.mapStyles))continue;
  for(const raw of batch.mapStyles){
   try{const d=checkDesign(raw);unique.set(JSON.stringify(d),d)}catch{}
  }
 }
 return [...unique.values()];
}
function selectedDesign(){
 const id=val('designList');if(!id)return null;
 return id.startsWith('public:')?publishedDesigns[Number(id.slice(7))]:designs[Number(id)];
}
function renderDesigns(index=-1){
 const list=$('designList');
 list.replaceChildren(new Option(designs.length||publishedDesigns.length?'Choose a style':'No saved styles yet',''));
 for(const [name,items,prefix] of [['My saved styles',designs,''],['Published map styles',publishedDesigns,'public:']]){
  if(!items.length)continue;
  const group=document.createElement('optgroup');group.label=name;
  items.forEach((d,i)=>group.append(new Option(d.name+' · '+kinds[d.kind]+(d.view?' template · '+d.view.place:''),prefix+i)));list.append(group);
 }
 list.value=index===-1?'':String(index);list.onchange();renderAreas(mode);
}
async function refreshDesigns(){
 const url=(location.protocol==='file:'?'https://jess-godfrey.github.io/colour-and-cartography-studio/':'./')+'published-map-styles.json';
 try{
  const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error();
  const data=await response.json(),previous=selectedDesign(),old=val('designList'),draft=val('designName');
  publishedDesigns=validBatch(data);
  try{localStorage.setItem(designCache,JSON.stringify(data))}catch{}
  const i=publishedDesigns.findIndex(d=>JSON.stringify(d)===JSON.stringify(previous));
  renderDesigns(old.startsWith('public:')?(i<0?-1:'public:'+i):old);
  $('designName').value=draft;
  setText('mapSyncNote',publishedDesigns.length+' published · up to date');
 }catch{setText('mapSyncNote','Refresh unavailable. Showing cached styles.')}
}
const mapRepo='https://github.com/jess-godfrey/jess-godfrey.github.io/';
$('refreshDesigns').onclick=refreshDesigns;
$('publishDesigns').onclick=()=>{
 const list=$('mapSelection');list.replaceChildren();
 $('reviewMapBatch').disabled=true;$('batchReview').hidden=true;
 for(const [i,d] of designs.entries()){
  const line=document.createElement('label'),input=document.createElement('input'),name=document.createElement('span'),strip=document.createElement('span');
  const done=publishedDesigns.some(p=>JSON.stringify(p)===JSON.stringify(d));
  input.type='checkbox';input.value=i;input.disabled=done;
  name.textContent=d.name+' · '+kinds[d.kind]+(d.view?' template · '+d.view.place:'')+(done?' · Published':'');
  strip.className='batchColours';
  for(const colour of d.layers){const swatch=document.createElement('i');swatch.style.background=colour;strip.append(swatch)}
  input.onchange=()=>{$('batchReview').hidden=true;$('reviewMapBatch').disabled=!list.querySelector('input:checked')};
  line.append(input,name,strip);list.append(line);
 }
 if(!designs.length)list.textContent='Save a map style first, then select it here.';
 $('mapPublishDialog').showModal();
};
$('reviewMapBatch').onclick=()=>{
 const mapStyles=Array.from($('mapSelection').querySelectorAll('input:checked:not(:disabled)'),el=>checkDesign(designs[Number(el.value)]));
 if(!mapStyles.length)return;
 const filename='map_'+Date.now()+'_'+crypto.randomUUID().slice(0,8)+'.json';
 const body=JSON.stringify({mapStyles});
 const url=mapRepo+'new/main/_data/map_styles?filename='+filename+'&value='+encodeURIComponent(body);
 setText('mapBatchNames',mapStyles.map(d=>d.name+(d.view?' — Public location and text · '+describeView(d.view):' · Design only')).join(' / '));
 setText('mapBatchJSON',JSON.stringify({mapStyles},null,2));
 setText('mapBatchFile',filename);
 $('openMapDraft').hidden=url.length>7000;
 setText('mapPublishNote',url.length>7000?'Use the file upload for this larger selection.':'Check that the editor contains your selected JSON before committing. If it is blank, use the file upload.');
 $('openMapDraft').onclick=()=>window.open(url,'_blank','noopener,noreferrer');
 $('uploadMapBatch').href=mapRepo+'upload/main/_data/map_styles';
 $('downloadMapBatch').onclick=()=>{
  const link=document.createElement('a');link.download=filename;
  link.href=URL.createObjectURL(new Blob([body],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 };
 $('batchReview').hidden=false;$('batchReview').scrollIntoView({block:'nearest'});
};
try{publishedDesigns=validBatch(JSON.parse(localStorage.getItem(designCache)||'{}'))}catch{}
function storeDesigns(next,index){
 try{localStorage.setItem(styleKey,JSON.stringify(next))}
 catch{notice('Storage is unavailable or full. Export this style as a backup.');return false}
 designs=next;renderDesigns(index);return true;
}
function saveDesign(d){
 const i=designs.findIndex(x=>x.name.toLowerCase()===d.name.toLowerCase()),next=designs.slice();
 if(i>=0){
  const message=designs[i].view&&!d.view?'Replace “'+designs[i].name+'” with a design only? This removes the saved location, framing and poster text.':'Replace the saved '+(designs[i].view?'template':'style')+' “'+designs[i].name+'”?';
  if(!confirm(message))return;
 }
 const index=i<0?next.length:i;next[index]=d;
 if(storeDesigns(next,index)){
  $('saveView').checked=false;updateViewSummary();
  notice(d.view?'Saved in Area templates · '+describeView(d.view):'Saved design only. Apply keeps your current location.');
 }
}
$('designList').onchange=()=>{
 const none=val('designList')==='';
 for(const id of ['applyDesign','removeDesign','exportDesign'])$(id).disabled=none;
 const shared=val('designList').startsWith('public:');
 $('removeDesign').disabled=none||shared;
 $('designName').value=none?'':selectedDesign().name;
 const view=selectedDesign()?.view;
 $('styleOnly').hidden=!view;
 notice(view?'Apply restores '+describeView(view):none?'Tick the location option to create an area template.':'Apply keeps your current location, zoom and title text.');
};
$('saveDesign').onclick=()=>{
 const name=val('designName').trim();if(!name){notice('Give your style a name.');$('designName').focus();return}
 if(mode<2&&checked('saveView')&&$('locate').disabled)return notice('Wait for the map to load before saving a template.');
 try{saveDesign(captureDesign(name))}catch(e){notice(e.message)}
};
$('applyDesign').onclick=()=>openTemplate(selectedDesign());
$('styleOnly').onclick=()=>applyDesign(selectedDesign());
async function openTemplate(d){
 if(!d)return;
 if(!d.view)return applyDesign(d);
 const v=d.view;
 if(mode!==d.kind)choose(d.kind);
 const matching=[...$('areaChoice').options].find(o=>o.design===d);
 if(matching)matching.selected=true;
 const area=v.builtin?areaTemplates.areas[v.builtin]:null;
 const previous=currentPlace;
 if(area&&!area.tiles)example();
 else if(!await loadLocation(area||{...v,name:v.place,area:v.subtitle})){
  if(mode===d.kind&&previous===currentPlace&&!$('locate').disabled){
   selectPlace(previous);$('place').value=previous.name;$('km').value=previous.km;
   notice('Could not load this template. Check your connection and try again.');
  }
  return;
 }
 showPlace(v.place,v.lat,v.lon,v.km,v.builtin);
 $('artName').value=v.title;$('subtitle').value=v.subtitle;$('localTitle').value=v.local;
 $('overlay').checked=false;
 zoom=v.zoom;panX=v.panX;panY=v.panY;
 await applyDesign(d);
}
async function applyDesign(d){
 if(!d)return;
 for(const id of [...common,...(d.kind===mode?specific[mode]:[])]){
  const el=$(id),v=d.settings[id];
  if(el.type==='checkbox')el.checked=v;
  else if(el.tagName==='SELECT')el.selectedIndex=v;
  else{el.value=v;if(el.type==='range')el.previousElementSibling.value=v}
 }
 snapshot={...d.palette,id:'poster-snapshot',group:'Applied map style'};
 populatePalettes();$('coloursArt').value=snapshot.id;updatePalette();
 overrides={...d.layers};showRoles();draw();await loadTitleFont();draw();
 notice(d.kind===mode?'Applied “'+d.name+'”.':'Applied colours, lettering and layout. Kept the current map type’s controls.');
};
$('removeDesign').onclick=()=>{
 const i=+val('designList');if(!designs[i]||!val('designList'))return;
 if(confirm('Delete “'+designs[i].name+'” from this browser?'))storeDesigns(designs.filter((_,n)=>n!==i),-1);
};
$('exportDesign').onclick=()=>{
 const d=selectedDesign(),link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:'application/json'}));
 link.download=(d.name.replace(/[^a-z0-9_-]+/gi,'-')||'map')+'.map-style.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),20000);
};
$('importDesign').onclick=()=>$('designFile').click();
$('designFile').onchange=async e=>{
 try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error('Select a Map Art style JSON file.');saveDesign(checkDesign(JSON.parse(await file.text())))}
 catch{notice('Unable to import. Choose a Map Art style JSON file.')}finally{e.target.value=''}
};
try{
 for(const data of JSON.parse(localStorage.getItem(styleKey)||'[]'))designs.push(checkDesign(data));
 renderDesigns();
}catch{notice('Could not read local styles. Check browser storage.')}

if(location.protocol!=='file:')refreshDesigns();
const states={WA:'Western Australia',NSW:'New South Wales',VIC:'Victoria',SA:'South Australia',QLD:'Queensland',NT:'Northern Territory',ACT:'Australian Capital Territory',TAS:'Tasmania'};
const cleanPlace=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
let places=[],byLabel;
function indexPlaces(){
 const au=window.auPlaces||[],known=new Set(au.map(c=>cleanPlace(c[0])));
 places=[...geo.cities.filter(c=>c[1]!=='AUS'||!known.has(cleanPlace(c[0]))),...au].map(c=>{
  const [name,code,lon,lat]=c,local=states[code],key=cleanPlace(name);
  const label=name+' · '+(local?code+', Australia':code)+' ('+lat+', '+lon+')';
  const aliases=[key,key+' '+code.toLowerCase()];
  if(local)aliases.push(key+' '+local.toLowerCase(),key+' australia',key+' '+code.toLowerCase()+' australia',key+' '+local.toLowerCase()+' australia',key+' au');
  if(key==='fremantle'&&code==='WA')aliases.push('freo','walyalup','freo wa');
  return {name,lat,lon,label,key,area:local||code,aliases};
 });
 byLabel=new Map(places.map(p=>[p.label,p]));
}
function matches(raw){
 const q=cleanPlace(raw);if(!q)return [];
 const exact=[],near=[],other=[];
 for(const p of places){
  if(p.aliases.includes(q))exact.push(p);
  else if(near.length<40&&p.aliases.some(s=>s.startsWith(q)))near.push(p);
  else if(other.length<40&&p.key.includes(q))other.push(p);
 }
 return [...exact,...near,...other].slice(0,40);
}
let currentPlace=null,centre=[];
function showPlace(name,lat,lon,km,builtin){
 currentPlace={name,lat,lon,km,builtin,area:$('subtitle').value};centre=[lat,lon];
 $('place').value=name;$('cityList').replaceChildren();
}
function formatCoord(value,i){
 const format=idx('coordFormat'),v=Math.abs(value);
 const side=(i?(value<0?'W':'E'):(value<0?'S':'N'));
 if(!format)return value.toFixed(6)+'°';
 if(format===1)return v.toFixed(6)+'° '+side;
 // Round once before splitting to carry 60 seconds into the next minute.
 const perMinute=format===2?10000:6000,total=Math.round(v*60*perMinute);
 const degrees=Math.floor(total/(60*perMinute)),rem=total%(60*perMinute);
 const minutes=format===2?(rem/perMinute).toFixed(4).padStart(7,'0')+'′':
  String(Math.floor(rem/perMinute)).padStart(2,'0')+'′ '+((rem%perMinute)/100).toFixed(2).padStart(5,'0')+'″';
 return degrees+'° '+minutes+' '+side;
}
function selectPlace(p){
 $('alat').value=p.lat;$('alon').value=p.lon;
}
function init(){
 geo=window.geography;indexPlaces();
 for(const [code,name] of [...geo.countries].sort((a,b)=>a[1].localeCompare(b[1])))$('region').add(new Option(name,code));
 $('place').onfocus=()=> $('place').select();
 $('place').oninput=()=>{
  const q=val('place').trim(),list=$('cityList');list.replaceChildren();
  if(byLabel.has(q)){selectPlace(byLabel.get(q));return}
  if(q)for(const p of matches(q))list.append(new Option(p.label));
 };
 $('place').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('locate').click()}};
 for(const id of ['alat','alon'])$(id).oninput=()=>{$('place').value=''};
}
$('artBtn').onclick=()=>{
 if(!geo)init();populatePalettes();
 $('art').showModal();if(!roadMap)choose(0);else draw();
};
$('art').onclose=()=>{if($('art').open)return;serial++;$('locate').disabled=false};
const coords=(lat,lon,z)=>{
 const n=2**z;return [(lon+180)/360*n,(1-Math.asinh(Math.tan(lat*rad))/pi)/2*n];
};
function example(){
 fitView();
 serial++;$('locate').disabled=false;
 if(mode===0){
  if(!brisbane)brisbane=geo.tiles.flatMap((s,i)=>streets(Uint8Array.from(atob(s),c=>c.charCodeAt(0)),Math.floor(i/2),i%2)).sort((a,b)=>a[0]-b[0]);
  roadMap={paths:brisbane,x:1.192,y:.518,span:.82,z:13,left:7577,top:4746};
 }else terrain=geo.dem;
 const [name,lat,lon]=mode?['Everest',27.988,86.925]:['Brisbane',-27.47,153.026];
 $('artName').value=name;$('place').value='';$('alat').value=lat;$('alon').value=lon;

 $('km').value=mode?69:3.56;$('subtitle').value=mode?'Nepal · China':'Australia';showPlace(name,lat,lon,num('km'),name);$('localTitle').value='';
 draw();
}
function choose(i){
 scene(i);serial++;mode=i;activeRole=i?4:0;showRoles();$('locate').disabled=false;
 [...$('formats').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 $('localArt').hidden=i>1;$('regionArt').hidden=i<2;
 const [a,b,x,y]=[['Street weight','Street detail',40,83],['Vertical relief','Number of ridges',52,48],['River weight','Tributary detail',47,86],['Tower height','Viewing angle',52,50]][i];
 setText('aLabel',a);setText('bLabel',b);$('strength').value=x;$('detail').value=y;for(const el of $('art').querySelectorAll('input[type=range]'))el.previousElementSibling.value=el.value;
 setText('provider',i?'AWS Terrain Tiles':'OpenFreeMap');
 if(i<2)example();
 else{
  $('region').value=i===2?'BRA':'IND';setRegion();
 }
}
[...$('formats').children].forEach((b,i)=>b.onclick=()=>choose(i));
$('artReset').onclick=example;
$('locate').onclick=()=>loadLocation();
async function loadLocation(area){
 if(area){
  $('place').value='';selectPlace(area);$('km').value=area.km;
 }
 const pasted=val('place').match(/^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*$/);
 if(pasted){$('alat').value=pasted[1];$('alon').value=pasted[2];$('place').value=''}
 const lat=+val('alat'),lon=+val('alon'),km=num('km'),q=val('place').trim();
 const hit=area||(q===currentPlace?.name&&lat===currentPlace.lat&&lon===currentPlace.lon?currentPlace:byLabel.get(q));
 if(q&&!hit){
  const results=matches(q),exact=results.filter(p=>p.aliases.includes(cleanPlace(q)));
  const match=exact.length===1?exact[0]:results.length===1?results[0]:null;
  if(!match)return status(results.length?'Choose a place from the list or add its state or country code.':'No matching place. Try a town name or latitude, longitude.');
  $('place').value=match.label;selectPlace(match);return $('locate').onclick();
 }
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||!val('alat')||!val('alon')||Math.abs(lat)>85||Math.abs(lon)>180)return status('Enter latitude from −85 to 85 and longitude from −180 to 180.');
 if(km<1||km>3000)return status('Choose a width between 1 and 3000 km.');
 const world=40075*Math.cos(lat*rad);
 const z=Math.max(1,Math.min(mode?14:15,Math.floor(Math.log2(world/km))));
 const span=Math.min(1,km*2**z/world);
 const token=++serial;status('Loading geography…');$('locate').disabled=true;
 const [x,y]=coords(lat,lon,z),left=Math.floor(x-.5),top=Math.floor(y-.5);
 try{
  const fetchTile=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Tile unavailable');return r};
  const template=area?.tiles?'':mode===0?(await (await fetchTile('https://tiles.openfreemap.org/planet')).json()).tiles[0]:'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  if(!area?.tiles&&!template.startsWith(mode===0?'https://tiles.openfreemap.org/':'https://s3.amazonaws.com/'))throw Error();
  const tmp=document.createElement('canvas');tmp.width=tmp.height=512;const ctx=tmp.getContext('2d');
  const pieces=await Promise.all([0,1,2,3].map(async i=>{
   const a=i%2,b=Math.floor(i/2),n=2**z;
   const r=area?.tiles?new Response(Uint8Array.from(atob(area.tiles[i]),c=>c.charCodeAt(0))):await fetchTile(template.replace('{z}',z).replace('{x}',(left+a+n)%n).replace('{y}',top+b));
   if(token!==serial)return [];
   if(!mode)return streets(new Uint8Array(await r.arrayBuffer()),a,b);
   const bitmap=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none'});ctx.drawImage(bitmap,a*256,b*256);bitmap.close();return [];
  }));
  if(token!==serial)return;
  if(!mode){
   const paths=pieces.flat().sort((a,b)=>a[0]-b[0]);if(!paths.some(p=>p[0]>1))return status('No roads here. Try a different area. Previous poster retained.');
   roadMap={paths,x:x-left,y:y-top,span,z,left,top};
  }else{
   const crop=document.createElement('canvas');crop.width=crop.height=256;const target=crop.getContext('2d');
   target.imageSmoothingEnabled=false;target.drawImage(tmp,(x-left-span/2)*256,(y-top-span/2)*256,span*256,span*256,0,0,256,256);
   const pixels=target.getImageData(0,0,256,256).data;
   terrain=Array.from({length:65536},(_,i)=>pixels[4*i]*256+pixels[4*i+1]-32768);
  }
  fitView();$('localTitle').value='';$('subtitle').value=hit?.area||'';
  $('artName').value=hit?.name||(mode?'Ridgelines':'City streets');$('localTitle').value=area?.local||'';showPlace(hit?.name||lat+', '+lon,lat,lon,km,area?.tiles?area.name:undefined);draw();return true;
 }catch{if(token===serial)status('Could not load online tiles. The previous poster is unchanged. Try Example for offline data.')}
 finally{if(token===serial)$('locate').disabled=false}
};
$('region').onchange=setRegion;
let specialArea=false;
const shortcuts=[
 ['United Arab Emirates','ARE','الإمارات العربية المتحدة'],
 ['Dubai',null,'دبي',25.16,55.3,75,'United Arab Emirates'],
 ['Egypt','EGY','مصر'],['India','IND','भारत'],['Japan','JPN','日本'],
 ['United Kingdom','GBR',''],['Europe',null,'',48.5,11,2900,'Europe'],['Lagos',null,'',6.6,3.4,110,'Nigeria']
];
for(const [name,code,local,lat,lon,km,country] of shortcuts){
 const btn=document.createElement('button');btn.textContent=name;btn.type='button';$('popSpots').append(btn);
 btn.onclick=()=>{
  if(code){$('region').value=code;setRegion()}
  else{
   serial++;grid=null;fitView();specialArea=true;
   const dy=km/222.64,dx=dy/Math.cos(lat*rad);
   const ring=name==='Europe'?[[lon-dx,lat-dy],[lon+dx,lat-dy],[lon+dx,lat+dy],[lon-dx,lat+dy],[lon-dx,lat-dy]]:
    Array.from({length:121},(_,i)=>[lon+dx*Math.cos(pi*i/60),lat+dy*Math.sin(pi*i/60)]);
   region=['area',name,[ring]];land=region[2];$('region').selectedIndex=-1;
   setText('regionNote',name==='Europe'?'Regional window · 2,900 km across':km+' km across · circular view');
  }
  $('artName').value=name;$('localTitle').value=local;$('subtitle').value=country===name?'':country||'';
  for(const b of $('popSpots').children)b.setAttribute('aria-pressed',b===btn);
  draw();return $('getPop').onclick();
 };
}
function setRegion(){
 specialArea=false;$('localTitle').value='';$('subtitle').value='';
 for(const b of $('popSpots').children)b.setAttribute('aria-pressed','false');
 serial++;fitView();grid=null;basins=null;setText('requestNote','');$('riverView').selectedIndex=0;
 region=geo.countries.find(c=>c[0]===val('region'));
 $('artName').value=region[1];land=region[2];
 const c=geo.cities.find(p=>p[1]===region[0]);if(c){const x=c[2],y=c[3];$('continent').selectedIndex=x< -25?(y<13?0:5):x>110&&y<0?3:y>55&&x>50?6:y>36&&x<45?4:x>40?2:1}
 
 updateLink();setText('regionNote',mode===2?'Natural Earth river lines clipped to the selected outline. Colour varies by river rank.':'An oblique view of populated places. Load a grid for density or use city estimates. Hover or tap to inspect.');
 draw();
}
let W,H,paper,ink,C,a,b;
function route(points,project){
 const p=new Path2D();for(const [lon,lat] of points)p.lineTo(...project(lon,lat));return p;
}

const checked=id=>$(id).checked,num=id=>Number(val(id)),idx=id=>$(id).selectedIndex;
let panX=0,panY=0,zoom=1,drag,raf,grid=null,basins=null;
function redraw(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>draw())}
function fitView(){zoom=1;panX=panY=0}
function moveBy(x,y){panX+=x;panY+=y;redraw()}
function magnify(n,x=0,y=0){
 const z=Math.max(.6,Math.min(12,zoom*n));panX=x-(x-panX)*z/zoom;panY=y-(y-panY)*z/zoom;zoom=z;redraw();
}
$('zoomIn').onclick=()=>magnify(1.2);$('zoomOut').onclick=()=>magnify(1/1.2);
$('resetView').onclick=()=>{fitView();draw()};
$('artClose').onclick=()=>$('art').close();
$('printArt').onclick=()=>{draw(true);window.print();draw()};
poster.addEventListener('wheel',e=>{
 e.preventDefault();const r=poster.getBoundingClientRect();magnify(Math.exp(-Math.sign(e.deltaY)*.12),(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5);
},{passive:false});
poster.addEventListener('pointerdown',e=>{poster.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]});
poster.addEventListener('pointermove',e=>{if(!drag)return;moveBy((e.clientX-drag[0])/poster.clientWidth,(e.clientY-drag[1])/poster.clientHeight);drag=[e.clientX,e.clientY]});
poster.onlostpointercapture=()=>drag=null;
poster.onkeydown=e=>{
 const cmd={ArrowLeft:()=>moveBy(-.04,0),ArrowRight:()=>moveBy(.04,0),ArrowUp:()=>moveBy(0,-.04),ArrowDown:()=>moveBy(0,.04),'+':()=>magnify(1.2),'=':()=>magnify(1.2),'-':()=>magnify(1/1.2),'0':()=>{fitView();draw()}}[e.key];
 if(cmd){e.preventDefault();cmd()}
};
const spots=[
 [['Paris',48.86,2.35,12,'France'],['Tokyo',35.681,139.767,14,'Japan','東京'],['Venice',45.438,12.335,4,'Italy','Venezia'],['Melbourne',-37.815,144.96,10,'Australia'],['Dubai',25.2,55.27,18,'UAE','دبي']],
 [['Mount Fuji',35.36,138.73,42,'Japan','富士山'],['Grand Canyon',36.09,-112.11,100,'Arizona'],['Alps',45.83,6.86,170,'Europe'],['Kilimanjaro',-3.07,37.35,80,'Tanzania'],['Iceland',64.97,-19.02,550,'North Atlantic']]
];
function renderAreas(i){
 if(i>1)return;
 const list=$('areaChoice'),prior=list.value;
 list.replaceChildren();
 for(const [label,entries] of [['Built-in',areaTemplates.styles[i].map(e=>e.style)],['My templates',designs],['Published templates',publishedDesigns]]){
  const group=document.createElement('optgroup');group.label=label;
  entries.forEach((d,n)=>{
   if(label!=='Built-in'&&(!d.view||d.kind!==i))return;
   const option=new Option(d.name,label+' · '+d.name);
   if(d.view)option.design=d;
   else option.builtIndex=n;
   group.append(option);
  });
  if(group.children.length)list.append(group);
 }
 if([...list.options].some(o=>o.value===prior))list.value=prior;
}
$('loadArea').onclick=async()=>{
 const option=$('areaChoice').selectedOptions[0];
 if(option.design){
  const d=option.design;
  $('designList').value=designs.includes(d)?String(designs.indexOf(d)):'public:'+publishedDesigns.indexOf(d);
  $('designList').onchange();
  return openTemplate(d);
 }
 const entry=areaTemplates.styles[mode][option.builtIndex];
 const area=areaTemplates.areas[entry.place],design=checkDesign(entry.style);
 if(area.tiles){
  if(!await loadLocation(area))return;
 }else example();
 $('designList').value='';$('designList').onchange();
 await applyDesign(design);
};
function scene(i){
 $('areaPanel').hidden=i>1;
 $('viewOption').hidden=i>1;
 $('saveView').checked=false;renderAreas(i);
 fitView();setText('requestNote','');$('art').querySelector('aside').scrollTop=0;
 for(const [j,key] of ['streets','ridges','rivers','people'].entries())$(key+'Panel').hidden=j!==i;
 $('popArea').hidden=i!==3;$('hydro').hidden=i!==2;$('population').hidden=i!==3;
 $('spots').replaceChildren();$('localTitle').value='';$('subtitle').value='';
 for(const [name,lat,lon,km,country,local] of spots[i]||[]){
  const button=document.createElement('button');button.textContent=name;
  button.onclick=async()=>{$('place').value='';$('alat').value=lat;$('alon').value=lon;$('km').value=km;
   if(await loadLocation()&&mode===i){$('artName').value=name;$('subtitle').value=country;$('localTitle').value=local||'';showPlace(name,lat,lon,km);draw()}};
  $('spots').append(button);
 }
}

$('centreLayer').onclick=()=>{
 const features=window.posterFeatures();if(!features.length)return status('Import your own layer in Map studio first.');
 let x=Infinity,y=Infinity,r=-Infinity,t=-Infinity;
 function bounds(p){if(Array.isArray(p[0]))return p.forEach(bounds);x=Math.min(x,p[0]);y=Math.min(y,p[1]);r=Math.max(r,p[0]);t=Math.max(t,p[1])}
 features.forEach(f=>bounds(f.geometry.coordinates));$('place').value='';$('alat').value=(t+y)/2;$('alon').value=(r+x)/2;
 $('km').value=Math.max(2,Math.min(3000,Math.ceil(180*Math.max(t-y,(r-x)*Math.cos((t+y)*rad/2)))));
 $('overlay').checked=true;$('locate').click();
};
function overlay(k){
 const xy=([lon,lat])=>{let [x,y]=coords(lat,lon,roadMap.z);return [x-roadMap.left,y-roadMap.top]};
 for(const f of window.posterFeatures()){
  const {type,coordinates}=f.geometry,p=f.properties;
  g.fillStyle=p.fill||p['marker-color']||C.at(-1);g.strokeStyle=p.stroke||C[0];g.lineWidth=3/k;
  for(const part of type.startsWith('Multi')?coordinates:[coordinates]){
   if(type.endsWith('Point')){g.beginPath();g.arc(...xy(part),6/k,0,2*pi);g.fill();g.stroke();continue}
   const path=new Path2D(),poly=type.endsWith('Polygon');for(const line of poly?part:[part])for(const pos of line)path.lineTo(...xy(pos));
   if(poly){g.globalAlpha=.45;g.fill(path,'evenodd');g.globalAlpha=1}g.stroke(path);
  }
 }
}
function formats(){
 const size=id=>Math.max(600,Math.min(6000,Math.round(num(id)||1200)));
 return [[2000,2640],[2200,2200],[2880,1920],[2480,3508],[3508,4961],[3508,2480],[1080,1350],[1440,3120],[3840,2160],[size('widthPx'),size('heightPx')]][idx('ratio')];
}

function extent(){
 let x=180,y=90,r=-180,t=-90;
 for(const ring of land)for(const [lon,lat] of ring){x=Math.min(x,lon);r=Math.max(r,lon);y=Math.min(y,lat);t=Math.max(t,lat)}
 return [x,y,r,t];
}
async function service(id,operation){
 const ticket=serial;$(id).disabled=true;setText('requestNote','Loading data…');
 try{const finish=await operation();if(ticket!==serial)return;finish();draw()}
 catch(e){if(ticket===serial)setText('requestNote','Could not load data. '+(e.message||'Try again.')+' Existing view retained.')}
 finally{$(id).disabled=false}
}
$('citiesOnly').onclick=()=>{serial++;grid=null;setText('requestNote','');draw()};
$('getPop').onclick=()=>service('getPop',async()=>{
 const bbox=extent(),[x,y,r,t]=bbox,ratio=(r-x)/(t-y);
 const w=Math.max(20,Math.round(320*Math.min(1,ratio))),h=Math.max(20,Math.round(320*Math.min(1,1/ratio)));
 const url='https://worldpop.arcgis.com/arcgis/rest/services/WorldPop_Population_Density_1km/ImageServer/exportImage?bbox='+bbox+'&bboxSR=4326&imageSR=4326&adjustAspectRatio=false&size='+w+','+h+'&format=lerc&lercVersion=1&time=1577836800000&pixelType=F32&compressionTolerance=0.1&f=image';
 const response=await fetch(url,{signal:AbortSignal.timeout(35000)});
 if(!response.ok)throw Error('WorldPop unavailable.');
 const decoded=Lerc.decode(await response.arrayBuffer());
 if(!decoded.pixels?.length)throw Error('No density values.');
 return ()=>{grid={bbox,decoded};setText('requestNote','WorldPop 2020 · sampled density in people / km². Not population totals.')};
});
function gridCells(){
 const {decoded,bbox:[x,y,r,t]}=grid,{pixels,width,height,mask}=decoded;
 const n=num('gridN'),sx=Math.max(1,Math.round(width/n)),sy=Math.max(1,Math.round(height/n)),cells=[];
 for(let j=0;j<height;j+=sy)for(let i=0;i<width;i+=sx){
  let sum=0,count=0;
  for(let v=j;v<Math.min(j+sy,height);v++)for(let u=i;u<Math.min(i+sx,width);u++){
   const k=v*width+u,q=pixels[0][k];if((!mask||mask[k])&&q>=0&&q<1e7){sum+=q;count++}
  }
  if(sum>0)cells.push(['Density',region[0],x+(r-x)*(i+sx/2)/width,t-(t-y)*(j+sy/2)/height,Math.round(sum/count*10)/10]);
 }
 return cells.filter(c=>c[4]>0);
}
// Read only the .shp entry of a HydroBASINS standard ZIP.
async function basinRings(buffer,bounds){
 const zip=new DataView(buffer),u16=i=>zip.getUint16(i,true),u32=i=>zip.getUint32(i,true);
 let tail=buffer.byteLength-22;
 while(tail>0&&u32(tail)!==0x06054b50)tail--;
 if(!tail)throw Error('Unexpected archive.');
 let p=u32(tail+16);
 for(let i=0;i<u16(tail+10);i++){
  const name=new TextDecoder().decode(new Uint8Array(buffer,p+46,u16(p+28)));
  if(/\.shp$/i.test(name)){
   const offset=u32(p+42),start=offset+30+u16(offset+26)+u16(offset+28);
   if(u32(p+24)>250e6)throw Error('Choose a larger basin size.');
   const bytes=buffer.slice(start,start+u32(p+20));
   const shp=new DataView(u16(p+10)===0?bytes:await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
   const f=j=>shp.getFloat64(j,true),int=j=>shp.getInt32(j,true),items=[];
   const [l,b,r,t]=bounds,tol=(r-l)/2200;
   for(let off=100;off+8<shp.byteLength;){
    const length=shp.getUint32(off+4)*2,s=off+8;off=s+length;
    if(!int(s)||f(s+4)>r||f(s+12)>t||f(s+20)<l||f(s+28)<b)continue;
    const parts=int(s+36),total=int(s+40),base=s+44+4*parts,group=[];
    for(let j=0;j<parts;j++){
     const ring=[],end=j===parts-1?total:int(s+48+4*j);
     for(let k=int(s+44+4*j);k<end;k++){
      const x=f(base+k*16),y=f(base+k*16+8),last=ring.at(-1);
      if(!last||Math.abs(x-last[0])+Math.abs(y-last[1])>tol)ring.push([x,y]);
     }
     if(ring.length>2)group.push(ring);
    }
    if(group.length)items.push(group);
   }
   return items;
  }
  p+=46+u16(p+28)+u16(p+30)+u16(p+32);
 }
 throw Error('No basin polygons found.');
}
function basinUrl(){
 const code=['sa','af','as','au','eu','na','si','ar','gr'][idx('continent')],level=idx('level')+3;
 return 'https://data.hydrosheds.org/file/hydrobasins/standard/hybas_'+code+'_lev0'+level+'_v1c.zip';
}
const updateLink=()=>$('basinLink').href=basinUrl();
$('continent').onchange=$('level').onchange=updateLink;
$('basinFile').onchange=()=>service('getBasin',async()=>{
 const file=$('basinFile').files[0];$('basinFile').value='';
 if(!file||file.size>120e6)throw Error('Choose a standard HydroBASINS ZIP under 120 MB.');
 const rings=await basinRings(await file.arrayBuffer(),extent());
 if(!rings.length)throw Error('No overlapping basins. Check the selected country.');
 return ()=>{basins=rings;$('riverView').selectedIndex=2;setText('requestNote','Local watershed polygons · '+file.name)};
});
$('getBasin').onclick=()=>service('getBasin',async()=>{
 const code=['sa','af','as','au','eu','na','si','ar','gr'][idx('continent')],level=idx('level')+3;
 if(location.protocol==='file:')throw Error('Open the regional ZIP below for offline use.');
 const response=await fetch(basinUrl(),{signal:AbortSignal.timeout(85000)});
 if(!response.ok)throw Error('HydroSHEDS unavailable.');
 const rings=await basinRings(await response.arrayBuffer(),extent());
 if(!rings.length)throw Error('Choose the correct HydroBASINS region.');
 return ()=>{basins=rings;$('riverView').selectedIndex=2;setText('requestNote','HydroBASINS · level '+level+' · '+code.toUpperCase()+' · clipped to selected country.')};
});
function towers(shape,project,head){
 const density=!!grid,points=(density?gridCells():geo.cities.filter(c=>(specialArea||c[1]===region[0])&&c[4]>0)).map(c=>[...project(c[2],c[3]),c]).filter(([x,y])=>{
  if(!density&&!specialArea)return true;
  const p=new DOMPoint(x,y).matrixTransform(g.getTransform());return g.isPointInPath(shape,p.x,p.y);
 }).sort((p,q)=>p[1]-q[1]);
 const max=Math.max(1,...points.map(p=>p[2][4])),angle=num('sun')*rad,light=num('altitude')*rad;
 const sides=checked('hexagons')?6:4,turn=(b-.5)*pi*.86,tilt=Math.sin(num('tilt')*rad);
 for(const [x,y,c] of points){
  const f=(c[4]/max)**(1-.85*num('lift')/100),h=Math.max(1,f*head);
  const w=(density?Math.min(W,H)/num('gridN')*.72:4+10*f)*(1-num('gap')*.009);
  const colour=C[Math.min(C.length-1,Math.floor(f*C.length))];
  const ring=Array.from({length:sides},(_,i)=>{const t=i*2*pi/sides+turn;return [w*Math.cos(t),w*tilt*Math.sin(t)]});
  const face=(pts,fill)=>{g.beginPath();for(const [u,v] of pts)g.lineTo(x+u,y+v);g.closePath();g.fillStyle=fill;g.fill()};
  if(checked('shadows')){const length=h*.23/Math.tan(light);g.strokeStyle='#10192425';g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x-length*Math.cos(angle),y-length*tilt*Math.sin(angle));g.stroke()}
  for(let i=0;i<sides;i++){
   const [u,v]=ring[i],[q,r]=ring[(i+1)%sides];if(q>u)continue;
   const quad=[[u,v],[q,r],[q,r-h],[u,v-h]];
   face(quad,colour);face(quad,'rgba(0,0,0,'+(.26-.24*Math.cos((i+.5)*2*pi/sides+turn-angle)*Math.cos(light))+')');
  }
  const top=ring.map(([u,v])=>[u,v-h]);face(top,colour);face(top,'rgba(255,255,255,'+.4*Math.sin(light)+')');
  marks.push({x,y,h,w,c});
 }
 status(points.length?points.length+' '+(density?'grid cells · peak sampled density '+max.toLocaleString()+' people/km²':'cities · largest estimate '+max.toLocaleString()+' people'):'No estimates available in this area.');
}

function paintStreets(){
 const {paths,x,y,span}=roadMap,k=(checked('edgeMap')||idx('layout')===4)?Math.max(W/span,H/(2*Math.min(y,2-y))):W/span,[road,water,parks,buildings]=assignment();
 g.translate(W/2-k*x,H/2-k*y);g.scale(k,k);g.lineCap='round';
 let count=0;
 for(const [rank,path,ox,oy] of paths){
  if(rank===-3&&!checked('parks')||rank===-2&&!checked('blocks')||rank===-1&&!checked('rails')||rank===6&&!checked('paths')||[0,1].includes(rank)&&!checked('water')||rank>=2&&rank<5-Math.round(b*3))continue;
  g.save();g.beginPath();g.rect(ox,oy,1,1);g.clip();
  if([-3,-2,0].includes(rank)){g.fillStyle=rank===-3?parks:rank===-2?buildings:water;g.fill(path,'evenodd')}
  else{
   if(rank===-1)g.setLineDash([4/k,2/k]);
   g.strokeStyle=rank===-1?ink:rank===1?water:road;
   g.lineWidth=([0,1,.45,.85,1.8,3,.32][rank]||1.4)*(.3+a*2.7)/k;g.stroke(path);count++}
  g.restore();
 }
 if(checked('overlay'))overlay(k);
 status(count+' line features · '+frame+(checked('overlay')&&!window.posterFeatures().length?' · Load a file in Map studio to overlay it.':''));
}
function paintRidges(){
 const rows=25+Math.round(b*150),low=Math.min(...terrain),high=Math.max(...terrain);
 const amp=H*(.08+a*.53),smooth=Math.round(num('smooth')*.09),style=idx('ridgeLook');
 if(checked('inset')){g.translate(.045*W,.045*H);g.scale(.91,.91)}
 g.lineWidth=.45+num('pen')*.047;g.lineJoin='round';
 for(let i=0;i<rows;i++){
  const t=i/(rows-1),y=Math.round(255*t);let p=new Path2D();
  let length=0,peak=0,prev;
  function finish(){
   if(!length)return;
   const f=style===2?peak:t;
   g.strokeStyle=C[Math.min(C.length-1,Math.floor(f*C.length))];
   g.globalAlpha=style===1?.14+t*.86:1;g.stroke(p);g.globalAlpha=1;
   p.lineTo(prev,H+3);p.lineTo(start,H+3);p.closePath();
   g.fillStyle=paper;g.fill(p);
   if(style===3){g.fillStyle=g.strokeStyle;g.globalAlpha=.55;g.fill(p);g.globalAlpha=1}
  }
  let start=0;
  for(let j=0;j<256;j++){
   let sum=0;
   for(let l=-smooth;l<=smooth;l++){
    const q=Math.max(0,Math.min(255,j+l));sum+=terrain[[y*256+q,(255-y)*256+255-q,(255-q)*256+y,q*256+255-y][idx('bearing')]];
   }
   const elevation=sum/(smooth*2+1),h=(elevation-low)/Math.max(1,high-low);
   const pos=j*W/255,yy=amp+(H-amp)*t-h*amp;
   if(checked('dry')&&elevation<=0){finish();p=new Path2D();length=0;continue}
   if(!length){p.moveTo(pos,yy);start=pos}else p.lineTo(pos,yy);
   length++;prev=pos;peak=Math.max(peak,h);
  }
  finish();
 }
 status(rows+' ridges · '+low.toLocaleString()+' to '+high.toLocaleString()+' m · '+frame);
}
function paintRegion(){
 const rings=land,cols=mode===3,theta=cols?(b-.5)*pi*.86:0,tilt=cols?Math.sin(num('tilt')*rad):1;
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
 if(!cols||checked('ground')){g.fillStyle=ink;g.globalAlpha=.07;g.fill(shape);g.globalAlpha=.48;g.strokeStyle=ink;g.lineWidth=1.25;g.stroke(shape);g.globalAlpha=1;}
 if(!cols){
  g.clip(shape);g.lineJoin='round';g.lineCap='round';
  const style=idx('riverView');
  if(style>=2&&!basins)status('Load watersheds under Location to enable this view.');
  if(style>=2&&basins){
   const areas=basins.map(group=>{const p=new Path2D();for(const ring of group){const q=route(ring,project);q.closePath();p.addPath(q)}return p});
   if(style===2){
    areas.forEach((area,i)=>{g.fillStyle=C[i%C.length];g.fill(area,'evenodd');g.strokeStyle=paper;g.lineWidth=.8;g.stroke(area)});
    if(!checked('streams'))return status('HydroBASINS · catchments clipped by country');
   }else{
    g.save();g.resetTransform();
    const buf=document.createElement('canvas');buf.width=poster.width;buf.height=poster.height;const ctx=buf.getContext('2d');
    g.restore();ctx.setTransform(g.getTransform());
    areas.forEach((area,i)=>{ctx.fillStyle=C[i%C.length];ctx.fill(area,'evenodd')});
    g._basinPattern=g.createPattern(buf,'no-repeat');g._basinPattern.setTransform(g.getTransform().inverse());
   }
  }
  let count=0;
  const edges=rings.flat(),xs=edges.map(p=>p[0]),ys=edges.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  for(const [rank,pts] of geo.rivers){
   if(rank>2+Math.round(b*11)||!pts.some(([x,y])=>x>=minX&&x<=maxX&&y>=minY&&y<=maxY))continue;
   g.strokeStyle=C[Math.min(C.length-1,Math.floor(Math.max(0,rank-1)/11*C.length))];
   if(style===1)g.strokeStyle=C[0];
   if(basins&&style===2)g.strokeStyle=paper;
   if(basins&&style===3)g.strokeStyle=g._basinPattern;
   g.shadowBlur=num('glow')*.15;g.shadowColor=C[0];
   g.lineWidth=(.45+3*a)*(checked('wide')?Math.max(.42,2.4-rank*.19):1);g.stroke(route(pts,project));count++;
  }
  if(style>=2&&!basins)return;
  status(count?'River networks · Natural Earth 1:10m · small streams may be absent.':'No river lines available at this detail. Try another region or increase detail.');
 }else{
  towers(shape,project,head);
 }
}

let originX,originY,pw,ph;
function draw(full=false){
 updateViewSummary();
 if(mode<2)frame=centre.map(formatCoord).join('  |  ');
 const [px,py]=formats(),scale=full===true?1:Math.min(1,1550/Math.max(px,py));
 const width=pw=1000*Math.sqrt(px/py*1.32),height=ph=width*py/px;
 poster.width=Math.round(px*scale);poster.height=Math.round(py*scale);g.scale(poster.width/width,poster.height/height);marks=[];
 const rolesNow=assignment();paper=rolesNow[4];ink=rolesNow[5];
 C=picked().values.slice();
  a=num('strength')/100;b=num('detail')/100;
 const title=checked('caption'),layout=idx('layout'),local=checked('showLocal')&&val('localTitle'),fullPage=checked('edgeMap')||layout===4,padding=fullPage?0:num('margin')*.95;
 $('fadeOptions').hidden=!fullPage;$('margin').disabled=fullPage;
 const block=title&&layout<4?Math.min(height*.32,156+(local?45:0)):0;
 W=width-padding*2;H=fullPage?height:height-2*padding-block-32;
 originX=padding;originY=padding+(!fullPage&&layout===3?block:0);
 g.fillStyle=paper;g.fillRect(0,0,width,height);
 g.save();g.translate(originX,originY);g.beginPath();g.rect(0,0,W,H);g.clip();
 g.translate(panX*width+W/2,panY*height+H/2);g.scale(zoom,zoom);g.translate(-W/2,-H/2);
 if(!mode)paintStreets();else if(mode===1)paintRidges();else paintRegion();
 g.restore();
 if(checked('vignette')){
  const grad=g.createLinearGradient(0,originY,0,originY+H);grad.addColorStop(0,paper);grad.addColorStop(.18,paper.slice(0,7)+'00');grad.addColorStop(.8,paper.slice(0,7)+'00');grad.addColorStop(1,paper);g.fillStyle=grad;g.fillRect(originX,originY,W,H);
 }
 g.fillStyle=ink;g.textAlign='center';
 const hydro=mode===2&&basins&&idx('riverView')>=2,pop=mode===3&&grid;
 if(title){
  const centre=layout===3?padding+32:width/2,base=layout===3?padding+Math.max(local?116:74,block*.5):height-padding-96;
  if(fullPage){
   const top=layout===3,reach=Math.max(local?230:180,height*num('fadeReach')/100);
   const fade=g.createLinearGradient(0,top?0:height,0,top?reach:height-reach);
   fade.addColorStop(0,paper);fade.addColorStop(.43,paper);fade.addColorStop(1,paper.slice(0,7)+'00');
   g.save();g.globalAlpha=num('fadeOpacity')/100;g.fillStyle=fade;g.fillRect(0,0,width,height);g.restore();
  }
  const face=idx('fontArt');
  if(layout===2&&!fullPage){
   g.fillStyle=layout===2?ink:ColourEngine.withAlpha(paper,ColourEngine.alpha(paper)*236/255);g.fillRect(padding,base-66-(local?44:0),W,145+(local?44:0));
   g.fillStyle=layout===2?paper:ink;
  }
  if(layout===3)g.textAlign='left';
  g.font=fontSpec('fontArt',(28+num('letterSize')*.56)*(face===3||face===4?1.16:1));
  g.letterSpacing=layout===1?'10px':'0px';g.fillText(layout===1?val('artName').toUpperCase():val('artName'),centre,base,W-30);
  g.letterSpacing='0px';g.font=fontSpec('fontSub',20);
  const sub=val('subtitle')||['City streets','Ridgelines',hydro?'Watersheds':'River network',pop?'Population density · 2020':'City population'][mode];
  g.fillText(sub,centre,base+34,W-32);
  if(mode<2&&checked('showCoords')){g.font=fontSpec('fontCoord',16);g.fillText(frame,centre,base+61,W-24)}
  if(local){g.font=fontSpec('fontLocal',32);g.fillText(local,centre,base-65,W-24)}
 }
 g.fillStyle=ink;g.textAlign='center';
 const credit=['OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors · openstreetmap.org/copyright','Terrain Tiles · Mapzen / AWS · NASA SRTM, USGS & contributors · github.com/tilezen/joerd',hydro?'HydroBASINS © WWF · HydroSHEDS · Lehner & Grill (2013) · Natural Earth':'Natural Earth · Rivers and lake centerlines',pop?'WorldPop 2020 · University of Southampton · CC BY 4.0 · Esri · Natural Earth':'Natural Earth · Populated places · POP_MAX estimates'][mode];
 if(fullPage){g.save();g.globalAlpha=.8;g.fillStyle=paper;g.fillRect(0,height-25,width,25);g.restore()}
 g.fillStyle=contrast(paper);g.font=fontSpec('fontCredit',12);g.fillText(credit,width/2,height-11,width-30);
 $('artCredit').innerHTML=(hydro?'<a href="https://www.hydrosheds.org/products/hydrobasins">HydroBASINS</a> · ':pop?'<a href="https://www.worldpop.org/">WorldPop 2020</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · ':'')+['<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>','<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles sources</a>','<a href="https://www.naturalearthdata.com/">Natural Earth</a>','<a href="https://www.naturalearthdata.com/">Natural Earth</a>'][mode];
 for(const link of $('artCredit').querySelectorAll('a')){link.target='_blank';link.rel='noopener'}
 $('customPage').hidden=idx('ratio')!==9;
 setText('dimensions',px+' × '+py+' px');
}
poster.onpointermove=poster.onpointerdown=e=>{
 if(mode!==3||drag)return;
 const rect=poster.getBoundingClientRect(),x=((e.clientX-rect.left)*pw/rect.width-originX-W/2-panX*pw)/zoom+W/2,y=((e.clientY-rect.top)*ph/rect.height-originY-H/2-panY*ph)/zoom+H/2;
 const p=marks.findLast(m=>Math.abs(m.x-x)<m.w+4&&y>=m.y-m.h-4&&y<=m.y+4);
 setText('artStatus',p?p.c[0]+' · '+p.c[4].toLocaleString()+(grid?' people/km²':' people'):statusText);
};
$('design').oninput=redraw;
$('artDownload').onclick=()=>{
 draw(true);
 const a=document.createElement('a');a.download=(val('artName').replace(/[^a-z0-9_-]+/gi,'-')||'map')+'.png';
 poster.toBlob(blob=>{if(!blob)return status('Try a smaller page.');a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)});draw();
};
})();