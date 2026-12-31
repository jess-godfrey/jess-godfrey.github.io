/* Colour and Cartography Studio v2.0 — ArcGIS Pro colour style writer.
   Schema compatibility: ArcGIS Pro .stylx SQLite tables; CIM objects follow Esri/cim-spec.
   SQLite is supplied by the embedded MIT-licensed sql.js runtime, initialised on first download. */
(function(root){
'use strict';
const SCHEMA=`
CREATE TABLE ITEMS(ID INTEGER PRIMARY KEY, CLASS INTEGER, CATEGORY TEXT, NAME TEXT, TAGS TEXT, CONTENT TEXT, KEY TEXT UNIQUE);
CREATE TABLE CLASSES(ID INTEGER PRIMARY KEY, NAME TEXT);
CREATE TABLE meta(key TEXT, value TEXT);
CREATE TABLE BINARY_CLASSES(ID INTEGER PRIMARY KEY, NAME TEXT);
CREATE TABLE BINARIES(ID INTEGER PRIMARY KEY, MD5 STRING UNIQUE, CLASS INTEGER, CONTENT BLOB);
CREATE TABLE STYLE_ITEM_BINARY_REFERENCES(ID INTEGER PRIMARY KEY, ITEMS_ID INTEGER NOT NULL, BINARIES_ID INTEGER NOT NULL, FOREIGN KEY(ITEMS_ID) REFERENCES ITEMS(ID), FOREIGN KEY(BINARIES_ID) REFERENCES BINARIES(ID), UNIQUE(ITEMS_ID,BINARIES_ID));
CREATE INDEX ITEMS_ID ON ITEMS(ID); CREATE INDEX ITEMS_CLASS ON ITEMS(CLASS); CREATE INDEX ITEMS_KEY ON ITEMS(KEY);
CREATE INDEX CLASSES_ID ON CLASSES(ID); CREATE INDEX BINARY_CLASSES_ID ON BINARY_CLASSES(ID);
CREATE INDEX BINARIES_ID ON BINARIES(ID); CREATE INDEX BINARIES_MD5 ON BINARIES(MD5); CREATE INDEX BINARIES_CLASS ON BINARIES(CLASS);`;
const META=[['version','1.0'],['cim_version','3.1.0'],['build','41833'],['content','json'],['colorModel','RGB'],['RGBColorProfile','sRGB IEC61966-2.1'],['CMYKColorProfile','U.S. Web Coated (SWOP) v2']];
const CLASSES=['Color','Color Scheme','Point Symbol','Line Symbol','Polygon Symbol','Text Symbol','North Arrow','Scale Bar','Standard Label Placement','Maplex Label Placement','Grid','Mesh Symbol','Legend','Table Frame','Map Surround'];
const colorSpace=()=>({type:'CIMICCColorSpace',url:'Default RGB'});
function rgbColor(hex){if(typeof hex!=='string'||!/^#[0-9A-F]{6}(?:[0-9A-F]{2})?$/i.test(hex))throw Error('A style colour must be #RRGGBB.');return {type:'CIMRGBColor',colorSpace:colorSpace(),values:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).concat(hex.length===9?Math.round(parseInt(hex.slice(7),16)*100/255):100)};}
function fixed(colours,bivariate=false){return {type:'CIMFixedColorRamp',colorSpace:colorSpace(),colors:colours.map(rgbColor),arrangement:bivariate?'Bivariate':'Default'};}
function continuous(samples){
 if(!Array.isArray(samples)||samples.length<2||samples.length>21)throw Error('A continuous style requires 2–21 samples (up to 20 segments).');
 const colorRamps=samples.slice(1).map((h,i)=>({type:'CIMLinearContinuousColorRamp',colorSpace:colorSpace(),fromColor:rgbColor(samples[i]),toColor:rgbColor(h)}));
 return {type:'CIMMultipartColorRamp',colorSpace:colorSpace(),colorRamps,weights:colorRamps.map(()=>1/colorRamps.length)};
}
function describe(payload){
 const {name,mode,colours,grid,samples}=payload;
 if(typeof name!=='string'||!name.trim()||name.length>100)throw Error('Enter a palette name up to 100 characters.');
 if(!['sequential','diverging','qualitative','bivariate'].includes(mode)||!Array.isArray(colours)||colours.length<2||colours.length>40)throw Error('Invalid palette for ArcGIS Pro.');
 colours.forEach(rgbColor);
 const items=[];
 const add=(name,content,classId=2)=>items.push({name,content,classId});
 if(mode==='bivariate'){
  const n=grid?.length;if(![2,3,4].includes(n)||!grid.every(r=>Array.isArray(r)&&r.length===n))throw Error('ArcGIS Pro supports 2 × 2, 3 × 3 or 4 × 4 bivariate styles. Choose one of those grid sizes; 5 × 5 is still available in the other export formats.');
  const flattened=grid.flat();if(flattened.length!==colours.length||flattened.some((h,i)=>h.toUpperCase()!==colours[i].toUpperCase()))throw Error('The bivariate grid and colour order do not match.');
  add(`${name} · ${n}×${n}`,fixed(flattened,true));
 }else if(mode==='qualitative')add(name,fixed(colours));
 else{
  add(`${name} · continuous`,continuous(samples));
  add(`${name} · ${colours.length} classes`,fixed(colours));
 }
 // Individual swatches let users reuse the exact output colours in other symbols.
 colours.forEach((h,i)=>add(`${name} · ${String(i+1).padStart(2,'0')} ${payload.names?.[i]?payload.names[i]+' ':''}${h.toUpperCase()}`,rgbColor(h),1));
 return items;
}
let sqlPromise;
async function create(payload,providedSQL){
 const items=describe(payload);
 if(!providedSQL&&!sqlPromise){if(typeof root.initSqlJs!=='function')throw Error('The embedded style writer is unavailable. Reopen the complete HTML file.');sqlPromise=root.initSqlJs().catch(e=>{sqlPromise=null;throw e;});}
 const SQL=providedSQL||await sqlPromise,db=new SQL.Database();
 try{
  db.run('PRAGMA foreign_keys=ON;');db.exec(SCHEMA);db.run('BEGIN TRANSACTION');
  for(const row of META)db.run('INSERT INTO meta(key,value) VALUES (?,?)',row);
  CLASSES.forEach((name,i)=>db.run('INSERT INTO CLASSES(ID,NAME) VALUES (?,?)',[i+1,name]));
  db.run('INSERT INTO BINARY_CLASSES(ID,NAME) VALUES (?,?)',[1,'GLB']);
  items.forEach((item,i)=>db.run('INSERT INTO ITEMS(ID,CLASS,CATEGORY,NAME,TAGS,CONTENT,KEY) VALUES (?,?,?,?,?,?,?)',[i+1,item.classId,'Colour and Cartography Studio',item.name,`Jess Godfrey;Fold;${payload.mode};RGB`,JSON.stringify(item.content),`ColourCartographyStudio:${i+1}:${item.name}`]));
  db.run('COMMIT');
  if(db.exec('PRAGMA integrity_check')[0].values[0][0]!=='ok')throw Error('The style database did not pass its integrity check.');
  return db.export();
 }finally{db.close();}
}
const api={create,describe,rgbColor,SCHEMA,META,CLASSES};root.StylxExport=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
