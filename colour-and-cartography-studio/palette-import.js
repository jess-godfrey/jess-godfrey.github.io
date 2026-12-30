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
function makePalette(text,name,mode,engine){
 const colours=parseHexList(text,engine.normalise);
 if(!['sequential','diverging','qualitative','bivariate'].includes(mode))throw Error('Choose a valid palette type.');
 if(mode==='diverging'&&colours.length<3)throw Error('A diverging palette needs at least three colours.');
 const size=Math.sqrt(colours.length);let grid;
 if(mode==='bivariate'){
  if(!Number.isInteger(size)||size<2||size>5)throw Error('A bivariate grid needs 4, 9, 16 or 25 colours, with the top row first.');
  grid=Array.from({length:size},(_,r)=>colours.slice(r*size,(r+1)*size));
 }
 return engine.validState({name:String(name||'Imported palette').trim()||'Imported palette',mode,colours,steps:Math.min(20,colours.length),size:mode==='bivariate'?size:3,grid,mid:Math.floor(colours.length/2),space:'oklab',correct:false,curve:'linear'});
}
const api={parseHexList,makePalette};root.PaletteImport=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

