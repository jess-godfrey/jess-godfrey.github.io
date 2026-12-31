/* Colour and Cartography Studio v2.0 — colour calculations. Oklab matrices: Björn Ottosson (public domain). */
(function(root){
'use strict';
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function normalise(h){if(typeof h!=='string')throw Error('Enter a HEX colour.');h=h.trim().replace(/^#/,'');if(/^[0-9a-f]{3}$/i.test(h))h=h.split('').map(v=>v+v).join('');if(!/^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(h))throw Error('Use #RGB, #RRGGBB or #RRGGBBAA.');return '#'+h.toUpperCase();}
const alpha=h=>h.length===9?parseInt(h.slice(7),16):255;
const withAlpha=(h,a)=>h.slice(0,7)+(a>=255?'':Math.round(clamp(a,0,255)).toString(16).padStart(2,'0').toUpperCase());
const rgb=h=>normalise(h).slice(1,7).match(/../g).map(x=>parseInt(x,16)/255);
const hex=c=>'#'+c.map(v=>Math.round(clamp(v)*255).toString(16).padStart(2,'0')).join('').toUpperCase();
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const gam=v=>v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055;
function toLab(c){let [r,g,b]=c.map(lin),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];}
function fromLab([L,a,b]){let l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s].map(gam);}
const inGamut=c=>c.every(v=>Number.isFinite(v)&&v>=-1e-6&&v<=1.000001);
function gamut(lab){let direct=fromLab(lab);if(inGamut(direct))return direct.map(v=>clamp(v));let L=clamp(lab[0]);if(L<1e-7)return [0,0,0];if(L>1-1e-7)return [1,1,1];let lo=0,hi=1;for(let i=0;i<24;i++){let m=(lo+hi)/2;if(inGamut(fromLab([L,lab[1]*m,lab[2]*m])))lo=m;else hi=m;}return fromLab([L,lab[1]*lo,lab[2]*lo]).map(v=>clamp(v));}
function toCie(c){const [r,g,b]=c.map(lin),f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116;let x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [(116*y-16)/100,5*(x-y),2*(y-z)];}
function fromCie([l,a,b]){const fy=(l*100+16)/116,fx=fy+a/5,fz=fy-b/2,f=t=>t**3>216/24389?t**3:(116*t-16)/(24389/27);let x=.95047*f(fx),y=f(fy),z=1.08883*f(fz);return [3.2404542*x-1.5371385*y-.4985314*z,-.969266*x+1.8760108*y+.041556*z,.0556434*x-.2040259*y+1.0572252*z].map(gam);}
function toHsl([r,g,b]){let hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,L=(hi+lo)/2,h=0,s=0;if(d){s=d/(1-Math.abs(2*L-1));h=hi===r?((g-b)/d)%6:hi===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;}return [h,s,L];}
function fromHsl([h,s,l]){let c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2,arr=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return arr.map(v=>v+m);}
function polar(lab){return [lab[0],Math.hypot(lab[1],lab[2]),Math.atan2(lab[2],lab[1])*180/Math.PI];}
function unpolar([l,c,h]){return [l,c*Math.cos(h*Math.PI/180),c*Math.sin(h*Math.PI/180)];}
function hueMix(a,b,t,hi){a=[...a];b=[...b];if(hi===2){if(a[1]<1e-5)a[2]=b[2];if(b[1]<1e-5)b[2]=a[2];}else{if(a[1]<1e-5)a[0]=b[0];if(b[1]<1e-5)b[0]=a[0];}let d=((b[hi]-a[hi]+540)%360)-180,r=mix(a,b,t);r[hi]=(a[hi]+d*t+360)%360;return r;}
function interp(a,b,t,space='oklab'){
 a=typeof a==='string'?rgb(a):a;b=typeof b==='string'?rgb(b):b;if(t<=0)return a;if(t>=1)return b;
 if(space==='rgb')return mix(a,b,t);if(space==='linear')return mix(a.map(lin),b.map(lin),t).map(gam);
 if(space==='hsl')return fromHsl(hueMix(toHsl(a),toHsl(b),t,0));
 if(space==='lab')return gamut(toLab(fromCie(mix(toCie(a),toCie(b),t))));
 if(space==='lch')return gamut(toLab(fromCie(unpolar(hueMix(polar(toCie(a)),polar(toCie(b)),t,2)))));
 if(space==='oklch')return gamut(unpolar(hueMix(polar(toLab(a)),polar(toLab(b)),t,2)));
 return gamut(mix(toLab(a),toLab(b),t));
}
function rawAt(s,t){let c=s.colours;if(s.space==='bezier'){let q=c.map(x=>toCie(rgb(x)));while(q.length>1)q=q.slice(1).map((v,i)=>mix(q[i],v,t));return gamut(toLab(fromCie(q[0])));}let pos=clamp(t)*(c.length-1),i=Math.min(c.length-2,Math.floor(pos));return interp(c[i],c[i+1],pos-i,s.space);}
function target(s,t){const c=s.colours,L=c.map(x=>toLab(rgb(x))[0]);let v;if(s.mode==='diverging'){let mid=clamp(s.mid??Math.floor(c.length/2),1,c.length-2),p=mid/(c.length-1);v=t<=p?L[0]+(L[mid]-L[0])*curve(t/p,s.curve):L[mid]+(L.at(-1)-L[mid])*curve((t-p)/(1-p),s.curve);}else v=L[0]+(L.at(-1)-L[0])*curve(t,s.curve);return v;}
function curve(t,c){return c==='easein'?t*t:c==='easeout'?1-(1-t)*(1-t):t;}
function at(s,t){let c=rawAt(s,t);if(s.correct){let lab=toLab(c);lab[0]=target(s,t);c=gamut(lab);}if(s.adjustments?.length){let pos=t*(s.adjustments.length-1),i=Math.min(s.adjustments.length-2,Math.floor(pos)),L=s.adjustments[i]+(s.adjustments[i+1]-s.adjustments[i])*(pos-i),lab=toLab(c);lab[0]=L;c=gamut(lab);}const pos=clamp(t)*(s.colours.length-1),i=Math.min(s.colours.length-2,Math.floor(pos));
 const a=alpha(s.colours[i]),b=alpha(s.colours[i+1]);return withAlpha(hex(c),a+(b-a)*(pos-i));}
function ramp(s,n=s.steps){if(s.mode==='qualitative')return s.colours.map(normalise);return Array.from({length:n},(_,i)=>at(s,i/(n-1)));}
function grid(s){const n=s.size||3;if(s.grid){const old=s.grid.length;return Array.from({length:n},(_,row)=>Array.from({length:n},(_,x)=>{let xx=x/(n-1)*(old-1),yy=row/(n-1)*(old-1),ix=Math.min(old-2,Math.floor(xx)),iy=Math.min(old-2,Math.floor(yy));return hex(interp(interp(s.grid[iy][ix],s.grid[iy][ix+1],xx-ix,s.space),interp(s.grid[iy+1][ix],s.grid[iy+1][ix+1],xx-ix,s.space),yy-iy,s.space));}));}
 const [base,x,y,high]=s.corners;return Array.from({length:n},(_,row)=>Array.from({length:n},(_,col)=>{let tx=col/(n-1),ty=1-row/(n-1);return hex(interp(interp(base,x,tx,s.space),interp(y,high,tx,s.space),ty,s.space));}));}
const matrices={protan:[.152286,1.052583,-.204868,.114503,.786281,.099216,-.003882,-.048116,1.051998],deutan:[.367322,.860646,-.227968,.280085,.672501,.047413,-.01182,.04294,.968881],tritan:[1.255528,-.076749,-.178779,-.078411,.930809,.147602,.004733,.691367,.3039]};
function simulate(h,type){return withAlpha(simulateRGB(h,type),alpha(h))}
function simulateRGB(h,type){if(type==='normal'||!type)return normalise(h);let v=rgb(h).map(lin);if(type==='grey'){let y=.2126*v[0]+.7152*v[1]+.0722*v[2];return hex([y,y,y].map(gam));}let m=matrices[type];return hex([0,1,2].map(i=>gam(m[i*3]*v[0]+m[i*3+1]*v[1]+m[i*3+2]*v[2])));}
const light=h=>toLab(rgb(h))[0]*100;
const luminance=h=>rgb(h).map(lin).reduce((v,c,i)=>v+c*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const textOn=h=>contrast(h,'#FFFFFF')>=contrast(h,'#212529')?'#FFFFFF':'#212529';
const distance=(a,b)=>Math.hypot(...toLab(rgb(a)).map((v,i)=>(v-toLab(rgb(b))[i])*100));
function audit(cols,mode='sequential',size=0){let min=Infinity,pair=[];for(let i=0;i<cols.length;i++)for(let j=i+1;j<cols.length;j++){if(mode==='bivariate'){if(!size)size=Math.round(Math.sqrt(cols.length));const dx=Math.abs(i%size-j%size),dy=Math.abs(Math.floor(i/size)-Math.floor(j/size));if(dx+dy!==1)continue;}else if(mode!=='qualitative'&&j!==i+1)continue;for(let type of ['normal','protan','deutan','tritan']){let d=distance(simulate(cols[i],type),simulate(cols[j],type));if(d<min){min=d;pair=[i+1,j+1,type];}}}return {min,pair};}
function validState(v){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid palette file.');const modes=['sequential','diverging','qualitative','bivariate'];if(!modes.includes(v.mode))throw Error('Unsupported palette type.');let s={mode:v.mode,name:String(v.name||'Custom palette').slice(0,100),steps:clamp(Math.round(Number(v.steps)||9),2,20),size:clamp(Math.round(Number(v.size)||3),2,5),space:['oklab','oklch','lab','lch','hsl','rgb','linear','bezier'].includes(v.space)?v.space:'oklab',correct:!!v.correct,curve:['linear','easein','easeout'].includes(v.curve)?v.curve:'linear',mid:0,adjustments:null,preset:null};
 if(!Array.isArray(v.colours)||v.colours.length<2||v.colours.length>40)throw Error('A palette needs 2–40 source colours.');s.colours=v.colours.map(normalise);
 s.names=s.colours.map((_,i)=>typeof v.names?.[i]==='string'?v.names[i].replace(/[\x00-\x1f]/g,' ').trim().slice(0,80):'');
 if(s.mode==='diverging'&&s.colours.length<3)throw Error('Diverging palettes need at least three colours.');s.mid=clamp(Math.round(Number(v.mid)||Math.floor(s.colours.length/2)),1,s.colours.length-2);
 if(v.grid){if(!Array.isArray(v.grid)||v.grid.length<2||v.grid.length>5||!v.grid.every(r=>Array.isArray(r)&&r.length===v.grid.length))throw Error('Invalid bivariate grid.');s.grid=v.grid.map(r=>r.map(normalise));}
 if(v.corners){if(!Array.isArray(v.corners)||v.corners.length!==4)throw Error('Four bivariate corner colours are required.');s.corners=v.corners.map(normalise);}else s.corners=['#F8F9FA','#007AFF','#8F3DFA','#343A40'];
 if(v.adjustments){if(!Array.isArray(v.adjustments)||v.adjustments.length!==s.steps||v.adjustments.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1))throw Error('Invalid lightness adjustments.');s.adjustments=v.adjustments.slice();}return s;}
const api={clamp,mix,normalise,alpha,withAlpha,rgb,hex,lin,gam,toLab,fromLab,gamut,interp,rawAt,target,at,ramp,grid,simulate,light,luminance,contrast,textOn,distance,audit,validState};root.ColourEngine=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
