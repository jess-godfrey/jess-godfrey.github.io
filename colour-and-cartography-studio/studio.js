/* Colour and Cartography Studio v3.9 — independent interface and workflows. */
(function(){
'use strict';
const E=ColourEngine,$=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const KEY='jg-cartography-v1',SAVED=KEY+'-saved';
const presets=PALETTE_DATA.presets,cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
let importCandidate=null,projectDraft=null,editedRows=null;
const FOLD=KEY+'-fold-styles';
let folds=[];
function readFold(p){
 if(!p||typeof p.name!=='string'||!p.name.trim())throw Error('Each style needs a name.');
 const name=p.name.trim().slice(0,100);
 return {name,id:'fold-'+crypto.randomUUID(),palette:E.validState({...p.palette,name})};
}
try{folds=JSON.parse(localStorage.getItem(FOLD)||'[]').map(readFold)}catch{folds=[]}
function setFolds(next){
 try{localStorage.setItem(FOLD,JSON.stringify(next));folds=next;renderLibrary();return true}
 catch{$('foldMessage').textContent='Browser storage is unavailable or full.';return false}
}
function addFolds(items){
 const next=folds.slice();
 for(const p of items){
  const style=readFold(p),base=style.name;
  let n=2;
  while(next.some(f=>f.name===style.name)){
   const existing=next.find(f=>f.name===style.name);
   if(JSON.stringify({...existing.palette,name:''})===JSON.stringify({...style.palette,name:''})){style.name='';break}
   style.name=base.slice(0,92)+' ('+(n++)+')';
  }
  if(style.name){style.palette.name=style.name;next.push(style)}
 }
 const count=next.length-folds.length;
 if(!setFolds(next))return false;
 $('foldMessage').textContent=count?'Added '+count+' to Fold Styles.':'Already in Fold Styles.';
 return true;
}
let published=[];
const publicGroup='Published Fold Styles';
const repoURL='https://github.com/jess-godfrey/jess-godfrey.github.io/';
const pageURL='https://jess-godfrey.github.io/colour-and-cartography-studio/';
const cacheKey=KEY+'-public-v1';
function publicRecord(p){
 const palette=E.validState(p.palette);
 return {name:p.name,palette};
}
function publicSignature(p){return JSON.stringify(publicRecord(p))}
function parsePublished(data){
 const unique=new Set(),items=[];
 for(const batch of [...Object.values(data||{}),window.foldLibrary]){
  if(!Array.isArray(batch?.foldStyles))continue;
  for(const p of batch.foldStyles){
   try{
    const f=readFold(p),key=publicSignature(f);
    if(!unique.has(key)){unique.add(key);items.push({...f,id:'public-'+items.length})}
   }catch{}
  }
 }
 return items;
}
async function syncPublished(){
 const file=location.protocol==='file:';
 try{
  const r=await fetch((file?pageURL:'./')+'published-styles.json',{cache:'no-store'});
  if(!r.ok)throw Error();
  const data=await r.json();published=parsePublished(data);
  try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
  $('publicStatus').textContent=published.length+' published styles · up to date';
 }catch{
  $('publicStatus').textContent='Could not refresh published styles. Showing the last available collection.';
 }
 $('presetCount').textContent=presets.length+published.length;
 renderLibrary();renderPublication();
 document.dispatchEvent(new Event('publishedpalettes'));
}
function renderPublication(){
 const signs=new Set(published.map(publicSignature));
 $('publicList').replaceChildren();
 for(const p of published){
  const el=document.createElement('div');el.textContent=p.name+' · '+p.palette.mode;$('publicList').append(el);
 }
 for(const input of $('foldOutputs').querySelectorAll('[data-publish]')){
  const done=signs.has(publicSignature(folds[+input.dataset.publish]));
  input.disabled=done;if(done)input.checked=false;
  input.parentElement.title=done?'Already published':'Select for publishing';
  input.nextElementSibling.textContent=done?'Public':'Publish';
 }
 selectionChanged();
}
function chosenStyles(){
 return [...$('foldOutputs').querySelectorAll('[data-publish]:checked:not(:disabled)')].map(input=>publicRecord(folds[+input.dataset.publish]));
}
function selectionChanged(){
 const n=chosenStyles().length;$('reviewStyles').disabled=!n;
 $('reviewStyles').textContent='Review for GitHub ('+n+')';
}
$('foldOutputs').onchange=selectionChanged;
$('refreshPublic').onclick=syncPublished;
$('reviewStyles').onclick=()=>{
 const foldStyles=chosenStyles();if(!foldStyles.length)return;
 const filename='fold_'+Date.now()+'_'+crypto.randomUUID().slice(0,8)+'.json';
 const body=JSON.stringify({foldStyles});
 $('publishNames').replaceChildren();
 for(const p of foldStyles){
  const row=document.createElement('li');
  row.textContent=p.name+' · '+p.palette.mode+' · '+p.palette.colours.length+' source colours';
  $('publishNames').append(row);
 }
 $('batchFile').textContent=filename;
 $('publicJSON').textContent=JSON.stringify({foldStyles},null,2);
 const link=$('openGithub'),url=repoURL+'new/main/_data/fold_styles?filename='+filename+'&value='+encodeURIComponent(body);
 link.hidden=url.length>7000;
 $('uploadNote').textContent=link.hidden?'This selection is large. Download the file, then upload it to GitHub.':'Check that the GitHub editor contains the selected JSON before committing. If it is blank, use the file upload instead.';
 $('downloadBatch').onclick=()=>download(body,filename,'application/json');
 link.onclick=()=>window.open(url,'_blank','noopener,noreferrer');
 $('uploadBatch').href=repoURL+'upload/main/_data/fold_styles';
 $('publishDialog').showModal();
};
published=parsePublished({});
try{published=parsePublished(JSON.parse(localStorage.getItem(cacheKey)||'{}'))}catch{}

function showFoldManager(){
 const row=(p,i,remove)=>`<div class="fold-entry">${remove?`<label class="pub-select"><input type="checkbox" data-publish="${i}" aria-label="Publish ${esc(p.name)}"><span>Publish</span></label>`:''}<div><strong>${esc(p.name)}</strong> <small>${esc(p.palette.mode)}</small><div class="preset-strip">${(p.palette.mode==='bivariate'?E.grid(p.palette).flat():E.ramp(p.palette)).map(c=>'<i style="background:'+c+'"></i>').join('')}</div></div><button class="quiet" ${remove?'data-unfold':'data-fold'}="${i}">${remove?'Remove':'+ Fold Style'}</button></div>`;
 $('foldInputs').innerHTML=saved.map((p,i)=>row(p,i,false)).join('')||'<p>Use Save palette to add a palette first.</p>';
 $('foldOutputs').innerHTML=folds.map((p,i)=>row(p,i,true)).join('')||'<p>No Fold Styles yet.</p>';
 $('foldAll').disabled=!saved.length;$('downloadFolds').disabled=!folds.length;renderPublication();
}
$('foldManager').onclick=()=>{$('foldMessage').textContent='';showFoldManager();$('foldDialog').showModal()};
$('foldDialog').onclick=e=>{
 const {fold,unfold}=e.target.dataset;
 if(fold!=null){addFolds([saved[fold]]);showFoldManager()}
 if(unfold!=null&&confirm('Remove this Fold Style? My palettes will be unchanged.')){
  if(setFolds(folds.filter((_,i)=>i!==+unfold)))$('foldMessage').textContent='Fold Style removed.';
  showFoldManager();
 }
};
$('foldAll').onclick=()=>{addFolds(saved);showFoldManager()};
$('downloadFolds').onclick=()=>download(JSON.stringify({foldStyles:folds},null,2),'Fold-Styles.json','application/json');
$('uploadFolds').onclick=()=>$('foldFile').click();
$('foldFile').onchange=async e=>{
 try{const f=e.target.files[0];if(!f)return;if(f.size>5e6)throw Error('Use a file under 5 MB.');
 const {foldStyles}=JSON.parse(await f.text());
 if(!Array.isArray(foldStyles)||!foldStyles.length||foldStyles.length>500)throw Error('Choose a Fold Styles backup with 1–500 palettes.');
 addFolds(foldStyles);showFoldManager()}
 catch(err){$('foldMessage').textContent=err.message}
 finally{e.target.value=''}
};
function editRows(root,rows,change,remove=false){
 root.replaceChildren();root.classList.add('colour-rows');
 function move(from,to){
  if(from===to||to<0||to>=rows.length)return;
  rows.splice(to,0,rows.splice(from,1)[0]);change(true);
  editRows(root,rows,change,remove);
  root.children[to]?.querySelector('input')?.focus();
 }
 rows.forEach((row,i)=>{
  const line=document.createElement('div');line.className='colour-entry';
  const grip=document.createElement('button');grip.type='button';grip.textContent='⠿';grip.title='Drag to reorder';grip.draggable=true;
  grip.style.background=row.hex;grip.style.color=E.textOn(row.hex);
  grip.ondragstart=e=>e.dataTransfer.setData('application/x-fold-'+root.id.toLowerCase(),String(i));
  line.ondragover=e=>e.preventDefault();
  line.ondrop=e=>{e.preventDefault();const from=e.dataTransfer.getData('application/x-fold-'+root.id.toLowerCase());if(from!=='')move(+from,i)};
  const code=document.createElement('code');code.textContent=row.hex;
  const input=document.createElement('input');input.placeholder='Colour name';input.maxLength=80;input.value=row.name;
  input.setAttribute('aria-label','Name for '+row.hex+' at position '+(i+1));
  input.oninput=()=>{row.name=input.value;change(false)};
  line.append(grip,code,input);
  for(const [label,delta] of [['↑',-1],['↓',1],...(remove?[['×',0]]:[])]){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.disabled=i+delta<0||i+delta>=rows.length;
   b.title=(delta<0?'Move earlier':delta?'Move later':'Remove')+' · '+row.hex;
   b.onclick=()=>{if(delta)move(i,i+delta);else{rows.splice(i,1);change(true);editRows(root,rows,change,remove)}};
   line.append(b);
  }
  if(root.id==='buildRows'){
    const field=document.createElement('label'),slider=document.createElement('input'),out=document.createElement('output');
    field.className='rowTransparency';slider.type='range';slider.min=0;slider.max=100;
    slider.setAttribute('aria-label','Transparency for colour '+(i+1));
    slider.value=Math.round((255-E.alpha(row.hex))*100/255);out.value=slider.value+'%';
    slider.oninput=()=>{
     row.hex=E.withAlpha(row.hex,(100-slider.value)*255/100);
     code.textContent=row.hex;grip.style.background=row.hex;out.value=slider.value+'%';change(false);
    };
    field.append('Transparency',slider,out);line.append(field);
   }
   root.append(line);
 });
}

let state,view='sequential',selected=0,preview='map',vision='normal',bg='light',saved=[],lastByMode={},toastTimer,activeExport=null,dragIndex=null;
function fromPreset(p){return E.validState({mode:p.mode,name:p.name,names:p.names,colours:p.colours,mid:p.mid,steps:p.mode==='diverging'?9:p.exact?p.colours.length:7,space:'oklab',correct:false,size:3,grid:p.grid,corners:p.corners,curve:'linear'});}
function loadPreset(p){if(state)lastByMode[state.mode]=structuredClone(state);state=p.palette?E.validState(p.palette):fromPreset(p);state.preset=p.id;view=state.mode;selected=0;render();renderLibrary();document.querySelector('.sidebar')?.classList.remove('open');}
function initialise(){
 state=fromPreset(presets[0]);state.preset=presets[0].id;
 try{saved=JSON.parse(localStorage.getItem(SAVED)||'[]').filter(p=>p&&p.palette).slice(0,100).map(p=>({id:p.id,name:String(p.name).slice(0,100),palette:E.validState(p.palette)}));}catch{saved=[];}
 try{const raw=location.hash.startsWith('#palette=')?JSON.parse(decodeURIComponent(location.hash.slice(9))):JSON.parse(localStorage.getItem(KEY)||'null');if(raw)state=E.validState(raw.palette||raw);}catch{toast('The saved palette could not be loaded. A fresh palette is ready.');}
 view=state.mode;try{if(localStorage.getItem(KEY+'-theme')==='dark')document.body.classList.add('dark');}catch{}
 const groups=[...new Set(presets.map(p=>p.group))];$('collection').insertAdjacentHTML('beforeend','<option value="saved">My palettes</option><option value="Fold Styles">Fold Styles</option><option value="Published Fold Styles">Published Fold Styles</option>'+groups.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join(''));
 $('presetCount').textContent=presets.length;
 $('brandSwatches').innerHTML=[['Brand colours',PALETTE_DATA.brand],['Jess’s greys',PALETTE_DATA.greys]].map(([title,arr])=>`<h3 class="swatch-group-title">${title}</h3>`+arr.map(c=>`<div class="brand-swatch-row"><button class="brand-swatch-use" data-use="${c.hex}" title="Use ${esc(c.name)} in the selected source colour"><i style="background:${c.hex}"></i><span>${esc(c.name)}<code>${c.hex}</code></span></button><button class="copy-swatch" data-copy="${c.hex}" aria-label="Copy ${esc(c.name)} HEX">Copy</button></div>`).join('')).join('');
 bind();render();renderLibrary();
}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));$('storageStatus').textContent='Work stays in this browser';}catch{$('storageStatus').textContent='Browser storage unavailable · export JSON to keep your work';}}
function modified(){state.preset=null;state.adjustments=null;}
function colours(){return state.mode==='bivariate'?E.grid(state).flat():E.ramp(state);}
function simulate(h){return E.simulate(h,vision);}
function render(){
 $('paletteTitle').textContent=state.name||'Custom palette';let p=presets.find(p=>p.id===state.preset);$('paletteSubtitle').textContent=`${cap(state.mode)} · ${p?p.group:'Custom palette'}${vision!=='normal'?' · '+$('vision').selectedOptions[0].textContent+' preview':''}`;
 document.querySelectorAll('[data-mode]').forEach(b=>{const on=b.dataset.mode===view;b.classList.toggle('active',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 $('editorGrid').hidden=view==='legend';$('legendLab').hidden=view!=='legend';
 $('paletteName').value=state.name;$('steps').max=state.mode==='qualitative'?40:20;$('steps').value=state.mode==='qualitative'?state.colours.length:state.steps;$('stepsValue').textContent=state.mode==='qualitative'?state.colours.length:state.steps;
 $('space').value=state.space;$('correct').checked=state.correct;$('gridSize').value=state.size;$('vision').value=vision;
 $('rampSettings').hidden=state.mode==='bivariate';$('bivariateSettings').hidden=state.mode!=='bivariate';$('correctRow').hidden=state.mode==='qualitative';$('correctionNote').hidden=state.mode==='qualitative';$('space').disabled=state.mode==='qualitative';
 const isBiv=state.mode==='bivariate';$('sourceActions').hidden=isBiv;$('pasteDetails').hidden=isBiv;$('sourceHeading').textContent=isBiv?'Corner colours':'Source colours';$('reverseBtn').hidden=isBiv;
 $('curveButtons').hidden=state.mode==='qualitative'||isBiv;$('chartNote').textContent=isBiv?'Lightness along the X axis, from low to high Y.':state.mode==='qualitative'?'Categories retain their source colours exactly.':'Drag a point or focus it and use the up/down arrow keys.';
 $('paletteHeading').textContent=isBiv?'Your bivariate grid':'Your palette';$('classesTag').textContent=isBiv?`${state.size} × ${state.size}`:`${colours().length} ${state.mode==='qualitative'?'categories':'classes'}`;
 renderSources();renderRamp();renderChart();renderPreview();renderAudit();if(view==='legend')renderLegend();persist();
}
function renderLibrary(){
 let query=$('search').value.trim().toLowerCase(),collection=$('collection').value,mode=view==='legend'?state.mode:view;
 $('libraryScope').textContent=`${cap(mode)} palettes`;
 let all=[...published.map(p=>({...p,mode:p.palette.mode,group:publicGroup,colours:p.palette.mode==='bivariate'?E.grid(p.palette).flat():E.ramp(p.palette)})),...folds.map(p=>({...p,mode:p.palette.mode,group:'Fold Styles',colours:p.palette.mode==='bivariate'?E.grid(p.palette).flat():E.ramp(p.palette)})),...saved.map(p=>({...p,mode:p.palette.mode,group:'My palettes',colours:p.palette.mode==='bivariate'?E.grid(p.palette).flat():p.palette.colours})),...presets];
 all=all.filter(p=>p.mode===mode&&(collection==='all'||(collection==='saved'?p.group==='My palettes':p.group===collection))&&`${p.name} ${p.group}`.toLowerCase().includes(query));
 if(!all.length){$('presetList').innerHTML='<p class="empty-library">No palettes match. Try another collection or palette type.</p>';return;}
 $('presetList').innerHTML=[...new Set(all.map(p=>p.group))].map(g=>`<details class="preset-group" open><summary>${esc(g)} <span class="meta">${all.filter(p=>p.group===g).length}</span></summary>${all.filter(p=>p.group===g).map(p=>`<div class="saved-row"><button class="preset-card ${state.preset===p.id?'active':''}" data-preset="${esc(p.id)}" aria-pressed="${state.preset===p.id}" title="Load ${esc(p.name)}"><span class="preset-strip">${p.colours.map(c=>`<i style="background:${c}"></i>`).join('')}</span><span class="preset-name-row"><span>${esc(p.name)}</span><span class="selected-mark">${state.preset===p.id?'✓':''}</span></span></button>${p.group==='My palettes'?`<button class="delete-saved" data-delete="${esc(p.id)}" aria-label="Remove saved ${esc(p.name)}" title="Remove saved palette">×</button>`:''}</div>`).join('')}</details>`).join('');
}
function renderSources(){
 let isBiv=state.mode==='bivariate',c=isBiv?corners():state.colours;selected=E.clamp(selected,0,c.length-1);
 $('sourceColours').innerHTML=c.map((h,i)=>`<div class="source-row ${selected===i?'selected':''}" data-source="${i}">${isBiv?'':`<input class="colour-name" data-name="${i}" aria-label="Name for colour ${i+1}" maxlength="80" placeholder="Colour name (optional)" value="${esc(state.names[i]||'')}">`}<input type="color" value="${h.slice(0,7)}" data-pick="${i}" aria-label="Pick source colour ${i+1}"><input type="text" value="${h}" data-hex="${i}" aria-label="HEX source colour ${i+1}" maxlength="9" spellcheck="false"><span class="source-meta">${isBiv?['Low','High X','High Y','Both'][i]:'L '+Math.round(E.light(h))}</span>${state.mode==='diverging'?`<button class="source-btn ${i===state.mid?'active':''}" data-mid="${i}" ${i===0||i===c.length-1?'disabled':''} aria-label="Set source colour ${i+1} as midpoint" title="Diverging midpoint">◆</button>`:''}${!isBiv?`<button class="source-btn" data-move="${i}" ${i===0?'disabled':''} aria-label="Move source colour ${i+1} earlier" title="Move earlier">‹</button><button class="source-btn" data-remove="${i}" ${c.length<=(state.mode==='diverging'?3:2)?'disabled':''} aria-label="Remove source colour ${i+1}" title="Remove colour">×</button>`:''}</div>`).join('');
}
function corners(){if(state.grid){let n=state.grid.length;return [state.grid[n-1][0],state.grid[n-1][n-1],state.grid[0][0],state.grid[0][n-1]];}return state.corners;}
function setSource(i,h){try{h=E.normalise(h);if(state.mode==='bivariate'){let c=corners();c[i]=h;state.corners=c;state.grid=null;}else state.colours[i]=h;modified();selected=i;render();renderLibrary();}catch(e){toast(e.message);renderSources();}}
function colourName(h,i){return state.names[state.colours[i]===h?i:state.colours.indexOf(h)]||'';} function renderRamp(){let c=colours(),n=c.length;
 if(state.mode==='bivariate'){$('rampArea').innerHTML=`<div class="bivariate-output"><span class="biv-y-label">Y · low to high</span><div><div class="bivariate-square" style="--n:${state.size}">${c.map((h,i)=>`<button class="biv-cell" title="${esc(colourName(h,i))}" data-copy="${h}" style="background:${simulate(h)};color:${E.textOn(simulate(h))}" aria-label="X ${i%state.size+1}, Y ${state.size-Math.floor(i/state.size)}: ${h}. Copy HEX">${h}</button>`).join('')}</div><div class="biv-x-label">X · low to high</div></div></div>`;
 $('paletteCaption').textContent=state.grid?'Published grid · exact colours at its native size':'Derived grid · four-corner interpolation';return;}
 const grad=state.mode==='qualitative'?c:E.ramp(state,129);
 $('rampArea').innerHTML=(state.mode!=='qualitative'?`<div class="gradient-ramp" style="background:linear-gradient(90deg,${grad.map(simulate).join(',')})" role="img" aria-label="Continuous palette preview"></div><div class="ramp-end-labels"><span>LOW</span>${state.mode==='diverging'?'<span>MIDPOINT</span>':''}<span>HIGH</span></div>`:'')+`<div class="output-swatches" style="--n:${Math.min(n,10)}">${c.map((h,i)=>`<button class="output-swatch" data-copy="${h}" aria-label="Class ${i+1}: ${h}. Copy HEX"><span class="swatch-block" style="background:${simulate(h)};color:${E.textOn(simulate(h))}"><span>${i+1}</span></span><span class="swatch-name">${esc(colourName(h,i))}</span><span class="swatch-code">${h}</span><span class="swatch-light">L ${E.light(h).toFixed(0)}</span></button>`).join('')}</div>`;
 $('paletteCaption').textContent=state.mode==='qualitative'?'Exact source colours · category order preserved':state.adjustments?'Derived ramp · custom lightness':state.correct?'Derived ramp · lightness adjusted':'Derived ramp · source interpolation';
}
function renderChart(){const c=colours(),W=500,H=215,x=i=>32+i*450/(c.length-1),y=l=>185-l*1.58;
 let svg=`<svg viewBox="0 0 ${W} ${H}" aria-label="Palette lightness profile" role="group" id="lightnessSvg">`;
 for(let l of [0,25,50,75,100])svg+=`<path d="M32 ${y(l)}H482" stroke="var(--line)" stroke-width="1"/><text x="23" y="${y(l)+4}" text-anchor="end" font-size="11" fill="var(--muted)" font-family="sans-serif">${l}</text>`;
 if(state.mode==='bivariate'){const rows=E.grid(state);svg+=rows.map((r,i)=>`<path d="${r.map((h,j)=>(j?'L':'M')+(32+j*450/(r.length-1))+','+y(E.light(h))).join(' ')}" fill="none" stroke="${['#007AFF','#74B6FD','#8F3DFA','#BFADED','#298E41'][i]}" stroke-width="2.5"/>`).join('');}
 else{if(state.mode!=='qualitative'){const raw=Array.from({length:101},(_,i)=>E.light(E.hex(E.rawAt(state,i/100))));svg+=`<path d="${raw.map((l,i)=>(i?'L':'M')+(32+i*4.5)+','+y(l)).join(' ')}" fill="none" stroke="#ADB5BD" stroke-dasharray="5 5" stroke-width="2"/>`;}
 svg+=`<path d="${c.map((h,i)=>(i?'L':'M')+x(i)+','+y(E.light(h))).join(' ')}" stroke="var(--accent)" stroke-width="2.5" fill="none"/>`;
 svg+=c.map((h,i)=>`<circle cx="${x(i)}" cy="${y(E.light(h))}" r="${c.length>12?3.5:5}" fill="${h}" stroke="var(--accent)" stroke-width="2" ${state.mode!=='qualitative'?`tabindex="0" role="slider" aria-label="Class ${i+1} lightness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${E.light(h).toFixed(1)}" data-dot="${i}"`:''}><title>Class ${i+1} · L ${E.light(h).toFixed(1)}</title></circle>`).join('');}
 svg+='<text x="32" y="208" font-size="11" fill="var(--muted)">Start</text><text x="482" y="208" text-anchor="end" font-size="11" fill="var(--muted)">End</text></svg>';$('chartArea').innerHTML=svg;
 document.querySelectorAll('[data-curve]').forEach(b=>b.classList.toggle('active',b.dataset.curve===state.curve&&!state.adjustments));
}
function mapSvg(){const c=colours(),background=bg==='dark'?'#212529':bg==='white'?'#FFFFFF':'#F8F9FA';let svg=`<svg viewBox="0 0 480 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustrative map coloured with the palette"><defs><clipPath id="region"><path d="M41 26 124 17 166 31 216 18 267 35 312 18 354 29 376 55 430 70 450 119 421 152 440 188 408 224 341 239 293 228 251 251 214 230 159 242 121 219 78 212 43 172 54 131 28 91Z"/></clipPath></defs><rect width="480" height="270" fill="${background}"/><g clip-path="url(#region)">`;
 const nx=14,ny=9,point=(x,y)=>[x*36+((x*17+y*31)%13)-6,y*33+((x*23+y*11)%15)-7];
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const v=(Math.sin(x*.55+y*.31)+Math.cos(y*.65-x*.24)+2)/4;let idx;if(state.mode==='qualitative')idx=(x*7+y*11+Math.floor(x*y/3))%c.length;else if(state.mode==='bivariate'){let xx=Math.min(state.size-1,Math.floor(v*state.size)),yy=Math.min(state.size-1,Math.floor(((Math.sin(y*.7)+1)/2)*state.size));idx=(state.size-1-yy)*state.size+xx;}else idx=Math.min(c.length-1,Math.floor(v*c.length));svg+=`<polygon points="${[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)].map(p=>p.join(',')).join(' ')}" fill="${simulate(c[idx])}" stroke="${background}" stroke-width="1.1"/>`;}
 svg+=`<path d="M294 0C271 53 325 71 289 115S238 151 259 186 220 249 234 280" fill="none" stroke="${bg==='dark'?'#ADB5BD':'#FFFFFF'}" stroke-width="3.2" opacity=".85"/></g></svg>`;return svg;}
function plotSvg(){let c=colours(),background=bg==='dark'?'#212529':bg==='white'?'#FFFFFF':'#F8F9FA',ink=bg==='dark'?'#ADB5BD':'#6C757D',svg=`<svg viewBox="0 0 480 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustrative plot coloured with the palette"><rect width="480" height="270" fill="${background}"/>`;
 for(let j=0;j<4;j++)svg+=`<path d="M32 ${32+j*62}H455" stroke="${ink}" opacity=".17"/>`;
 for(let i=0;i<45;i++){let xx=42+i*9.2,h=38+(Math.sin(i*.27)+1)*51+Math.cos(i*.73)*15+i*1.3,idx=state.mode==='qualitative'?i%c.length:Math.min(c.length-1,Math.floor((h-20)/210*c.length));svg+=`<rect x="${xx}" y="${232-h}" width="7" height="${h}" fill="${simulate(c[Math.max(0,idx)])}" rx="1"/>`;}
 return svg+'<path d="M32 23V232H455" fill="none" stroke="'+ink+'" opacity=".4"/></svg>';}
function renderPreview(){$('contextPreview').innerHTML=preview==='map'?mapSvg():plotSvg();}
function renderAudit(){let c=colours(),a=E.audit(c,state.mode,state.size),ls=c.map(E.light),monotonic=ls.every((v,i)=>!i||v<=ls[i-1]+.2)||ls.every((v,i)=>!i||v>=ls[i-1]-.2);$('auditTitle').textContent=state.mode==='sequential'?(monotonic?'Ordered lightness':'Lightness changes direction'):state.mode==='qualitative'?'Category separation':state.mode==='bivariate'?'Bivariate palette checks':'Diverging palette checks';$('auditText').textContent=`Closest ${state.mode==='qualitative'?'pair':'neighbours'} in the checks: ΔEOK ${a.min.toFixed(1)} (classes ${a.pair[0]} & ${a.pair[1]}, ${ {normal:'standard vision',protan:'protanopia',deutan:'deuteranopia',tritan:'tritanopia'}[a.pair[2]]}). ${a.min<3?'Some colours may be difficult to distinguish. ':''}Use labels or patterns where colour alone is insufficient.`;}
function changeMode(mode){if(mode==='legend'){view='legend';render();renderLibrary();return;}lastByMode[state.mode]=structuredClone(state);if(lastByMode[mode]){state=lastByMode[mode];view=mode;selected=0;render();renderLibrary();}else loadPreset(presets.find(p=>p.mode===mode));}
function getLegend(){
 const c=colours(),title=$('legendTitle').value,sub=$('legendSubtitle').value,ink=$('legendInk').value,min=Number($('legendMin').value),max=Number($('legendMax').value),labels=$('legendLabels').value.split('\n').map(s=>s.trim()).filter(Boolean),vertical=$('legendOrientation').value==='vertical';
 if(!Number.isFinite(min)||!Number.isFinite(max)||max<=min)throw Error('Legend maximum must be greater than its minimum.');
 const n=c.length;if(labels.length&&labels.length!==n)throw Error(`Enter exactly ${n} class labels, or leave the labels blank.`);
 let W=720,H=240,body='';const text=(x,y,s,size=14,anchor='start',extra='')=>`<text x="${x}" y="${y}" fill="${ink}" font-family="Arial,sans-serif" font-size="${size}" text-anchor="${anchor}" ${extra}>${esc(s)}</text>`;
 if(state.mode==='bivariate'){W=540;H=410;let size=state.size,cell=210/size;body=c.map((h,i)=>`<rect x="${150+i%size*cell}" y="${100+Math.floor(i/size)*cell}" width="${cell}" height="${cell}" fill="${h}"/>`).join('');body+=text(255,345,$('legendX').value,16,'middle')+text(113,205,$('legendY').value,16,'middle','transform="rotate(-90 113 205)"')+text(150,328,'Low',11)+text(360,328,'High',11,'end')+text(140,112,'High',11,'end')+text(140,308,'Low',11,'end');}
 else if(state.mode==='qualitative'){W=vertical?650:Math.max(720,Math.min(5,n)*155+60);let cols=vertical?1:Math.min(5,n),rows=Math.ceil(n/cols);H=110+rows*42+30;body=c.map((h,i)=>{let x=32+(i%cols)*(W-64)/cols,y=112+Math.floor(i/cols)*42;return `<rect x="${x}" y="${y-18}" width="23" height="23" rx="2" fill="${h}"/>`+text(x+33,y,labels[i]||colourName(h,i)||`Class ${i+1}`,13);}).join('');}
 else if(vertical){W=440;H=Math.max(430,labels.length*n?160+n*32:440);let height=H-160,w=43,x=65,y=105,continuous=$('legendStyle').value==='continuous';if(continuous)body=`<defs><linearGradient id="legendGradient" x1="0" x2="0" y1="1" y2="0">${E.ramp(state,129).map((h,i)=>`<stop offset="${i/128}" stop-color="${h}"/>`).join('')}</linearGradient></defs><rect x="${x}" y="${y}" width="${w}" height="${height}" fill="url(#legendGradient)"/>`;else body=c.map((h,i)=>`<rect x="${x}" y="${y+height-(i+1)*height/n}" width="${w}" height="${height/n+.1}" fill="${h}"/>`).join('');let count=labels.length||Math.min(6,n+1);for(let i=0;i<count;i++){let pos=labels.length?(i+.5)/n:i/(count-1),val=min+(max-min)*pos,yy=y+height*(1-pos);body+=text(x+w+13,yy+4,labels[i]||formatNum(val),13);}}
 else{let x=32,y=105,w=656,h=42,continuous=$('legendStyle').value==='continuous';if(continuous)body=`<defs><linearGradient id="legendGradient">${E.ramp(state,129).map((h,i)=>`<stop offset="${i/128}" stop-color="${h}"/>`).join('')}</linearGradient></defs><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#legendGradient)"/>`;else body=c.map((h,i)=>`<rect x="${x+i*w/n}" y="${y}" width="${w/n+.1}" height="42" fill="${h}"/>`).join('');if(labels.length){body+=labels.map((l,i)=>text(x+(i+.5)*w/n,y+65,l,Math.max(9,14-Math.max(0,n-7)*.4),'middle')).join('');}else{let count=Math.min(6,n+1);for(let i=0;i<count;i++){let pos=i/(count-1);body+=`<path d="M${x+pos*w} ${y+h}v6" stroke="${ink}"/>`+text(x+pos*w,y+h+25,formatNum(min+(max-min)*pos),13,'middle');}}}
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)} legend">${text(32,39,title,23)}${text(32,67,sub,14)}${body}</svg>`;
}
function formatNum(n){return Number(n.toPrecision(5)).toLocaleString('en-AU',{maximumFractionDigits:5});}
function renderLegend(){try{$('legendPreview').innerHTML=getLegend();$('downloadSvg').disabled=false;$('downloadPng').disabled=false;}catch(e){$('legendPreview').innerHTML=`<p class="legend-error">${esc(e.message)}</p>`;$('downloadSvg').disabled=true;$('downloadPng').disabled=true;}$('legendModeTag').textContent=cap(state.mode);}
async function downloadLegend(type){try{const svg=getLegend();if(type==='svg'){download(svg,safeName()+'_legend.svg','image/svg+xml');return;}let blob=new Blob([svg],{type:'image/svg+xml'}),u=URL.createObjectURL(blob),img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=u;});let canvas=document.createElement('canvas');canvas.width=img.width*3;canvas.height=img.height*3;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(u);canvas.toBlob(b=>{if(!b)return toast('PNG export failed. Try SVG.');download(b,safeName()+'_legend.png','image/png');});}catch(e){toast(e.message||'Unable to export the legend.');}}
function safeName(){return (state.name||'palette').replace(/[^a-z0-9_-]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,90)||'palette';}
function exportData(format){
 const c=colours(),n=c.length,name=state.name||'Custom palette',id='jg_'+safeName().toLowerCase(),biv=state.mode==='bivariate',qual=state.mode==='qualitative',rows=biv?E.grid(state):null,rangeMin=Number($('dataMin').value),rangeMax=Number($('dataMax').value),rangeOk=Number.isFinite(rangeMin)&&Number.isFinite(rangeMax)&&rangeMax>rangeMin;
 const rgb=h=>E.rgb(h).map(v=>Math.round(v*255)),json=JSON.stringify,quoted=c.map(h=>json(h)).join(', '),samples=!biv&&!qual?E.ramp(state,129):c,ext={hex:'txt',csv:'csv',python:'py',r:'R',css:'css',qgis:biv?'txt':'xml',clr:'clr',arcpy:'py',gdal:'txt',cpt:'cpt',rustgis:'rgisramp',json:'json',stylx:'stylx'};
 let text='',hint='';
 switch(format){
 case 'stylx':{
 const payload={name,names:c.map(colourName),mode:state.mode,colours:c,grid:rows,samples:!biv&&!qual?E.ramp(state,17):null};
 const items=StylxExport.describe(payload),schemes=items.filter(i=>i.classId===2);
 text=`ArcGIS Pro style: ${name}.stylx\n\nColour schemes\n${schemes.map(i=>'• '+i.name).join('\n')}\n\nIndividual colour swatches: ${c.length}\nColour model: sRGB · opaque\n\nAdd in ArcGIS Pro:\nCatalog / Styles / Add / Add Style\nChoose the downloaded .stylx file.\n\nThen choose the scheme in Symbology (Show all / Show names).${biv?' Match the Bivariate Colors grid size to this export.':''}`;
 hint=biv?'Native bivariate colour scheme. Grid rows follow the preview: high Y at the top, low X on the left.':qual?'Native fixed colour scheme with your exact category colours, plus individual colour swatches.':'Includes a sampled continuous ramp and an exact fixed scheme for the displayed classes, plus individual colour swatches. ArcGIS Pro uses CIELAB segments between the continuous samples.';
 return {text,hint,extension:'stylx',binary:true,payload};
 }
 case 'hex':text=biv?rows.map(r=>r.join(', ')).join('\n'):c.join(', ');hint=biv?'Rows run from high Y to low Y; columns from low X to high X.':'Output colours, in the order shown.';break;
 case 'json':text=JSON.stringify({app:'Colour and Cartography Studio',version:'3.9',palette:state,colours:c,...(biv?{grid:rows}:{}),source_colours:state.colours,exported_at:new Date().toISOString()},null,2);hint='Portable, editable palette project. Import this file to restore settings and colours.';break;
 case 'csv':text='class,x_class,y_class,hex,red,green,blue,oklab_L,name\n'+c.map((h,i)=>[i+1,biv?i%state.size+1:'',biv?state.size-Math.floor(i/state.size):'',h,...rgb(h),E.light(h).toFixed(4),'"'+colourName(h,i).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"'].join(',')).join('\n');hint='Class indices start at 1. Bivariate rows begin at high Y; explicit X/Y fields remove ambiguity.';break;
 case 'python':text=biv?`# Colour and Cartography Studio v3.9 — bivariate grid\n# Rows: high Y to low Y. Columns: low X to high X.\n${id} = ${JSON.stringify(rows,null,4)}\n\ndef palette_colour(x_class, y_class):\n    """Return HEX for 1-based X and Y classes (low to high)."""\n    if not (1 <= x_class <= ${state.size} and 1 <= y_class <= ${state.size}):\n        raise ValueError("Class indices are outside the grid.")\n    return ${id}[${state.size} - y_class][x_class - 1]\n`:`# Colour and Cartography Studio v3.9\nfrom matplotlib.colors import ListedColormap${qual?'':', LinearSegmentedColormap'}\n\ncolours = [${quoted}]\ncmap_steps = ListedColormap(colours, name=${json(id+'_steps')})\n${qual?'':`# 129 evaluated samples; Matplotlib interpolates between these in RGB.\ncmap = LinearSegmentedColormap.from_list(\n    ${json(id)},\n    ${json(samples)},\n    N=256,\n)\n`}\n# Use cmap_steps for classed data; the first colour represents the lowest class.\n`;hint=biv?'Plain Python lookup; no additional dependency required.':'Requires Matplotlib in the Python environment where you run the code.';break;
 case 'r':text=biv?`# Colour and Cartography Studio — biscale naming, 1-based X-Y classes\n${id} <- c(\n${rows.flatMap((r,y)=>r.map((h,x)=>`  "${x+1}-${state.size-y}" = "${h}"`)).join(',\n')}\n)\n# biscale::bi_scale_fill(pal = ${id}, dim = ${state.size})\n`:`library(ggplot2)\n${id} <- c(${(qual?c:samples).map(h=>json(h)).join(', ')})\n# ${qual?`scale_fill_manual(values = ${id})`:`scale_fill_gradientn(colours = ${id}, space = "Lab")`}\n# Gradient rendering varies with the receiving tool's interpolation.\n`;hint='Requires ggplot2 (or biscale for a bivariate map).';break;
 case 'css':text=biv||qual?`:root {\n${c.map((h,i)=>`  --${id.replaceAll('_','-')}-${i+1}: ${h};`).join('\n')}\n}`:`:root {\n${c.map((h,i)=>`  --${id.replaceAll('_','-')}-${i+1}: ${h};`).join('\n')}\n}\n\n.palette {\n  background: linear-gradient(90deg, ${samples.join(', ')});\n}\n`;hint=biv?'Variables follow grid row order: high Y first.':'Colours are expressed as sRGB HEX values.';break;
 case 'qgis':
 if(biv){text=Array.from({length:state.size},(_,x)=>Array.from({length:state.size},(_,y)=>`${String.fromCharCode(65+x)}${y+1} ${rows[state.size-1-y][x]}`).join('\n')).join('\n');hint='QGIS Bivariate plugin: Custom / Staridas import. Letters are X classes; numbers are Y classes (both low to high).';}
 else{let opts=qual?c.flatMap((h,i)=>[[`preset_color_${i}`,rgb(h).concat(E.alpha(h)).join(',')],[`preset_color_name_${i}`,h]]):[['color1',rgb(samples[0]).concat(E.alpha(samples[0])).join(',')],['color2',rgb(samples.at(-1)).concat(E.alpha(samples.at(-1))).join(',')],['discrete','0'],['stops',samples.slice(1,-1).map((h,i)=>`${(i+1)/(samples.length-1)};${rgb(h).concat(E.alpha(h)).join(',')}`).join(':')]];opts.push(['rampType',qual?'preset':'gradient']);text=`<!DOCTYPE qgis_style>\n<qgis_style version="2">\n  <symbols/>\n  <colorramps>\n    <colorramp type="${qual?'preset':'gradient'}" name="${esc(name)}" tags="Colour and Cartography Studio">\n      <Option type="Map">\n${opts.map(([k,v])=>`        <Option type="QString" name="${k}" value="${esc(v)}"/>`).join('\n')}\n      </Option>\n    </colorramp>\n  </colorramps>\n</qgis_style>\n`;hint=qual?'QGIS: Settings / Style Manager / Import Item(s). Imports a fixed preset ramp.':'QGIS: Settings / Style Manager / Import Item(s). Imports a gradient ramp with 129 samples.';}break;
 case 'clr':text=c.map((h,i)=>`${i+1} ${rgb(h).join(' ')}`).join('\n')+'\n';hint='ArcGIS Pro raster colormap, class codes 1–N. For an integer single-band raster. Remap class codes to your actual raster values. This is not a .stylx style.';break;
 case 'arcpy':text=`# Run in an ArcGIS Pro Notebook (requires ArcPy).\n# Updates display colours only. Does not save or modify your source data.\nimport arcpy\n\nLAYER_NAME = "REPLACE_WITH_YOUR_FEATURE_LAYER"\nCOLOURS = ${json(c)}\n\naprx = arcpy.mp.ArcGISProject("CURRENT")\nif aprx.activeMap is None:\n    raise RuntimeError("Activate a map before running this cell.")\nmatches = [lyr for lyr in aprx.activeMap.listLayers()\n           if lyr.longName == LAYER_NAME and lyr.isFeatureLayer]\nif len(matches) != 1:\n    raise ValueError("Set LAYER_NAME to one exact, unique feature layer longName.")\nlayer = matches[0]\nsym = layer.symbology\nif not hasattr(sym, "renderer"):\n    raise TypeError("This layer has no supported feature renderer.")\nkind = sym.renderer.type\nif kind == "UniqueValueRenderer":\n    items = [item for group in sym.renderer.groups for item in group.items]\nelif kind == "GraduatedColorsRenderer":\n    items = sym.renderer.classBreaks\nelif kind == "SimpleRenderer":\n    items = [sym.renderer]\nelse:\n    raise TypeError(f"Renderer {kind} is not supported by this export.")\nif len(items) != len(COLOURS):\n    raise ValueError(f"Renderer has {len(items)} classes; palette has {len(COLOURS)}. "\n                     "Set up matching classes first; review their order in Symbology.")\nfor item, colour in zip(items, COLOURS):\n    channels = [int(colour[i:i+2], 16) for i in (1, 3, 5)]\n    item.symbol.color = {"RGB": channels + [round(int(colour[7:9], 16) * 100 / 255) if len(colour) == 9 else 100]}\nlayer.symbology = sym\nprint("Colours applied to the current map. Review the legend before saving the project.")\n`;hint='ArcGIS Pro only. Applies colours to an existing feature renderer with matching class count, in renderer order. Review class order before running. Native Bivariate Colors rendering is not supported by this snippet.';break;
 case 'gdal':if(!rangeOk&&!qual&&!biv)throw Error('Data maximum must be greater than its minimum.');text=c.map((h,i)=>`${qual||biv?i+1:rangeMin+(rangeMax-rangeMin)*i/(n-1)} ${rgb(h).join(' ')} ${E.alpha(h)}`).join('\n')+'\nnv 0 0 0 0\n';hint=qual||biv?'Exact class codes 1–N. Use gdaldem color-relief with -alpha -exact_color_entry. NoData is transparent.':'Data values are spaced across the specified range. Use gdaldem color-relief input.tif ramp.txt output.tif -alpha. NoData is transparent.';break;
 case 'cpt':if(!rangeOk&&!qual&&!biv)throw Error('Data maximum must be greater than its minimum.');text='# COLOR_MODEL = RGB\n'+(qual||biv?c.map((h,i)=>`${i+1}\t${rgb(h).join('/')}\t;Class ${i+1}`).join('\n'):c.slice(0,-1).map((h,i)=>`${rangeMin+(rangeMax-rangeMin)*i/(n-1)}\t${rgb(h).join('/')}\t${rangeMin+(rangeMax-rangeMin)*(i+1)/(n-1)}\t${rgb(c[i+1]).join('/')}`).join('\n'))+'\nN\t128/128/128\n';hint='GMT RGB colour palette table. Sequential and diverging tables span the specified data range; categories use keys 1–N.';break;
 case 'rustgis':text=json([{name,kind:biv?'qualitative':state.mode,stops:c}],null,2);hint=biv?'Bivariate cells exported as a flattened qualitative ramp, high Y row first.':'RustGIS custom colour ramp.';break;
 }
 if(c.some(h=>E.alpha(h)<255)&&['clr','cpt'].includes(format))hint='This RGB export omits transparency. '+hint;
 return {text,hint,extension:ext[format]};
}
function updateExport(){
 try{activeExport=exportData($('exportFormat').value);$('exportCode').textContent=activeExport.text;$('exportHint').textContent=activeExport.hint;$('copyExport').disabled=!!activeExport.binary;$('downloadExport').disabled=false;$('downloadExport').textContent=activeExport.binary?'Download .stylx':'Download file';}
 catch(e){activeExport=null;$('exportCode').textContent=e.message;$('exportHint').textContent='Update the palette settings to use this format.';$('copyExport').disabled=true;$('downloadExport').disabled=true;}
 $('exportRange').hidden=!['gdal','cpt'].includes($('exportFormat').value)||state.mode==='qualitative'||state.mode==='bivariate';
}
async function downloadCurrentExport(){
 const job=activeExport;if(!job)return;
 if(!job.binary){download(job.text,safeName()+'.'+job.extension,$('exportFormat').value==='json'?'application/json':'text/plain');return;}
 // Freeze the selected palette while the SQLite engine initialises.
 const payload=structuredClone(job.payload),filename=(payload.name||'palette').replace(/[^a-z0-9_-]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,90)||'palette';
 $('downloadExport').disabled=true;$('downloadExport').textContent='Building style…';$('exportFormat').disabled=true;
 try{const bytes=await StylxExport.create(payload);download(bytes,filename+'.stylx','application/octet-stream');}
 catch(e){toast('Style export failed: '+(e.message||'Unable to build the file.'));}
 finally{$('exportFormat').disabled=false;updateExport();}
}
function openExport(){$('exportSummary').textContent=`${state.name} · ${cap(state.mode)} · ${colours().length} colours`;updateExport();$('exportDialog').showModal();}
function download(data,name,type='text/plain'){let u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);toast('Download prepared: '+name);}
async function copy(text){try{await navigator.clipboard.writeText(text);toast('Copied to clipboard');}catch{const a=document.createElement('textarea');a.value=text;document.body.append(a);a.select();try{if(!document.execCommand('copy'))throw Error();toast('Copied to clipboard');}catch{toast('Clipboard unavailable. Use Download file.');}a.remove();}}
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').classList.add('visible');toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),4000);}
function showAbout(){
 $('aboutContent').innerHTML=`<p><strong>Colour and Cartography Studio v3.9</strong> is a browser-based workbench for building colour palettes and legends. Pick a terrain palette, extract colours from a photograph or upload local map data.</p><h3>How to use it</h3><p>Choose a palette type and preset, or use Import palette / Paste HEX to start from a colour list. Edit the source colours, choose the number of classes, and review the lightness profile and map preview. Click a source row and then a brand swatch to use it. Save favourites under My palettes; export JSON to back them up.</p><h3>Colour and accessibility checks</h3><p>Oklab calculations follow <a href="https://bottosson.github.io/posts/oklab/" target="_blank" rel="noopener noreferrer">Björn Ottosson’s published matrices</a>. Even lightness sets a target lightness along the ramp; colours outside sRGB lose chroma to retain that lightness and hue. Manual lightness edits create derived colours. HEX quantisation can introduce deviations, particularly very close to black where 8-bit steps are coarse.</p><p>Colour vision previews use the severity-1 matrices of <a href="https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html" target="_blank" rel="noopener noreferrer">Machado, Oliveira &amp; Fernandes (2009)</a>, applied to linear sRGB. Greyscale uses relative luminance. These are approximations. The reported ΔEOK is the minimum OKLab distance (×100) under standard vision and the three simulations. It is a diagnostic, not an accessibility certification or a text contrast score. For bivariate grids, neighbour checks include both axes. Exports always use the unsimulated output colours.</p><h3>Palette sources</h3><p>See CREDITS.md for palette families and methods.</p><h3>GIS exports</h3><p>For ArcGIS Pro: download STYLX and add it under Catalog / Styles / Add / Add Style. The style includes the current scheme and individual output colours. Ramps include continuous and exact fixed class schemes. For bivariate work, use a 2 × 2, 3 × 3 or 4 × 4 grid. You can also use CLR for classed integer rasters, or the exported ArcPy cell for feature layers with an existing matching renderer. These are different workflows. CLR does not create a style item. For QGIS, import the XML in Style Manager. Generated snippets and style files have been checked for syntax and structure; final display in ArcGIS Pro, QGIS, R, GDAL and RustGIS needs local review.</p><h3>Files and privacy</h3><p>Examples and editing work offline. Loading a new street or mountain location sends tile coordinates to OpenFreeMap or AWS Terrain Tiles. Optional density and watershed requests send a country extent to WorldPop or a region request to HydroSHEDS.  It sends no palette contents to external APIs. Work and favourites are stored only in this browser; clearing browser data removes them. A copied palette link embeds its palette settings, so share it only with the intended recipients. Native ArcGIS Pro .stylx, CLR and ArcPy exports are supplied. The style writer runs entirely in your browser using the embedded sql.js SQLite engine (MIT licence, included in the package). ArcGIS Pro and QGIS imports require local review in those applications.</p>`;
 $('aboutDialog').showModal();
}
function switchImportTab(tab){
 const paste=tab==='paste';$('importPastePanel').hidden=!paste;$('importJsonPanel').hidden=paste;
 for(const b of document.querySelectorAll('[data-import-tab]')){const on=b.dataset.importTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}
}
function updateImportPreview(){
 importCandidate=null;$('importHex').removeAttribute('aria-invalid');$('importPreview').innerHTML='';$('applyHexImport').disabled=true;$('importFeedback').classList.remove('invalid');
 if(!$('importHex').value.trim()){$('importFeedback').textContent='Paste your colours to see a preview.';return;}
 try{
  importCandidate=PaletteImport.makePalette(editedRows?JSON.stringify(editedRows):$('importHex').value,$('importName').value,$('importMode').value,E);
  if(projectDraft&&projectDraft.mode===importCandidate.mode){
   importCandidate=E.validState({...projectDraft,name:importCandidate.name,colours:importCandidate.colours,names:importCandidate.names});
  }
  const c=importCandidate.colours,biv=importCandidate.mode==='bivariate';
  $('importFeedback').textContent=`${c.length} colours · editable order${biv?' · '+importCandidate.size+' × '+importCandidate.size+' grid, top row first':importCandidate.mode==='qualitative'?' · exact category colours':' · source colours for a derived ramp'}`;
  const rows=c.map((hex,i)=>({hex,name:importCandidate.names[i]}));
  $('importFeedback').textContent+=' · Name colours and drag chips or use the arrows to reorder.';
  editRows($('importPreview'),rows,moved=>{
   importCandidate.colours=rows.map(r=>r.hex);
   importCandidate.names=rows.map(r=>r.name.trim());
   if(moved){
    importCandidate.adjustments=null;
    if(biv){const n=Math.sqrt(rows.length);importCandidate.grid=Array.from({length:n},(_,i)=>importCandidate.colours.slice(i*n,(i+1)*n))}
   }
   if(projectDraft)projectDraft=structuredClone(importCandidate);
   editedRows=rows;
  });
  $('applyHexImport').disabled=false;
 }catch(e){$('importFeedback').textContent=e.message;$('importFeedback').classList.add('invalid');$('importHex').setAttribute('aria-invalid','true');}
}
function bind(){
 document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>changeMode(b.dataset.mode)));
 $('search').addEventListener('input',renderLibrary);$('collection').addEventListener('change',renderLibrary);
 $('presetList').addEventListener('click',e=>{let b=e.target.closest('[data-preset]');if(b){const p=presets.find(p=>p.id===b.dataset.preset)||saved.find(p=>p.id===b.dataset.preset)||folds.find(p=>p.id===b.dataset.preset)||published.find(p=>p.id===b.dataset.preset);if(p)loadPreset(p);}let d=e.target.closest('[data-delete]');if(d){saved=saved.filter(p=>p.id!==d.dataset.delete);try{localStorage.setItem(SAVED,JSON.stringify(saved));}catch{toast('Unable to update saved palettes.');}renderLibrary();}});
 $('presetsTab').onclick=()=>libraryView(false);$('swatchesTab').onclick=()=>libraryView(true);
 $('brandSwatches').onclick=e=>{let u=e.target.closest('[data-use]');if(u)setSource(selected,u.dataset.use);};
 document.body.addEventListener('click',e=>{let b=e.target.closest('[data-copy]');if(b)copy(b.dataset.copy);let close=e.target.closest('[data-close]');if(close)$(close.dataset.close).close();});
 $('sourceColours').addEventListener('focusin',e=>{const r=e.target.closest('[data-source]');if(r){selected=Number(r.dataset.source);document.querySelectorAll('[data-source]').forEach(el=>el.classList.toggle('selected',el===r));}});
 $('sourceColours').addEventListener('input',e=>{if(!e.target.matches('[data-name]'))return;state.names[Number(e.target.dataset.name)]=e.target.value.trim();modified();renderRamp();persist();}); $('sourceColours').addEventListener('change',e=>{if(e.target.matches('[data-hex]'))setSource(Number(e.target.dataset.hex),e.target.value);if(e.target.matches('[data-pick]'))setSource(Number(e.target.dataset.pick),e.target.value+(state.mode==="bivariate"?corners():state.colours)[Number(e.target.dataset.pick)].slice(7));});
 $('sourceColours').addEventListener('click',e=>{const r=e.target.closest('[data-source]');if(r)selected=Number(r.dataset.source);const b=e.target.closest('button');if(!b)return;if(b.dataset.mid!==undefined){state.mid=Number(b.dataset.mid);modified();}if(b.dataset.move!==undefined){let i=Number(b.dataset.move);[state.names[i],state.names[i-1]]=[state.names[i-1],state.names[i]];[state.colours[i],state.colours[i-1]]=[state.colours[i-1],state.colours[i]];if(state.mid===i)state.mid--;else if(state.mid===i-1)state.mid++;modified();}if(b.dataset.remove!==undefined){let i=Number(b.dataset.remove);state.colours.splice(i,1);state.names.splice(i,1);state.mid=E.clamp(state.mid-(i<state.mid?1:0),1,state.colours.length-2);modified();}render();renderLibrary();});
 $('paletteName').addEventListener('input',()=>{state.name=$('paletteName').value;state.preset=null;$('paletteTitle').textContent=state.name||'Custom palette';persist();});
 $('steps').addEventListener('input',()=>{let n=Number($('steps').value);if(state.mode==='qualitative'){while(state.colours.length<n)state.colours.push(nextColour());state.colours=state.colours.slice(0,n);state.names=state.colours.map((_,i)=>state.names[i]||"");}else state.steps=n;modified();render();renderLibrary();});
 $('space').addEventListener('change',()=>{state.space=$('space').value;modified();render();});$('correct').addEventListener('change',()=>{state.correct=$('correct').checked;state.adjustments=null;state.preset=null;render();});
 $('gridSize').onchange=()=>{state.size=Number($('gridSize').value);render();};$('swapAxes').onclick=()=>{if(state.grid)state.grid=state.grid.map((row,y)=>row.map((v,x)=>state.grid[state.grid.length-1-x][state.grid.length-1-y]));else [state.corners[1],state.corners[2]]=[state.corners[2],state.corners[1]];modified();render();};
 $('reverseBtn').onclick=()=>{state.colours.reverse();state.names.reverse();state.mid=state.colours.length-1-state.mid;modified();render();};$('sortColours').onclick=()=>{const order=state.colours.map((h,i)=>({h,name:state.names[i]})).sort((a,b)=>E.light(a.h)-E.light(b.h));state.colours=order.map(x=>x.h);state.names=order.map(x=>x.name);modified();render();};$('addColour').onclick=()=>{if(state.colours.length>=40)return toast('Maximum 40 source colours.');state.colours.push(nextColour());state.names.push('');modified();render();};
 $('applyPaste').onclick=()=>{try{const {colours:tokens,names}=PaletteImport.entries($('pasteColours').value,E);if(state.mode==='diverging'&&tokens.length<3)throw Error('Diverging palettes need at least 3 colours.');state.colours=tokens;state.names=names;state.mid=Math.floor(state.colours.length/2);modified();render();renderLibrary();toast('Source colours updated');}catch(e){toast(e.message);}};
 $('vision').onchange=()=>{vision=$('vision').value;render();};$('previewBg').onchange=()=>{bg=$('previewBg').value;renderPreview();};document.querySelectorAll('[data-preview]').forEach(b=>b.onclick=()=>{preview=b.dataset.preview;document.querySelectorAll('[data-preview]').forEach(x=>x.classList.toggle('active',x===b));renderPreview();});
 document.querySelectorAll('[data-curve]').forEach(b=>b.onclick=()=>{state.curve=b.dataset.curve;state.correct=true;state.adjustments=null;state.preset=null;render();});$('resetLightness').onclick=()=>{state.adjustments=null;state.curve='linear';render();};
 $('chartArea').addEventListener('pointerdown',e=>{let dot=e.target.closest('[data-dot]');if(!dot)return;e.preventDefault();dragIndex=Number(dot.dataset.dot);adjustFromPointer(e);});
 document.addEventListener('pointermove',e=>{if(dragIndex!==null)adjustFromPointer(e);});document.addEventListener('pointerup',()=>{dragIndex=null;});
 $('chartArea').addEventListener('keydown',e=>{let dot=e.target.closest('[data-dot]');if(!dot||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();let i=Number(dot.dataset.dot);if(!state.adjustments)state.adjustments=colours().map(h=>E.light(h)/100);state.adjustments[i]=e.key==='Home'?0:e.key==='End'?1:E.clamp(state.adjustments[i]+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?.05:.01));state.preset=null;render();document.querySelector(`[data-dot="${i}"]`)?.focus();});
 $('resetBtn').onclick=()=>loadPreset(presets.find(p=>p.id===state.preset)||presets.find(p=>p.mode===state.mode));
 $('copyHexBtn').onclick=()=>copy(state.mode==='bivariate'?E.grid(state).map(r=>r.join(', ')).join('\n'):colours().join(', '));$('exportBtn').onclick=openExport;
 $('exportFormat').onchange=updateExport;for(let id of ['dataMin','dataMax'])$(id).addEventListener('input',updateExport);
 $('copyExport').onclick=()=>{if(activeExport&&!activeExport.binary)copy(activeExport.text);};$('downloadExport').onclick=downloadCurrentExport;
 $('shareBtn').onclick=()=>{if(location.protocol==='file:')return toast('Use the hosted app to copy a share link, or export a JSON project.');copy(location.origin+location.pathname+'#palette='+encodeURIComponent(JSON.stringify(state)));};
 $('saveBtn').onclick=()=>{$('alsoFold').checked=false;$('saveName').value=state.name;$('saveDialog').showModal();};$('confirmSave').onclick=()=>{let name=$('saveName').value.trim();if(!name)return toast('Enter a name for the palette.');if(saved.length>=100)return toast('My palettes is full. Export JSON backups and remove an old favourite.');let p={id:'saved-'+Date.now()+'-'+Math.random().toString(16).slice(2,8),name,palette:{...structuredClone(state),name}};try{localStorage.setItem(SAVED,JSON.stringify([...saved,p]));saved.push(p);if($('alsoFold').checked)addFolds([p]);state.name=name;state.preset=p.id;$('saveDialog').close();render();renderLibrary();toast($('alsoFold').checked?'Saved to My palettes · '+$('foldMessage').textContent:'Saved to My palettes');}catch{toast('Browser storage is unavailable or full. Export a JSON project instead.');}};
 $('importBtn').onclick=()=>{switchImportTab('paste');updateImportPreview();$('importDialog').showModal();};
 document.querySelectorAll('[data-import-tab]').forEach(b=>{b.onclick=()=>switchImportTab(b.dataset.importTab);b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'paste':e.key==='End'?'file':b.dataset.importTab==='paste'?'file':'paste';switchImportTab(next);$(next==='paste'?'importPasteTab':'importJsonTab').focus();}};});
 $('importHex').addEventListener('input',()=>{projectDraft=null;editedRows=null});
 for(const id of ['importHex','importName','importMode'])$(id).addEventListener('input',updateImportPreview);
 $('applyHexImport').onclick=()=>{updateImportPreview();if(!importCandidate)return;const count=importCandidate.colours.length;state=importCandidate;view=state.mode;selected=0;$('importDialog').close();render();renderLibrary();toast(`Imported ${count} HEX colours`);};
 $('chooseImportFile').onclick=()=>$('importFile').click();
 $('importFile').onchange=async()=>{let f=$('importFile').files[0];if(!f)return;try{if(f.size>1e6)throw Error('Choose a palette JSON file smaller than 1 MB.');let text=await f.text(),raw=JSON.parse(text),s=raw&&typeof raw.palette==='object'&&raw.palette?E.validState(raw.palette):Array.isArray(raw?.colours)?E.validState(raw):PaletteImport.makePalette(text,f.name.replace(/\.json$/i,''),'qualitative',E);editedRows=null;projectDraft=s;$('importName').value=s.name;$('importMode').value=s.mode;
 $('importHex').value=JSON.stringify(s.colours.map((hex,i)=>({hex,name:s.names[i]})));
 switchImportTab('paste');updateImportPreview();}catch(e){toast(e.message||'Unable to read this palette file.');}$('importFile').value='';};
 $('themeBtn').onclick=()=>{document.body.classList.toggle('dark');$('themeBtn').setAttribute('aria-label',document.body.classList.contains('dark')?'Switch to light theme':'Switch to dark theme');try{localStorage.setItem(KEY+'-theme',document.body.classList.contains('dark')?'dark':'light');}catch{}};
 for(let id of ['aboutBtn','creditsBtn','auditHelp'])$(id).onclick=showAbout;
 $('openLibrary').onclick=()=>document.querySelector('.sidebar').classList.add('open');$('closeLibrary').onclick=()=>document.querySelector('.sidebar').classList.remove('open');document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('.sidebar').classList.remove('open');});
 for(let id of ['legendTitle','legendSubtitle','legendMin','legendMax','legendStyle','legendOrientation','legendLabels','legendX','legendY','legendInk'])$(id).addEventListener('input',renderLegend);
 $('downloadSvg').onclick=()=>downloadLegend('svg');$('downloadPng').onclick=()=>downloadLegend('png');
 for(let dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
}
function libraryView(swatches){$('swatchesView').hidden=!swatches;$('presetsView').hidden=swatches;$('swatchesTab').classList.toggle('active',swatches);$('presetsTab').classList.toggle('active',!swatches);$('swatchesTab').setAttribute('aria-pressed',String(swatches));$('presetsTab').setAttribute('aria-pressed',String(!swatches));}
function nextColour(){let candidates=[...PALETTE_DATA.brand.map(c=>c.hex),'#F29D38','#167B8E','#E96C8C','#71522E','#B2D8FF','#6C757D'];return candidates.sort((a,b)=>Math.min(...state.colours.map(c=>E.distance(a,c)))-Math.min(...state.colours.map(c=>E.distance(b,c)))).at(-1);}
function adjustFromPointer(e){const svg=$('lightnessSvg');if(!svg||dragIndex===null)return;const r=svg.getBoundingClientRect(),scale=Math.min(r.width/500,r.height/215),offsetY=r.top+(r.height-215*scale)/2,yy=(e.clientY-offsetY)/scale;if(!state.adjustments)state.adjustments=colours().map(h=>E.light(h)/100);state.adjustments[dragIndex]=E.clamp((185-yy)/158);state.preset=null;render();}
function artPalettes(){
 const item=(id,name,palette)=>{
  const values=palette.mode==='bivariate'?E.grid(palette).flat():E.ramp(palette);
  return {id,name,values,names:values.map((h,i)=>palette.names?.[palette.colours[i]===h?i:palette.colours.indexOf(h)]||'')};
 };
 return [item('current',state.name,state),
 ...published.map(p=>({...item(p.id,p.name,p.palette),group:publicGroup})),
 ...folds.map(p=>({...item(p.id,p.name,p.palette),group:'Fold Styles'})),
 ...saved.map(p=>({...item('saved-'+p.id,p.name,p.palette),group:'My palettes'})),
 ...presets.map(p=>({...item('preset-'+p.id,p.name,fromPreset(p)),group:p.group})),
 ...[PALETTE_DATA.brand,PALETTE_DATA.greys].map((cs,i)=>({id:'swatches-'+i,group:'Brand swatches',name:i?'Jess’s greys':'Fold brand colours',values:cs.map(c=>c.hex),names:cs.map(c=>c.name)}))];
}
function applyArtPalette(id,name,values){
 if(id==='current')return;
 const record=saved.find(p=>'saved-'+p.id===id)||published.find(p=>p.id===id)||folds.find(p=>p.id===id)||presets.find(p=>'preset-'+p.id===id);
 if(record)loadPreset(record);
 else loadPreset({name,mode:'qualitative',exact:true,colours:values.slice(),names:artPalettes().find(p=>p.id===id)?.names});
}

