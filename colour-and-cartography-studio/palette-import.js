/* Colour and Cartography Studio v2.0 — validated, order-preserving HEX import. */
(function(root){
'use strict';
function parseHexList(text,normalise){
 if(typeof text!=='string'||text.length>10000)throw Error('Paste a HEX list up to 10,000 characters.');
 let value=text.trim();if(!value)throw Error('Paste at least two HEX colours.');
 if(value.startsWith('[')&&value.endsWith(']'))value=value.slice(1,-1).trim();
 const tokens=value.split(/[\s,;]+/).filter(Boolean);
 if(tokens.length<2)throw Error('A palette needs at least two HEX colours.');
 if(tokens.length>40)throw Error('Import up to 40 colours at a time.');
 return tokens.map((token,i)=>{const match=token.match(/^(["'])(.*)\1$/);if(match)token=match[2];try{return normalise(token);}catch{throw Error(`Colour ${i+1} (${token.slice(0,24)}) is invalid. Use #RGB or #RRGGBB; alpha values are not supported.`);}});
}
function entries(text,engine){
 const raw=text.trim();
 if(!raw.startsWith('{')&&!/^\[\s*\{/.test(raw)){
  const colours=parseHexList(raw,engine.normalise);
  return {colours,names:colours.map(()=>'')};
 }
 let obj;
 try{obj=JSON.parse(raw)}catch{throw Error('Check the JSON. Use double quotes around each name and HEX value.')}
 const rows=Array.isArray(obj)?obj.map(v=>typeof v==='string'?['',v]:[v?.name??'',v?.hex]):Object.entries(obj);
 if(rows.length<2||rows.length>40)throw Error('Import 2–40 colours.');
 const names=rows.map(([name])=>{
  if(typeof name!=='string'||name.length>80)throw Error('Use names of up to 80 characters.');
  return name.trim();
 });
 const colours=rows.map(([,h],i)=>{try{return engine.normalise(h)}catch{throw Error('Invalid HEX for '+(names[i]||'colour '+(i+1))+'.')}});
 return {colours,names};
}
function makePalette(text,name,mode,engine){
 const {colours,names}=entries(text,engine);
 if(!['sequential','diverging','qualitative','bivariate'].includes(mode))throw Error('Choose a valid palette type.');
 if(mode==='diverging'&&colours.length<3)throw Error('A diverging palette needs at least three colours.');
 const size=Math.sqrt(colours.length);let grid;
 if(mode==='bivariate'){
  if(!Number.isInteger(size)||size<2||size>5)throw Error('A bivariate grid needs 4, 9, 16 or 25 colours, with the top row first.');
  grid=Array.from({length:size},(_,r)=>colours.slice(r*size,(r+1)*size));
 }
 return engine.validState({name:String(name||'Imported palette').trim()||'Imported palette',mode,colours,names,steps:Math.min(20,colours.length),size:mode==='bivariate'?size:3,grid,mid:Math.floor(colours.length/2),space:'oklab',correct:false,curve:'linear'});
}
const api={parseHexList,makePalette,entries};root.PaletteImport=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
