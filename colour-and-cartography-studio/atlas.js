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
// Nested isolines from one synthetic elevation grid. Each entry is a single elevation.
const westernRelief=[
 "M362.8,62.5 367.5,62.7 372.5,64 376,65.5 383.9,70 388,71.5 391,71.9 399.5,72.1 404,72.6 409,74 417.3,78 421.5,79.4 424.5,79.8 432,79.7 438,80.8 444,83 445.6,84 447,85.5 447.8,87.5 447.9,89.5 447.5,91.5 445.7,96 445.2,98 445.3,105 444.6,113 444.8,116 445.8,120.5 445.8,123 444,127.5 437.8,138 437.5,139.5 437.6,141 439.2,145.5 439.7,148 439.8,151 439.4,155 438.7,158 437.6,160.5 435.7,163 434,164.4 431,165.8 423.6,168 419,170.8 417,171.7 414.5,172.2 408.5,172.5 406.3,173 404.6,174 402,176.8 400.5,177.9 392.5,180.5 386,184.7 383,185.7 375,187.3 368,189.9 365.5,190.3 362.5,190.3 359.5,189.8 352,187.9 350,187.7 348,188 342.6,191 335.5,193.7 333.6,195 329.9,198.5 328,199.5 326,200.1 317,201.3 311.5,201.4 307.5,200.8 293.5,197.8 289,197.5 285,197.7 277,199.1 267,200.2 257.5,202.2 249,202.9 245.6,203.5 229.9,209 222.5,213.1 218.5,214.2 215,214.2 211.5,213.5 208.5,212.3 201.5,208.6 199,207.8 196.5,207.4 181,209.3 178,210.1 173,212.3 171.5,212.5 169.5,212.3 166.5,211.4 163,209.6 155.5,204.3 148.2,200.5 146,198.5 145.2,196.5 145.1,194.5 146.7,185 149.5,176.1 152.2,163.5 153.5,160 154.8,157.5 157.4,154.5 163.9,149 168,144 173,139 177.4,133.5 179,132.4 185.5,128.9 190.5,124.5 196.5,120 198,117.7 199.4,113 200.6,110.5 203.9,106 207,100.6 208.5,99 209.9,98 215.7,95 220,92.1 222.5,91.1 225,90.8 228,90.9 236.5,93 239.5,93.2 241.5,92.8 246,90.7 252.2,88.5 255.2,86.5 259.5,81.3 266.1,77 269.8,72.5 271.5,71 273.5,69.9 279.5,67.6 283,65.2 284.5,64.6 286,64.4 288,64.6 297,67.4 302.5,68.5 306.5,68.4 314,66.6 319,66.4 325,67.1 333.5,69.5 336.5,69.8 342.5,68.6 351,67.3 353.5,66.4 359,63.3Z",
 "M359,75.9 369,74.8 372,75.2 382.5,79 396,82.1 401.5,83.9 405.5,85.7 408.6,87.5 414.8,93 416.9,94.5 419,95.5 424.7,97.5 426,98.3 427,99.5 429.4,105.5 431.8,110.5 432.2,114 431.5,117 429.8,120.5 427.4,124 422.9,129 421.5,132 421.3,134 422.1,145.5 423,148 425,151.5 425.5,153.5 425.1,155.5 423.5,157.3 421.5,158.3 419.5,158.6 412,157.9 409.5,158 408,158.5 403.5,160.9 396.8,163 394,164.8 390.6,169 389,170.3 382.6,173.5 378,176.8 375.5,177.9 372,178.2 368,177.7 363,176.4 354.5,173.1 352,172.7 349.1,173 339.1,175 335.5,176.3 333.8,177.5 329.5,181.5 323.3,185 318.5,189.3 315.9,190.5 312,190.9 301.5,190.5 285,191.5 280.3,192 270.5,194 258,194.1 255.5,194.7 249.5,196.7 241,198.7 232,202.3 227,203.3 221,203.4 216.5,202.8 213,201.6 206,198 202.5,196.6 199,195.9 188.5,194.5 184,193.4 181.5,192.2 171.5,185.5 169.5,183.5 168.2,181.5 165,175 164.2,172 164.7,168 166.6,164 168.8,161.5 174,157.1 183.2,148.5 185,146 187.4,141 189,139.1 193.5,135.3 198.2,130.5 204,126.7 205.9,125 210,119 214.3,114 217,108.2 218.8,106.5 221.5,105.7 228.5,104.9 236,102.8 244.5,101.4 248,100.4 254.5,96.2 261,93 262.7,91.5 265.7,87.5 267.5,86 273.7,83 278.5,79.4 281,78.4 284,78.2 293.5,79 296,78.7 301.5,77.1 304.5,76.6 309.5,76.5 314.5,77 318,77.7 321.5,79 325.2,81 331,85.2 333,86.1 335,86.3 343,84.7 347,83.6 349.9,82 353.3,78.5 355.6,77Z",
 "M306.2,82 308.5,81.7 311,81.8 313.5,82.4 316,83.4 320.1,86 325.1,91 327.5,92.9 331,94.5 335.5,95.5 339,95.4 342,94.5 347.5,90.7 355,87.4 360,82.9 363,81.9 367.5,82.3 374.5,84.5 378,85.3 381,85.5 388,85.3 392,85.8 397.5,87.5 403,90.3 406,92.5 412,98 418,101.9 420,103.6 422.3,107 423.9,111 424.6,113.5 424.5,116.5 423.3,119.5 421.4,122 415.9,128 413.9,131 412.7,133.5 412.2,135.5 412.2,137 413.3,142 413.4,144 413.1,146 412.5,147.5 411.5,148.7 410.2,149.5 405,151.3 403,152.3 397.5,157 391,160.5 389.3,162 386.3,165.5 384.5,166.9 382,168 372,171.4 369.5,171.7 367,171.3 358.5,167.5 353.8,166 349.5,165.4 345.5,165.6 343,166.3 337.4,168.5 330,169.9 327.5,170.7 326,171.5 323,174 321,175.2 312.5,177.6 311,178.6 307.9,181.5 305.5,182.6 297,184.1 289.5,186.8 285,187.8 268,189.5 258,189.2 254,189.5 251.5,190.3 244.5,193.8 237,195.7 230.5,198 228,198.6 224.5,198.6 220.5,197.8 217,196.3 210,192 206,190.1 202.5,189.1 195,187.8 192,186.9 189.5,185.6 182.5,181.1 179.2,178 177.8,175.5 175,169 174.8,166.5 175.7,164.5 182.3,157.5 189.8,151.5 194.5,144.8 199.5,140 203.7,135 211.7,129.5 215.5,123.8 220.3,119 223.3,114 224.8,112.5 227.5,111.1 234.5,109.2 241.5,106.3 250.4,104.5 253.4,103.5 259.5,99.9 265.8,98 267.9,97 269.5,95.5 271.5,92.5 273.4,91 281.5,88.9 287.5,85.5 290.5,84.7 299.5,83.7Z",
 "M299.3,87.5 308.5,87.5 311,87.8 313,88.5 315.8,90.5 319.9,96 322.5,98.5 326.5,100.7 330.5,101.6 341,100.3 345,99.4 347.5,98.1 352.5,94.2 355,93.2 361.5,91.5 365.2,89 367,88.3 370,88.2 380,89.7 390.5,89.8 395,90.4 399,91.9 402,93.7 408.5,100 415.3,105.5 416.6,107.5 417.6,110.5 418.2,115 418,118 416.8,120.5 411.5,127.6 407.9,133.5 406.7,137 406.4,143 405.5,145 404,146.3 399.5,149.2 394.3,154.5 388,158.1 386.3,159.5 383,163.1 381.5,164.1 379.5,164.8 376.5,165.2 373,165.1 361.5,162.4 347.5,161 341,160.6 337,161 331,162.7 323.5,163.8 320.5,164.6 318.5,165.8 314,169.4 306.5,173 302,177.1 300,178.5 292.2,181.5 285.4,184.5 282.5,185.1 279.5,185.3 266.5,184.7 253,186.1 249,187.2 243.5,190.4 240.5,191.6 226.5,194.2 223.5,194.1 220.5,193.2 211,187.7 198.5,183 190.2,178 186.8,175 185.6,173 185.2,171 185.3,169 186.2,166.5 187.7,163.5 189.5,161 195.3,156 196.1,154.5 197.6,150 198.7,148 203,143.3 207.5,137.8 215,132.4 220,126.8 224.9,122.5 226.1,121 228.4,117 229.9,115.5 232,114.4 238,112.3 245,108.8 255.5,106.8 257.8,106 263.5,103.3 272,101.4 274.2,100 277,96.9 279,95.4 286.5,92.6 293,88.6 295.5,87.9Z",
 "M298.8,91 304,91.1 306.5,91.7 309,92.7 311.6,94.5 317.5,100.6 322.5,104.4 327,106.7 331.5,107.5 335,107.1 342,104.4 351,103 352.9,102 355.8,99.5 357.5,98.5 359.5,97.9 367,96.9 369.2,96 372.5,93.8 374.6,93 377,92.7 381,92.7 390,93.3 394,93.8 397.5,95 400,96.6 405.5,102.2 410.7,107 412,109 412.8,111.5 413.1,114.5 412.9,117 411.8,120 404.7,132.5 402,140.5 400.5,143 396.1,147 391.4,152.5 384.5,156.3 380,160.3 378,161.3 376,161.5 373.5,161.3 364,158.2 360,157.4 357,157.1 350,157.5 346,157.3 341.5,156.5 332.5,154 329,153.9 327,154.7 322.9,157.5 317.5,159.8 315.5,161 310.4,166 303,170.5 297,176.1 284,181.7 281,182.4 278,182.6 266.5,180.8 262,180.9 248,184.2 245.5,185.3 239.5,188.8 237,189.5 234,189.9 227.5,189.8 223,188.7 215.3,184.5 206,181.5 203,180.2 197.5,176.5 194,173.5 193.4,172.5 192.9,171 193,169.5 193.7,167.5 195.5,164.8 200.3,160.5 201.8,158.5 202.8,156 204.4,150 209.2,141 211,138.9 217,134.5 222.5,128.7 227.7,124.5 233,118 235,116.8 240.4,114.5 245.5,111.7 248,110.7 251,110 259.5,108.9 267,106.3 273.5,105.2 276,104.5 278,103.2 281,99.7 283,98.2 290,95.3 295.5,91.9Z",
 "M299.3,95 301,94.7 303,94.7 305,95.2 307,96.1 308.9,97.5 313.3,102 318,106.1 321,108.5 323.5,109.9 329,111.6 336,112.4 340,111.9 344.5,109.4 346.9,108.5 353.9,107.5 356,106.9 357.8,106 361,103.2 362.5,102.3 371,99.8 376,96.6 378,95.7 382.5,95.2 389.5,95.9 392.5,96.5 395.2,97.5 397.5,98.9 399.5,100.6 406.4,107.5 408,109.5 409.1,112 409.2,115 408.4,117.5 402.5,129.9 399.5,138 398,140.7 393.5,145 390.4,149 388.5,150.7 386.5,151.9 381,154.1 377,156.7 375.5,157.3 373.5,157.5 371,157.2 362,154.7 357.5,153.8 347.5,153.6 344.5,153.2 340.5,151.8 330.5,146.9 328,146.3 325.5,146.4 323.5,147 322,148.1 318,153.5 312,158.3 306.9,164 300.5,168.1 295.5,173.1 292.5,175 281.5,179 278.5,179.7 274,179.4 263.5,177.4 259.5,177.4 252.5,180.2 244.5,182.4 238,186.1 234,187.1 230,186.8 226,185.4 218.5,181.1 208.4,176.5 205.1,174 202.1,171 201.1,169 201.3,167 204.7,162 206,159.5 209.7,150.5 211.2,144.5 212.3,142 214,139.9 219.5,135.4 224,130.5 230,125.5 233.8,121 235.5,119.5 237.5,118.3 250,112.5 254.5,111.8 264.5,111.5 271,109.4 278.3,107.5 281,105.9 284.4,102 286,100.7 293.5,97.7Z",
 "M380.8,98 384,97.5 387.5,97.8 391.5,98.7 394.5,100.1 397.5,102.4 403.6,108.5 405.4,111 405.9,113 405.9,114.5 405.2,116.5 401.7,123 399.9,127 397.8,135 396.5,138 395,139.9 391.1,143.5 387.5,147.7 384.5,149.7 373,153.1 370.5,153.5 367.5,153.2 350.5,150.1 346.8,149 343.2,147 339.5,144.2 335.5,140 334,138.9 332,138.1 329.5,138.3 324,140.8 320,143.3 318.1,145.5 314.7,151.5 309.5,156.5 305.2,161.5 303,163.3 298,166.5 293,171.2 290.5,172.8 279,176.1 275.5,176.7 271.5,176.4 262.5,174.5 257.8,174.5 255.5,175.2 249.5,178.2 241.3,180.5 236,183 233.5,183.6 231,183.5 228.5,182.6 216,175.5 212.4,172.5 210,168.5 209.3,165 209.8,160 210.7,157 213.1,151 214.6,144.5 215.8,142 221,137 225.3,132 231.5,126.9 237,121 239.5,119.5 249.5,115 252,114.2 255,113.8 258.5,114 265.5,115 269,114.6 274.5,111.9 282,109 284,107.5 287.5,103.7 289.5,102.4 295,100.8 299,100 301.5,99.8 303.5,100.2 305.5,101.3 312.5,107.5 317.6,112.5 321,114.7 325,116 334.5,117.9 339.5,118.4 344,118.2 345.5,117.9 347,117 349.6,114 351,112.9 353,112.1 358,111 360,110.2 361.5,109.2 364.4,106 366,104.8 374,101.9 379,98.7Z",
 "M384.2,100 387,99.9 389.5,100.4 392,101.3 394,102.5 396.4,104.5 400.2,108.5 401.7,110.5 402.5,112.5 402.6,114 402,116 396.2,127 394.9,134.5 393.5,137.5 389,141.8 385,146.1 383,147.3 380,148.1 372.5,148.6 366.2,149.5 361.5,149.4 357,148.7 353.5,147.9 350.5,146.6 348.1,145 344.2,141 343.1,139 342.7,137.5 342.8,136 343.3,134.5 346.4,130 348.3,128 352.5,125.1 354,123.6 355,121.9 356.4,118 357.5,116.5 363.5,112.9 368.2,107.5 370.5,106.1 377,103.6 381.5,100.9ZM295.4,104 298,104.1 300.5,104.8 306,108 309.7,111 315.5,117.2 323.2,122 324.6,123.5 325.3,125.5 325.2,126.5 324.6,128 315.7,140.5 313.4,147.5 312.1,150 302.8,160.5 295.5,165.4 291,169.3 289,170.6 285,171.9 276,173.3 272,173.5 262,171.9 257,171.9 253.5,172.8 248.5,175.6 245.5,176.7 241,177.4 235,177.6 231.5,177.1 227,175.5 222.8,173.5 220.5,171.6 215,162.7 214,160 214.2,157 217.2,145.5 218.9,142.5 222.7,138.5 226.6,133.5 233.2,128 237.7,123 239.5,121.6 241.5,120.6 251,116.9 253.5,116.2 257.5,116.2 267,117.9 271,117.5 273,116.6 277.5,113.7 284.6,110.5 286.5,109.1 289.5,106.1 291,105.1 293,104.4Z",
 "M384.4,103 386.5,102.6 388.5,102.7 390.5,103.4 392.5,104.5 394.7,106.5 397.2,109.5 398.4,111.5 398.8,113 398.8,115 397.9,117.5 392.8,127 391.7,133.5 390.5,136 386.3,140 383,143.6 381.5,144.6 380,145.1 377,145.4 369,145 360,146.2 356.5,145.7 353.5,144.1 351.9,142.5 350.8,140.5 350.5,138.5 350.8,136 352.6,132 357.4,126 360.7,119.5 362.1,118 366.5,114.5 370,110.1 371.5,108.8 373.5,107.7 379.2,105.5ZM293.7,108 296,107.8 299,108.5 302.5,110.3 305.5,112.5 307.7,115 311,120.4 314.7,124.5 315.4,126 315.4,127.5 314.4,131 311,138.4 310.6,140.5 310.4,146 309.8,148 309,149.5 301,159.3 298.7,161 293.5,164.2 289,167.7 285.5,169.4 281.5,170 268.5,169.5 255,169.8 251,170.8 244.5,173.7 242.5,174 240,173.9 234.5,172.4 228.7,169.5 226.3,167.5 218.9,159.5 218,157.5 217.9,154.5 219,148.5 220.3,145 228.5,134.5 235,129.1 238.5,125 240.5,123.3 244.5,121.5 255,119 258.5,119 267.5,120.4 270,120.4 272.5,120 275,118.9 280,115.3 287.5,112.2 292,108.8Z",
 "M385.9,106.5 388.5,106.7 391,108.2 393.5,111.7 394.5,115 394.3,117 393.8,119 390.2,125.5 388,131.9 387,133.6 382.6,137.5 379.9,140.5 377.5,141.8 374,142.1 364,141.3 361.5,140.9 360,140 359,138.6 358.4,137 358.1,135 358.3,133 362.1,123.5 363.5,121 368.8,116 372.1,112 374,110.4 377.5,108.8ZM293.8,114 296.5,113.6 299,114.2 301,115.5 302.3,117.5 303.7,124 306.7,129 307.4,131 307.4,133 306.5,139 306.7,146 306.4,147.5 305.5,149.5 301.9,155 299.9,157.5 297.5,159.5 292,162.6 287,166.1 284,167.4 280.5,167.7 277.5,167.3 271,165.8 268,165.7 260,167.2 249.5,168.1 242.5,169.8 239.5,169.8 235.5,168.6 231.8,166.5 226.5,161 223.1,158 221.9,156.5 221.1,154.5 221,151.5 221.5,148.5 222.9,145.5 230.6,135.5 236.8,130.5 240.5,126.2 242.5,124.6 245.3,123.5 249,123 260.5,122.5 270.5,122.7 274,122.3 277,121.2 281,118.2 283.2,117Z",
 "M380,111 383.5,110.9 386,111.7 388,113.5 389.5,116 389.7,117.5 389.4,119.5 385.5,128 384.4,130 383,131.4 379,134 374.5,137.5 373,138 371,138.1 367.5,137.4 365.5,135.8 364.5,133 364.6,127.5 365.7,123.5 367,121.5 371.2,117.5 375,113.3 377,111.9ZM287.4,119.5 290,119.4 292.5,119.8 294.1,120.5 295.6,122 296.3,123.5 297.7,128.5 300.8,133 301.7,135 302.4,138.5 302.7,144.5 302.4,147 301.4,150 299.8,153.5 298.1,156 295.1,158.5 289.5,161.3 285.5,163.8 283,164.8 280,165 271.5,163.1 267.5,162.7 265,163 259,164.8 255.5,165.4 245,165.3 240,164.9 237.5,164.2 235.5,163.1 231.2,159 226,155.2 224.7,153.5 224,151.5 224.1,149.5 224.8,147.5 226.3,145 232.5,136.9 238.9,132 242.6,128 244.5,126.5 246.5,125.8 248.5,125.6 259.5,126.2 275.5,124.8 279,123.8 284.5,120.4Z",
 "M378.7,117 380.5,117 381.5,117.8 382.1,119 382.2,122.5 381,126 379.5,127.7 377.5,128.6 374.5,129 372.5,128.5 371.5,127.7 370.8,126.5 370.6,125 371,123.9 373,121.5 377,118ZM271.5,127.9 286.5,126.1 288.5,126.9 292,132 296.5,136.5 298,139.5 298.4,141.5 298.3,144 296.8,152 296.2,153.5 295,155.1 293.5,156.3 291.5,157.4 282.5,161 280.5,161.5 278,161.5 270,160.5 265.5,160.4 262,160.9 255.5,162.8 252.5,163.1 249.5,162.9 244.4,162 240.5,160.5 234.5,155.9 230,152.9 228.3,151 227.9,149 228.4,147 229.9,144.5 233.5,139.5 236,137.1 241.4,133.5 245.3,130 247,128.9 249,128.4 251.5,128.3 260.5,129.5 263.5,129.5Z",
 "M274.7,130.5 279.5,130.4 283,131.4 285,132.7 290.5,137.3 292.6,139.5 293.3,141 293.7,142.5 293.3,147.5 292.1,151.5 291,153 290,153.8 287.2,155 276,158 272.5,158.2 262,158.2 253.9,160 250,160.1 246.5,159.4 243,157.8 234.8,151 233.1,149 232.8,147.5 233.2,145.5 234.5,143 236.5,140.4 239.3,138 249,131.8 251,131.2 253.5,131.1 262,132.7 265.5,132.9 268,132.5Z",
 "M275.4,134.5 278,134.6 280.5,135.6 285.5,139.7 287.6,142 288.5,144.5 288.3,147 287.2,149.5 285.5,151 283,152 271,155.4 267.5,155.6 258.5,155.5 250.5,156.1 247.9,155.5 245.5,154 240.9,148.5 239.7,146.5 239.4,145 239.7,143.5 240.4,142 241.5,140.8 244,139.1 252,135.2 255.5,134.8 262.5,135.9 266.5,136.1 270,135.8Z",
 "M261.1,140 264.5,139.6 268.5,139.6 272,139.9 274.5,140.5 277,141.7 279.2,143.5 280.2,145 280.2,146.5 279.4,147.5 277.5,148.5 268.7,151.5 265.5,152.1 261,152.2 256.5,151.6 254,150.9 251.8,149.5 250.8,148 250.3,146.5 250.3,145.5 250.9,144.5 252.5,143.5 258,141Z"
];
const islandScenes=[['Island overview',450,270,1],['Highland contours',273,134,2.34],['River valley',472,284,2.2],['Harbour city',591,376,3.25],['Lakes & forests',636,173,2.35]];
const islandRoles=['Sea','Land','Forest','Parks','Lakes','River','Streams','Roads','Settlements','Buildings','Contours','Labels'];
const islandBase=['#9ACCD2','#F6F0D9','#75A58C','#B6CF88','#67AFBC','#318398','#4096A6','#CE7850','#E8C9A2','#A16B57','#957B55','#193F47'];
const lotChecks=[];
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
 const harbour=$('illustrated').checked&&scene===islandScenes[3];
 const framing=harbour?[null,584,389,3.36]:scene;
 const g=node('g',{id:'islandPan',transform:'translate('+(450+dx)+' '+(270+dy)+') scale('+zoom*framing[3]+') translate('+(-framing[1])+' '+(-framing[2])+')'},svg);
 function bind(el,i,id){
  el.style.cursor='pointer';el.onclick=()=>select(i,id);
  node('title',{},el,(id||islandRoles[i])+' · '+colour(i,id));return el;
 }
 bind(node('rect',{x:-50000,y:-50000,width:100000,height:100000,fill:colour(0)},g),0);
 const path=(parent,d,i,id,w,attrs={})=>bind(node('path',{d,fill:w?'none':colour(i,id),stroke:w?colour(i,id):'none','stroke-width':w||0,'stroke-linecap':'round','stroke-linejoin':'round',...attrs},parent),i,id);
 // Small reusable ink drawings. The base fills always follow the selected palette.
 const illustrated=$('illustrated').checked,port=illustrated&&scene===islandScenes[3];
 const ink=colour(11),paper=colour(1);
 const group=(parent,transform)=>node('g',{transform},parent);
 const ornament=(parent,d,fill,stroke='none',width=.24,opacity=1)=>node('path',{d,fill,stroke,'stroke-width':width,opacity,'pointer-events':'none','stroke-linecap':'round','stroke-linejoin':'round'},parent);
 const disk=(parent,cx,cy,r,fill,stroke='none',w=.25,opacity=1)=>node('circle',{cx,cy,r,fill,stroke,'stroke-width':w,opacity,'pointer-events':'none'},parent);
 function stamp(parent,id,x,y,a,size,index,name){
  const el=node('use',{href:'#'+id,transform:'translate('+x+' '+y+') rotate('+a+') scale('+size+')',fill:colour(index,name)},parent);
  return bind(el,index,name);
 }
 if(illustrated){
  const roof=node('g',{id:'gable'},defs);
  ornament(roof,'M-3 -1.5H4V3H-3Z',ink,'none',0,.28);
  node('rect',{x:-3.3,y:-2.15,width:6.6,height:4.3,rx:.22,stroke:ink,'stroke-width':.28},roof);
  ornament(roof,'M-3.2 -2H3.2L1.65 0H-1.65Z','#fff','none',0,.34);
  ornament(roof,'M3.2 -2V2H-3.2L-1.65 0H1.65Z',ink,'none',0,.24);
  ornament(roof,'M-3.2 -2L-1.65 0H1.65L3.2 -2M1.65 0L3.2 2M-1.65 0L-3.2 2','none',ink,.15);
  ornament(roof,'M-1 -1.9h.85v.85H-1Z',paper,ink,.18);
  const tree=node('g',{id:'crown'},defs);
  disk(tree,.7,.85,2.2,ink,'none',0,.28);
  node('path',{d:'M-2 0Q-2.6 -1.6 -1 -1.8Q0 -3 1 -1.9Q2.8 -1.8 2 -.3Q3 1.3 1.2 1.6Q.3 3 -.9 1.8Q-2.9 1.8 -2 0Z',stroke:ink,'stroke-width':.22},tree);
  disk(tree,-.52,-.66,1.2,'white','none',0,.26);
  ornament(tree,'M-1.3 1Q.6 1.5 1.4 -.3Q1.9 2 -1.3 1',ink,'none',0,.38);
  const ship=node('g',{id:'cutter'},defs);
  ornament(ship,'M-5 3Q0 6 9 1Q2 2 -5 3',ink,'none',0,.24);
  node('path',{d:'M-7 -1.45Q-1 -4 8 0Q0 4 -7 1.45Z',stroke:ink,'stroke-width':.36},ship);
  ornament(ship,'M-5 -1L-5 1M-3 -1.6V1.6M-1 -1.8V1.8M2 0H10','none',ink,.26);
  ornament(ship,'M-1 -3Q3 -5 5 -.2L-1 1Z',paper,ink,.23);
  ornament(ship,'M-1 1L-1 -3L-5 -.8Q-4 1 -1 1',paper,ink,.22);
  ornament(ship,'M-1 1L-1 -3L5 -.2Z',ink,'none',0,.13);
  ornament(ship,'M-9 -2l-4 -1M-10 1l-5 1M-8 0h-3','none','white',.35,.85);
  for(const [width,opacity] of [[23,.1],[14,.16],[8,.24],[3,.45],[.8,.88]])ornament(g,coast,'none','white',width,opacity);
  for(const offset of [2,6,10])ornament(g,coast,'none',ink,offset,.055);
  for(let j=0;j<260;j++){
   const x=452+((j*73.43)%270),y=380+((j*41.32)%110);
   ornament(g,'M'+x+' '+y+'q1.2 1 2.5 0t2.5 0','none',j%4?'white':ink,.28,.38);
  }
 }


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
 function contour(d,j){
  const attrs={opacity:topo?.89:.53};
  if(topo){attrs.fill=c[Math.floor((j-1)*c.length/15)];attrs['fill-opacity']=.55}
  path(land,d,10,null,j%5===0?1.1:.48,attrs);
 }
 westernRelief.forEach((d,i)=>contour(d,i+1));
 const hills=[[661,133,107,66],[234,388,93,58],[392,440,50,40],[739,276,53,32]];
 for(const [cx,cy,rx,ry] of hills){
  for(let j=1;j<=15;j++){
   let d='';const r=(16-j)/15;
   for(let k=0;k<96;k++){
    const t=k*Math.PI/48,a=r*(1+.12*Math.sin(3*t+cx)+.07*Math.sin(5*t+r)+.04*Math.cos(10*t+2*r));
    d+=(k?'L':'M')+(cx+rx*(a*Math.cos(t)+.16*r)).toFixed(1)+' '+(cy+ry*a*Math.sin(t)).toFixed(1);
   }
   contour(d+'Z',j);
  }
 }
 const streams=[
 'M248 151Q237 159 241 167T239 183Q233 191 248 196T254 213',
 'M337 134Q343 140 334 148T325 164Q311 175 317 184T298 207',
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
  if(illustrated)continue;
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
 if(illustrated){
  // Keep rooftops clear of roads, parks, shorelines and other buildings.
  let seed=4267;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  $('drawing').replaceChildren(svg);
  const guides=node('g',{opacity:0},svg);
  const centreline=roads.map(d=>node('path',{d,'stroke-width':7.2,stroke:ink},guides));
  const sections=[
   'M489 381Q500 353 531 351T564 366Q578 399 546 407T489 381Z',
   'M503 360Q532 380 518 399L513 425',
   'M551 351Q536 390 568 407','M512 390Q539 386 566 382',
   'M503 411Q529 426 562 413','M528 403L540 433',
   'M598 368L608 345 645 336 660 349 661 367 643 382 611 388Z',
   'M615 343L625 362 617 387 608 413','M649 340L647 357 649 378 636 403',
   'M603 378L647 369 661 367','M607 400L648 396 649 379'
  ];
  for(const d of ['M536 440L579 410','M626 411L662 398','M538 430L554 423','M635 404L655 401']){
   centreline.push(node('path',{d,stroke:ink,'stroke-width':9},guides));
  }
  const blocked=[...land.children].filter(el=>el.tagName==='path'&&el.querySelector('title')?.textContent.match(/^(Park |Stream |River |Lake |Mirror |South Tarn)/));
  const shore=node('path',{d:coast},guides),taken=[];
  let probe=0;
  function free(x,y,r){
   // Candidate order and coast geometry are fixed across palettes and camera views.
   const i=probe++;
   return lotChecks[i]??(lotChecks[i]=checkLot(x,y,r));
  }
  function checkLot(x,y,r){
   if(taken.some(([a,b,s])=>(a-x)**2+(b-y)**2<(s+r)**2))return false;
   const point=new DOMPoint(x,y);
   if(centreline.some(el=>el.isPointInStroke(point)))return false;
   for(const [a,b] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]]){
    const q=new DOMPoint(x+a,y+b);
    if(!shore.isPointInFill(q)||blocked.some(el=>el.getAttribute('fill')==='none'?el.isPointInStroke(q):el.isPointInFill(q)))return false;
   }
   return true;
  }
  taken.push([669,361,12]);
  const lanes=[];
  for(const [x,y,w,h,a,name] of towns.slice(2)){
   if(!name)continue;
   sections.push('M'+(x-w)+' '+y+'q'+w+' '+(-h*.95)+' '+(2*w)+' 0q'+(-w)+' '+(h*1.2)+' '+(-2*w)+' 0Z');
  }
  for(const d of sections){
   const el=node('path',{d,'stroke-width':4.8,stroke:ink},guides);
   centreline.push(el);lanes.push(el);
   ornament(land,d,'none',ink,2.35,.52);
   ornament(land,d,'none',paper,2.05);
   path(land,d,7,null,1.28,{opacity:.6});
  }
  // Small squares ringed by trees, a well and striped market stalls.
  for(const [x,y,r] of [[536,375,7],[632,360,6],[173,269,4.5],[370,317,4],[503,182,4],[713,238,4]]){
   taken.push([x,y,r]);
   disk(land,x,y,r,colour(8),ink,.38);
   disk(land,x,y,r-.9,paper,colour(7),.38);
   disk(land,x,y,r*.34,colour(4),ink,.4);
   disk(land,x-.25,y-.25,.62,paper);
   if(r>5)for(let i=0;i<6;i++){
    const market=group(land,'translate('+x+' '+y+') rotate('+(i*45+25)+')');
    ornament(market,'M-1.45 -6h2.9v1.9h-2.9Z',colour(7),ink,.2);
    ornament(market,'M-.7 -6v1.8M.6 -6v1.8','none',paper,.55);
   }
  }
  const buildings=node('g',{},land);
  function house(x,y,a,s,name){
   const r=3.55*s;
   if(!free(x,y,r))return;
   taken.push([x,y,r]);const roof=stamp(buildings,'gable',x,y,a,s,9,(name||'Village')+' buildings');
   const tint=Math.sin(x*34+y*22);
   if(Math.abs(tint)>.6)ornament(group(buildings,roof.getAttribute('transform')),'M-3.2 -2h6.4v4h-6.4Z',tint>0?paper:ink,'none',0,.26);
  }
  for(const el of lanes){
   const length=el.getTotalLength();
   for(const side of [-1,1])for(let j=3;j<length;j+=5.3+random()*2.1){
    const p=el.getPointAtLength(j),q=el.getPointAtLength(j+.3);
    const a=Math.atan2(q.y-p.y,q.x-p.x),off=side*(4+random());
    const x=p.x-Math.sin(a)*off,y=p.y+Math.cos(a)*off;
    const town=towns.find(([u,v,w,h])=>Math.abs(x-u)<w+12&&Math.abs(y-v)<h+14);
    if(town)house(x,y,a*180/Math.PI+(random()-.5)*9,.67+random()*.34,town[6]);
   }
  }
  for(const [x,y,w,h,a,name] of towns){
   const id=name||'Village '+x;
   for(let j=0;j<w*h*.35;j++){
    const u=(random()-.5)*1.96,v=(random()-.5)*1.94;
    if(u*u+v*v<1)house(x+w*u,y+h*v,a+Math.floor(random()*2)*90+random()*18,.58+random()*.42,id);
   }
   for(let j=0;j<w*3;j++){
    const u=x+(random()-.5)*w*2.45,v=y+(random()-.5)*h*2.55;
    if(!free(u,v,1.55))continue;
    taken.push([u,v,1.55]);stamp(land,'crown',u,v,random()*50,.54+random()*.5,2);
   }
  }
  for(const [x,y] of [[520,372],[617,358],[470,345],[216,286],[701,239]]){
   for(let i=0;i<15;i++)stamp(land,'crown',x+random()*13-6,y+random()*8-4,30,.55+random()*.35,2);
  }
  // Eastbank watch above the eastern approach.
  const fort=group(land,'translate(669 361) rotate(18)');
  const wall='M-9 -7H9V7H-9Z';
  path(fort,wall,8,'Eastbank watch',0,{stroke:ink,'stroke-width':.6});
  ornament(fort,wall,'none',paper,1.9);
  ornament(fort,wall,'none',ink,1.5,.45).setAttribute('stroke-dasharray','.4 1.2');
  for(const i of [-9,9])for(const j of [-7,7]){
   disk(fort,i,j,2.55,paper,ink,.36);disk(fort,i,j,1.85,colour(9),ink,.25);disk(fort,i-.45,j-.5,.85,'white','none',0,.25);
  }
  stamp(fort,'gable',0,0,0,1.65,9,'Eastbank watch roofs');
  // An orchard and hedgerows along the western approach.
  for(let i=0;i<4;i++)for(let j=0;j<5;j++)stamp(land,'crown',479+i*4+j*.8,346+j*4-i,30,.87,2);
  guides.remove();
  // Timber wharves and their mooring posts.
  function pier(x,y,a,len,w,name){
   const dock=group(g,'translate('+x+' '+y+') rotate('+a+')');
   ornament(dock,'M0 1H'+len,'none',ink,w+1.1,.35);
   path(dock,'M0 0H'+len,7,name,w,{stroke:colour(7,name),'stroke-linecap':'square'});
   for(let i=0;i<=len;i+=.92){
    ornament(dock,'M'+i+' '+(-w/2)+'v'+w,'none',ink,.17,.85);
    if(Math.round(i/.92)%5===0)for(const side of [-1,1])disk(dock,i,side*w/2,.45,paper,ink,.2);
   }
  }
  pier(554,419,62,21,3.5,'Lumen quay');pier(561,415,68,16,2,'Lumen quay');
  pier(540,430,87,18,2.8,'Lumen quay');pier(535,448,-2,11,2,'Lumen quay');
  pier(609,410,98,24,3.2,'Eastbank quay');pier(607,426,1,10,2.3,'Eastbank quay');
  pier(636,397,63,28,3.3,'Eastbank quay');pier(647,396,55,23,2.2,'Eastbank quay');
  pier(114,261,182,30,3,'Westhaven quay');
  pier(583,367,-9,13,4,'Wren bridge');
  for(const [x,y,a,s] of [[553,451,66,.8],[575,434,58,.77],[618,421,6,.8],[661,419,54,.8],[594,444,-24,1.4],[631,437,138,1.1],[578,455,-38,.8],[83,267,12,1]])stamp(g,'cutter',x,y,a,s,9,'Harbour boats');
  for(const [x,y] of [[616,451],[667,408],[99,253]]){
   disk(g,x,y,4.5,colour(1),ink,.4);
   disk(g,x+.65,y+1,3,ink,'none',0,.42);
   disk(g,x,y,3.1,colour(8),ink,.3);
   disk(g,x,y,2.35,colour(9),ink,.3);
   disk(g,x,y,1.25,paper,ink,.2);
   ornament(g,'M'+x+' '+y+'v-6l4 1.3 -4 1.5Z',colour(7),ink,.2);
  }
 }


 if($('placeLabels').checked){
  for(const [x,y,w,h,a,name] of towns)if(name){
   bind(node('text',{x,y:y-h-7,fill:colour(11),stroke:colour(1),'stroke-width':3,'paint-order':'stroke','text-anchor':'middle','font-family':'Georgia,serif','font-weight':'bold','font-size':port?6:w>35?17:w>18?13:10},g,name),11);
  }
  for(const [x,y,name] of [[264,146,'Mt Finch'],[376,124,'Alder Mountain']]){
   const size=topo?8:10;
   bind(node('path',{d:'M'+x+' '+(y-3)+'l3 5h-6Z',fill:colour(11),stroke:colour(1),'stroke-width':.7},g),11);
   bind(node('text',{x,y:y-6,fill:colour(11),stroke:colour(1),'stroke-width':2,'paint-order':'stroke','text-anchor':'middle','font-family':'Georgia,serif','font-size':size,'font-style':'italic'},g,name),11);
  }
  for(const [x,y,name] of [[265,219,'Lake Alder'],[625,175,'Mirror Lake'],[466,260,'Wren River']])
   bind(node('text',{x,y,fill:colour(11),stroke:colour(1),'stroke-width':2,'paint-order':'stroke','font-style':'italic','text-anchor':'middle','font-family':'Georgia,serif','font-size':11},g,name),11);
 }
 const caption=topo?node('g',{transform:'translate(0 -455)'},svg):svg;
 if(scene!==islandScenes[0]&&!topo)node('rect',{x:16,y:470,width:182,height:59,rx:5,fill:colour(1),opacity:.93},svg);
 node('text',{x:27,y:502,fill:colour(11),'font-family':'Georgia,serif','font-size':24},caption,'Fold Island');
 node('text',{x:29,y:519,fill:colour(11),'font-family':'sans-serif','font-size':9,'letter-spacing':2},caption,scene[0].toUpperCase());
 if(illustrated){
  const rose=group(svg,'translate(853 54)');
  disk(rose,0,0,22,paper,ink,1,.94);
  disk(rose,0,0,17,paper,ink,.65);
  for(let k=0;k<8;k++){
   const point=group(rose,'rotate('+k*45+')'),r=k%2?13:25;
   ornament(point,'M-3 0L0 -'+r+'L3 0Z',paper,ink,.8);
   ornament(point,'M0 0L0 -'+r+'L3 0Z',k?ink:colour(7));
  }
  disk(rose,0,0,3.5,colour(7),ink,.9);
  node('text',{x:0,y:-29,fill:ink,stroke:paper,'paint-order':'stroke','stroke-width':2,'font-weight':'bold','font-family':'Georgia,serif','font-size':13,'text-anchor':'middle'},rose,'N');
 }else{
 node('path',{d:'M858 47l-8 21 8 -5 8 5Z',fill:colour(11)},svg);
 node('text',{x:858,y:41,fill:colour(11),'font-size':12,'text-anchor':'middle'},svg,'N');
 }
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