function setupBuilder(){
 const draft=[],channels=['buildR','buildG','buildB'].map($);
 const hex=$('buildHex'),picker=$('buildPicker'),label=$('buildLabel'),source=$('buildSource');
 let library;
 const transparency=$('buildTransparency');
 function showAlpha(h){
  transparency.value=Math.round((255-E.alpha(h))*100/255);
  $('alphaValue').value=transparency.value+'%';
  $('alphaSample').firstElementChild.style.background=h;
 }
 transparency.oninput=()=>{
  hex.value=E.withAlpha(picker.value.toUpperCase(),(100-transparency.value)*255/100);
  showAlpha(hex.value);
 };
 $('alphaAll').onclick=()=>{
  for(const row of draft)row.hex=E.withAlpha(row.hex,E.alpha(E.normalise(hex.value)));
  refresh();
 };
 $('buildReverse').onclick=()=>{draft.reverse();refresh()};
 function hint(message=''){
  $('buildHint').classList.toggle('error',!!message);
  $('buildHint').textContent=message||draft.length+' / 40 colours · '+(draft.length<2?'Add at least two colours.':'Drag to reorder. Choose Use palette, then Save palette to keep it.');
  $('buildUse').disabled=$('buildReverse').disabled=draft.length<2;
  $('alphaAll').disabled=!draft.length||$('buildAdd').disabled;
  transparency.disabled=$('buildAdd').disabled;
 }
 function preview(){
  $('buildStrip').replaceChildren(...draft.map(row=>{
   const swatch=document.createElement('span');swatch.style.background=row.hex;swatch.title=row.name||row.hex;return swatch;
  }));
  hint();
 }
 function refresh(){editRows($('buildRows'),draft,preview,true);preview()}
 function mix(value,name='',origin=null){
  try{
   let h=E.normalise(value);
   if(origin===channels||origin===picker)h=E.withAlpha(h,E.alpha(hex.value));
   showAlpha(h);
   if(origin!==hex)hex.value=h;
   picker.value=h.slice(0,7);
   if(origin!==channels)E.rgb(h).forEach((v,i)=>channels[i].value=Math.round(v*255));
   label.value=name;$('buildAdd').disabled=false;hint();
  }catch(e){$('buildAdd').disabled=true;hint(e.message)}
 }
 hex.oninput=()=>mix(hex.value,label.value,hex);
 picker.oninput=()=>mix(picker.value,label.value,picker);
 for(const ch of channels)ch.oninput=()=>{
  if(channels.some(c=>c.value===''||!c.validity.valid)){
   $('buildAdd').disabled=true;hint('Enter whole RGB values from 0 to 255.');return;
  }
  mix(E.hex(channels.map(c=>Number(c.value)/255)),label.value,channels);
 };
 $('buildDrop').hidden=!window.EyeDropper;
 $('buildDrop').onclick=async()=>{
  try{mix((await new EyeDropper().open()).sRGBHex)}
  catch(e){if(e.name!=='AbortError')hint('Screen sampling is unavailable. Try the colour picker.')}
 };
 source.onchange=()=>{
  const p=library[source.selectedIndex];
  $('buildChips').replaceChildren(...p.values.map((h,i)=>{
   const chip=document.createElement('button'),name=p.names?.[i]||'';
   chip.title=(name+' '+h).trim();chip.setAttribute('aria-label',chip.title);chip.style.background=h;
   chip.onclick=()=>mix(h,name);return chip;
  }));
 };
 $('createBtn').onclick=()=>{
  const prior=source.value;library=artPalettes();
  source.replaceChildren(...library.map(p=>new Option((p.group||'Current')+' · '+p.name,p.id)));
  if(library.some(p=>p.id===prior))source.value=prior;
  source.onchange();if(!hex.value)mix(library[0].values[0],library[0].names?.[0]);
  refresh();$('builder').showModal();
 };
 $('buildAdd').onclick=()=>{
  if(draft.length>=40)return hint('A palette holds up to 40 colours.');
  draft.push({hex:E.normalise(hex.value),name:label.value.trim()});label.value='';refresh();
  $('buildRows').scrollTop=$('buildRows').scrollHeight;
 };
 function clear(){draft.length=0;$('buildName').value=label.value=hex.value='';refresh()}
 $('buildClear').onclick=()=>{if(!draft.length||confirm('Clear this palette draft?')){clear();mix('#287271')}};
 $('buildUse').onclick=()=>{
  loadPreset({id:null,mode:'qualitative',exact:true,name:$('buildName').value.trim()||'Untitled palette',colours:draft.map(c=>c.hex),names:draft.map(c=>c.name)});
  $('builder').close();clear();toast('Palette ready · Choose Save palette to keep a copy.');
 };
}
setupBuilder();
window.studio={editRows,colours,loadPreset,artPalettes,applyArtPalette};initialise();if(location.protocol!=='file:')syncPublished();
})();



