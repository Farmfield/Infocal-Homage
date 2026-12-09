const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ot = require('opentype.js');
const root = path.resolve(__dirname, '..');
const faintVariant = process.argv.includes('--faint');
const pulseVariant = faintVariant || process.argv.includes('--pulse');
const balanceVariant = faintVariant || pulseVariant || process.argv.includes('--balance');
const projectRoot = faintVariant ? path.join(root,'variants/balance-faint') : pulseVariant ? path.join(root,'variants/pulse') : balanceVariant ? path.join(root,'variants/balance') : root;
const out = path.join(projectRoot, 'assets/active-max');
fs.mkdirSync(out, {recursive:true});
const font = ot.parse(fs.readFileSync('C:/Windows/Fonts/bahnschrift.ttf').buffer);
const white = '#f4f6f5', orange = '#ff6b2c', cyan = '#2995a6';
const panelTeal = faintVariant ? '#14474f' : '#154b53', panelOpacity = faintVariant ? 0.55 : 0.9;
const svg = (w,h,s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${s}</svg>`;
const png = async (name,w,h,s) => {const dest=path.join(out,name); fs.mkdirSync(path.dirname(dest),{recursive:true}); await sharp(Buffer.from(svg(w,h,s))).png().toFile(dest)};
async function alignVisibleAsset(name, canvasWidth){
 const file=path.join(out,name),meta=await sharp(file).metadata();
 const {data,info}=await sharp(file).trim({background:'#00000000',threshold:1}).png().toBuffer({resolveWithObject:true});
 const width=canvasWidth || info.width;
 // Keep vertical artwork position, removing or equalizing horizontal margins.
 const aligned=await sharp({create:{width,height:meta.height,channels:4,background:'#00000000'}}).composite([{input:data,left:Math.round((width-info.width)/2),top:-info.trimOffsetTop}]).png().toBuffer();
 fs.writeFileSync(file,aligned);
}
function text(t,x,y,size,color,outline=false,bold=false) {
 const p=new ot.Path(); let cursor=0;
 for(const c of t){const glyph=font.charToGlyph(c);p.extend(glyph.getPath(cursor,0,size));cursor+=glyph.advanceWidth*size/font.unitsPerEm;}
 const b=p.getBoundingBox();
 const tx=x-(b.x1+b.x2)/2, ty=y-(b.y1+b.y2)/2;
 return `<g transform="translate(${tx} ${ty})"><path d="${p.toPathData(3)}" fill="${outline?'none':color}" stroke="${outline||bold?color:'none'}" stroke-width="${bold?(t==='I'?1.8:1.2):1.7}" stroke-linejoin="round"/></g>`;
}
const point=(r,a)=>[240+r*Math.sin(a*Math.PI/180),240-r*Math.cos(a*Math.PI/180)];
const arc=(r,a,b,color,width)=>{const p=point(r,a),q=point(r,b);return `<path d="M ${p} A ${r} ${r} 0 0 1 ${q}" fill="none" stroke="${color}" stroke-width="${width}"/>`};
const heartColor = i => {
 const t=i/23, low=faintVariant?[41,149,166]:[24,86,95], high=[255,107,44];
 return '#'+low.map((v,k)=>Math.round(v+(high[k]-v)*t).toString(16).padStart(2,'0')).join('');
};
// Original flat, layered weather artwork for the Balance variant.
function detailedWeather(index){
 const sun=(x=39,y=17)=>`<g stroke="#ffb334" stroke-width="1.5" stroke-linecap="round">${Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return `<path d="M${x+11*Math.cos(a)} ${y+11*Math.sin(a)}L${x+14*Math.cos(a)} ${y+14*Math.sin(a)}"/>`}).join('')}</g><circle cx="${x}" cy="${y}" r="8" fill="#ffb334"/>`;
 const moon=(x=39,y=16)=>`<path d="M${x+5} ${y-11} A12 12 0 1 0 ${x+9} ${y+9} A13 13 0 0 1 ${x+5} ${y-11}Z" fill="#71c9be"/>`;
 const cloud=(dx=0,dy=0,color='#f2f4f4')=>`<path transform="translate(${dx} ${dy})" d="M12 38 C1 38 1 24 12 23 C14 13 28 11 34 20 C42 16 52 22 50 29 C60 31 56 39 47 39 H12Z" fill="${color}"/>`;
 const rain=(heavy=false)=>Array.from({length:heavy?4:3},(_,i)=>`<path d="M${16+i*9} 44 l-3 7" fill="none" stroke="#56b9d2" stroke-width="${heavy?2.7:2.2}" stroke-linecap="round"/>`).join('');
 const snow=()=>[17,29,41].map(x=>`<path d="M${x-3} 47h6 M${x} 44v6 M${x-2} 45l4 4 M${x-2} 49l4-4" stroke="#f2f4f4" stroke-width="1.1"/>`).join('');
 const bolt='<path d="M30 40L23 49H29L25 58L38 45H31L36 40Z" fill="#ffce43"/>';
 const haze='<path d="M7 43H51 M11 48H47 M16 53H42" stroke="#aab7ba" stroke-width="1.6" stroke-linecap="round"/>';
 if(index===3)return sun(29,28);
 if(index===28)return moon(29,28);
 if(index===25)return `<circle cx="29" cy="28" r="18" fill="#344e53"/>${text('?',29,28,28,white)}`;
 let back='';
 if(index===0)back=sun();
 if([26,27].includes(index))back=moon();
 if([4,9,10,16,18,21,24].includes(index))back+=cloud(4,-4,'#9da9ad');
 let result=back+cloud();
 if([1,5,7,10,18,21,24,27].includes(index))result+=rain([7,10,18,21,24].includes(index));
 if([2,6,8,9,16].includes(index))result+=snow();
 if(index===12)result+=rain()+`<circle cx="43" cy="50" r="2" fill="#f2f4f4"/>`;
 if([15,19,20].includes(index))result+=rain()+bolt;
 if([11,13,14,17,22,23].includes(index))result+=haze;
 return result;
}
// Original three-rail geometric numerals. A mask cuts two transparent channels
// through a broad centreline, leaving three equally weighted parallel lines.
const digitPaths = [
 'M40 13 H46 Q64 13 64 31 V89 Q64 107 46 107 H34 Q16 107 16 89 V31 Q16 13 34 13 Z',
 'M17 30 L43 13 Q49 10 49 18 V107',
 'M16 31 Q16 13 35 13 H45 Q64 13 64 32 Q64 44 53 55 L20 88 Q16 93 16 107 H73',
 'M16 17 Q28 13 42 13 Q64 13 64 35 Q64 57 43 59 H31 M43 59 Q64 61 64 83 Q64 107 42 107 Q27 107 16 101',
 'M50 107 V13 L16 73 V78 H65',
 'M64 13 H17 V57 H42 Q64 57 64 81 V86 Q64 107 42 107 Q26 107 16 101',
 'M61 16 Q52 13 40 13 Q16 13 16 40 V85 Q16 107 40 107 Q64 107 64 85 V78 Q64 57 42 57 H16',
 'M16 13 H64 L29 107',
 'M40 59 Q16 59 16 36 Q16 13 40 13 Q64 13 64 36 Q64 59 40 59 Z M40 59 Q16 59 16 83 Q16 107 40 107 Q64 107 64 83 Q64 59 40 59 Z',
 'M64 63 H38 Q16 63 16 40 V35 Q16 13 40 13 Q64 13 64 35 V80 Q64 107 40 107 Q28 107 19 104'
];
function tripleDigit(n,w,h,color){
 const d=digitPaths[n];
 // Compress vertically around the centre, preserving the established width.
 // Three 4-unit rails, separated by 3.2-unit transparent channels.
 return `<svg width="${w}" height="${h}" viewBox="0 0 80 120" preserveAspectRatio="none"><defs><mask id="rails${n}"><g stroke-linejoin="round"><path d="${d}" fill="none" stroke="white" stroke-width="18.4"/><path d="${d}" fill="none" stroke="black" stroke-width="10.4"/><path d="${d}" fill="none" stroke="white" stroke-width="4"/></g></mask></defs><g transform="translate(0 8.4) scale(1 .86)" stroke-linejoin="round" stroke-linecap="butt"><rect width="80" height="120" fill="${color}" mask="url(#rails${n})"/></g></svg>`;
}
async function main(){
 const topo=await sharp(path.join(root,'height_lines_1.svg')).resize(480,480).ensureAlpha().raw().toBuffer();
 // The supplied SVG contains black contours on transparency. Tint only its alpha.
 const tinted=Buffer.alloc(topo.length);
 for(let i=0;i<topo.length;i+=4){tinted[i]=66;tinted[i+1]=92;tinted[i+2]=94;tinted[i+3]=topo[i+3]}
 const topopng=await sharp(tinted,{raw:{width:480,height:480,channels:4}}).png().toBuffer();
 if(faintVariant){
  const grey=Buffer.from(topo);
  for(let i=0;i<grey.length;i+=4){grey[i]=grey[i+1]=grey[i+2]=50;}
  const contours=await sharp(grey,{raw:{width:480,height:480,channels:4}}).png().toBuffer();
  let aodBackground=`<rect width="480" height="480" fill="black"/><image href="data:image/png;base64,${contours.toString('base64')}" width="480" height="480"/>`;
  for(let i=0;i<60;i++){
   const major=i%5===0,p=point(major?170:175,i*6),q=point(i%10===5?188:179,i*6);
   aodBackground+=`<path d="M${p}L${q}" stroke="${major?'#535353':'#3e3e3e'}" stroke-width="${major?7.5:3.5}"/>`;
  }
  await png('aod-background.png',480,480,aodBackground);
 }
 let bg=`<rect width="480" height="480" fill="black"/><image href="data:image/png;base64,${topopng.toString('base64')}" width="480" height="480"/>`;
 if(balanceVariant){
  // Curved capsules follow the existing field baselines. Rounded end caps
  // leave six distinct panels, with room for the longest date/time labels.
  for(let a=0;a<360;a+=60) {
   if(pulseVariant){
    const rim=arc(211,a-23,a+23,'#3e9ba7',40).replace('/>',' stroke-linecap="round" stroke-opacity="0.9"/>');
    if(faintVariant){
     // A closed capsule perimeter avoids SVG mask clipping at arc extrema.
     // Its centre remains transparent, preserving the translucent panel fill.
     const start=a-23,end=a+23;
     bg+=`<path d="M${point(230,start)} A230 230 0 0 1 ${point(230,end)} A19 19 0 0 1 ${point(192,end)} A192 192 0 0 0 ${point(192,start)} A19 19 0 0 1 ${point(230,start)} Z" fill="none" stroke="#3e9ba7" stroke-width="2" stroke-opacity="0.75"/>`;
    }else bg+=rim;
   }
   bg+=arc(211,a-23,a+23,panelTeal,36).replace('/>',` stroke-linecap="round" stroke-opacity="${panelOpacity}"/>`);
  }
  for(let i=0;i<60;i++){
   const major=i%5===0, p=point(major?170:175,i*6),q=point(faintVariant&&i%10===5?188:179,i*6);
   bg+=`<path d="M${p}L${q}" stroke="${major?'#c0cfd0':'#99afb2'}" stroke-width="${major?7.5:3.5}"/>`;
  }
 }else{
  for(let a=30;a<360;a+=60){const p=point(202,a),q=point(221,a);bg+=`<path d="M${p}L${q}" stroke="${orange}" stroke-width="6" stroke-linecap="butt"/>`}
  for(let a=0;a<360;a+=60) bg+=arc(187,a-25,a+25,cyan,3);
 }
 const inactiveHeart = balanceVariant ? orange : cyan;
 if(pulseVariant) {
  for(let i=0;i<24;i++) {
   const centre=237.5-i*5;
   bg+=arc(151,centre-1.8,centre+1.8,heartColor(i),7);
   await png(`zone/${i}.png`,480,480,arc(151,centre-1.8,centre+1.8,heartColor(i),9));
   const p=point(151,centre), file=path.join(out,`zone/${i}.png`);
   const cropped=await sharp(file).extract({left:Math.round(p[0])-40,top:Math.round(p[1])-40,width:80,height:80}).png().toBuffer();
   fs.writeFileSync(file,cropped);
  }
 } else {
 for(let i=0;i<6;i++) {
  const segment=arc(151,122+i*20,138+i*20,inactiveHeart,7);
  bg+=balanceVariant?segment.replace('/>',' stroke-opacity="0.5"/>'):segment;
 }
 for(let zone=0;zone<6;zone++){
  const i=5-zone;await png(`zone/${zone}.png`,480,480,arc(151,122+i*20,138+i*20,orange,7));
  if(balanceVariant){
   const centre=point(151,230-zone*20),file=path.join(out,`zone/${zone}.png`);
   const left=Math.round(centre[0])-40,top=Math.round(centre[1])-40;
   const cropped=await sharp(file).extract({left,top,width:80,height:80}).png().toBuffer();
   fs.writeFileSync(file,cropped);
  }
 }
 }
 await png('background.png',480,480,bg);
 for(const [dir,color,w,h,size] of [['hour',white,84,120,144],['minute',orange,84,120,144],['aod','#858b8c',balanceVariant?84:60,balanceVariant?120:80,96],['small',white,18,30,27]]){
  fs.mkdirSync(path.join(out,dir),{recursive:true});
  for(let i=0;i<10;i++) {
   if(dir==='small'){await png(`${dir}/${i}.png`,w,h,text(String(i),w/2,h/2,size,color));continue;}
   // Normalize visible ink, not the centreline: butt-ended 1/4/7 and rounded
   // 0/2/6 must share an actual baseline and cap height on the watch.
   const scale=4;
   const ink=await sharp(Buffer.from(svg(84,120,tripleDigit(i,84,120,color))),{density:72*scale}).trim({background:'#00000000',threshold:1}).resize((i===1?52:70)*scale,98*scale,{fit:'fill'}).png().toBuffer();
   const cell=await sharp({create:{width:84*scale,height:120*scale,channels:4,background:'#00000000'}}).composite([{input:ink,left:(i===1?8:7)*scale,top:11*scale}]).png().toBuffer();
   let pipeline=sharp(cell).resize(84,120);
   const normalized=await pipeline.png().toBuffer();
   if(dir==='hour'||dir==='minute'||(balanceVariant&&dir==='aod')) pipeline=sharp(normalized).extract({left:5,top:0,width:i===1?60:76,height:120});
   else pipeline=sharp(normalized).resize(w,h,{fit:'fill'});
   await pipeline.png().toFile(path.join(out,`${dir}/${i}.png`));
  }
 }
 const bounds=[];
 for(let i=0;i<10;i++){
  const {data,info}=await sharp(path.join(out,`hour/${i}.png`)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let top=120,bottom=-1;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)if(data[(y*info.width+x)*4+3]>=128){top=Math.min(top,y);bottom=Math.max(bottom,y);}
  bounds.push({top,bottom});
 }
 const assertBounds=require('assert/strict');
 assertBounds.ok(Math.max(...bounds.map(b=>b.top))-Math.min(...bounds.map(b=>b.top))<=1,'Numeral cap heights differ');
 assertBounds.ok(Math.max(...bounds.map(b=>b.bottom))-Math.min(...bounds.map(b=>b.bottom))<=1,'Numeral baselines differ');
 console.log('Verified all ten numeral cap heights and baselines agree within one raster pixel.');
 let specimen='';
 for(let i=0;i<10;i++) {
  const x=(i%5)*94+15,y=Math.floor(i/5)*140+12;
  const data=fs.readFileSync(path.join(out,`${i<5?'hour':'minute'}/${i}.png`)).toString('base64');
  specimen+=`<image x="${x}" y="${y}" href="data:image/png;base64,${data}"/>`;
 }
 specimen+='<path d="M10 23H490 M10 121H490 M10 163H490 M10 261H490" stroke="#547278" stroke-width=".7"/>';
 await sharp(Buffer.from(svg(500,290,`<rect width="500" height="290" fill="black"/>${specimen}`))).png().toFile(path.join(projectRoot,'numerals.png'));
 const chars=' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.:%-';
 for(let i=0;i<chars.length;i++) await png(`glyph/${i}.png`,32,32,text(chars[i],16,16,28.75,white,false,true));
 await png('marker.png',12,12,`<path d="M0 0 L12 0 L6 11Z" fill="${white}"/>`);
 await png('minus.png',12,30,text('-',6,15,25,white));
 await png('degree.png',15,30,text('°',7,11,23,white));
 if(balanceVariant){
  for(let i=0;i<10;i++)await alignVisibleAsset(`small/${i}.png`);
  await alignVisibleAsset('minus.png');
  await alignVisibleAsset('degree.png');
 }
 await png('weather-tap.png',112,96,'');
 const cloud='<path d="M13 39 C1 38 2 21 14 21 C18 5 40 8 42 23 C59 22 60 40 45 40 Z"/>';
 const sun='<circle cx="29" cy="25" r="10"/><path d="M29 7V2 M29 43V48 M11 25H6 M47 25H52 M16 12L12 8 M42 12L46 8 M16 38L12 42 M42 38L46 42"/>';
 const moon='<path d="M38 6 A19 19 0 1 0 49 36 A21 21 0 0 1 38 6Z"/>';
 for(let i=0;i<29;i++){
  let body=i===3?sun:i===28?moon:cloud;
  if([1,5,7,10,18,21,24,27].includes(i)) body+='<path d="M18 44L15 51 M30 44L27 51 M42 44L39 51"/>';
  if([2,6,8,9,16].includes(i)) body+='<path d="M17 46H23 M20 43V49 M35 46H41 M38 43V49"/>';
  if([15,19,20].includes(i)) body+=`<path d="M30 40L23 49H31L26 57" stroke="${orange}"/>`;
  if([11,13,14,17,22,23].includes(i)) body+='<path d="M8 47H48 M15 53H41"/>';
  if(i===25) body=text('?',29,28,35,white);
  await png(`weather/${i}.png`,58,60,balanceVariant?detailedWeather(i):`<g fill="none" stroke="${white}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${body}</g>`);
  if(balanceVariant)await alignVisibleAsset(`weather/${i}.png`,58);
  if(pulseVariant){
   // Another 15% over Pulse 1.0.1; all artwork remains transparent.
   await png(`weather-large/${i}.png`,86,89,`<g transform="scale(1.4812)">${detailedWeather(i)}</g>`);
   await alignVisibleAsset(`weather-large/${i}.png`,86);
  }
 }
 if(pulseVariant){
  for(let i=0;i<10;i++){
   // Equal-width cells allow reliable group centring without text-box padding.
   await png(`weather-number/${i}.png`,27,45,text(String(i),13.5,22.5,40.01,white));
  }
  await png('weather-minus.png',18,45,text('-',9,22.5,37.03,white));
  await png('weather-degree.png',23,45,text('°',11,16,34.39,white));
  await alignVisibleAsset('weather-minus.png');await alignVisibleAsset('weather-degree.png');
  await png('weather-rail.png',130,8,'<defs><linearGradient id="temp"><stop stop-color="#2995a6"/><stop offset="1" stop-color="#ff6b2c"/></linearGradient></defs><rect y="1" width="130" height="6" rx="3" fill="url(#temp)"/>');
  await png('weather-dot.png',10,10,`<circle cx="5" cy="5" r="4.5" fill="${white}"/>`);
  await png('weather-wide-tap.png',270,98,'');
  await png('pulse.png',48,27,`<g transform="scale(1.2)"><path d="M1 12H10L14 7L19 18L24 2L29 14L33 12H39" fill="none" stroke="${orange}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>`);
 }
 // Render the actual watch-face source with mock sensor data, including its glyph layout.
 const widgets=[]; const sensors={TIME:{week:5,day:20,month:11,hour:16,minute:7},BATTERY:{current:78},STEP:{current:8426},DISTANCE:{current:632000},HEART:{current:72,last:72},WORLD_CLOCK:{init(){},uninit(){},getWorldClockInfo(){return{hour:10,minute:7}}},WEATHER:{getForecastWeather(){return{forecastData:{data:[{index:0,low:-1,high:8}]},tideData:{data:[{sunrise:{hour:7,minute:38},sunset:{hour:15,minute:42}},{sunrise:{hour:7,minute:40},sunset:{hour:15,minute:41}}]}}}}};
 const hmUI={widget:new Proxy({},{get:(_,k)=>k}),prop:new Proxy({},{get:(_,k)=>k}),align:{LEFT:0,CENTER_H:1,CENTER_V:2},show_level:{ONLY_NORMAL:1,ONLY_AOD:2},data_type:{WEATHER_CURRENT:1},createWidget(type,p){const w={type,...p,getProperty(k){return type==='TEXT_IMG'&&k==='TEXT'?'4':undefined},setProperty(k,v){if(k==='MORE')Object.assign(this,v);else this[k.toLowerCase()]=v}};widgets.push(w);return w}};
 const heartCallbacks={};
 hmUI.getTextLayout=(value,options)=>{const p=new ot.Path();let x=0;for(const c of value){const g=font.charToGlyph(c);p.extend(g.getPath(x,0,options.text_size));x+=g.advanceWidth*options.text_size/font.unitsPerEm}const b=p.getBoundingBox();return{width:b.x2-b.x1,height:b.y2-b.y1}};
 let previewScreen=1;
 sensors.TIME.hour=14;sensors.TIME.minute=21;
 sensors.DISTANCE.current=6320; // Daily distance sensor value in metres.
 sensors.HEART.current=85;sensors.HEART.last=85;
 sensors.HEART.event={LAST:'HEART_LAST',CURRENT:'HEART_CURRENT'};
 sensors.HEART.addEventListener=(event,cb)=>{heartCallbacks[event]=cb};
 sensors.HEART.removeEventListener=event=>{delete heartCallbacks[event]};
 require('vm').runInNewContext(fs.readFileSync(path.join(projectRoot,'watchface/index.js'),'utf8'),{hmUI,hmSetting:{getScreenType:()=>previewScreen,screen_type:{WATCHFACE:1,AOD:2,APP:3}},hmSensor:{id:new Proxy({},{get:(_,k)=>k}),event:{LAST:'LAST',CURRENT:'CURRENT'},createSensor:n=>sensors[n]},WatchFace:o=>o.build()});
 let scene=''; const embed=(name,x,y,angle=0,cx=0,cy=0)=>{const data=fs.readFileSync(path.join(out,name)).toString('base64');return `<image x="${x}" y="${y}" href="data:image/png;base64,${data}" transform="rotate(${angle} ${cx} ${cy})"/>`};
 for(const w of widgets){if(w.show_level===2||w.visible===false)continue;
  if(w.type==='IMG')scene+=embed(w.src,w.x+(w.pos_x||0),w.y+(w.pos_y||0),w.angle||0,w.x+(w.center_x||0),w.y+(w.center_y||0));
  if(w.type==='TEXT')scene+=text(w.text,w.x+(w.align_h===hmUI.align.LEFT?hmUI.getTextLayout(w.text,{text_size:w.text_size}).width/2:w.w/2),w.y+w.h/2,w.text_size,'#f4f6f5');
  if(w.font_array){
   const names=[w.font_array[4],w.unit_en],sizes=await Promise.all(names.map(n=>sharp(path.join(out,n)).metadata()));
   const gap=w.h_space || 0,total=sizes.reduce((sum,s)=>sum+s.width,0)+gap;
   let x=w.x+(w.align_h===hmUI.align.LEFT?0:(w.w-total)/2);
   for(let i=0;i<names.length;i++){scene+=embed(names[i],x,w.y);x+=sizes[i].width+gap;}
  }
  if(w.type==='IMG_TIME')for(const [key,value]of[['hour','16'],['minute','07']])for(let i=0;i<2;i++)scene+=embed(w[key+'_array'][+value[i]],w[key+'_startX']+i*(84+w[key+'_space']),w[key+'_startY']);
 }
 await png('preview.png',480,480,scene);
 if(balanceVariant){
  previewScreen=2;
  const lifecycle=widgets.find(w=>w.resume_call);
  if(lifecycle)lifecycle.resume_call();
  let aodScene='<rect width="480" height="480" fill="black"/>';
  for(const w of widgets.filter(w=>w.show_level===2)){
   if(w.type==='IMG'){aodScene+=embed(w.src,w.x,w.y);continue;}
   if(w.type!=='IMG_TIME')continue;
   for(const [key,value] of [['hour','14'],['minute','21']])for(let i=0;i<2;i++){
    const imageName=w[key+'_array'][+value[i]],meta=await sharp(path.join(out,imageName)).metadata();
    aodScene+=embed(imageName,w[key+'_startX']+i*(meta.width+w[key+'_space']),w[key+'_startY']);
   }
  }
  await sharp(Buffer.from(svg(480,480,aodScene))).png().toFile(path.join(projectRoot,'aod-preview.png'));
  previewScreen=1;
  if(lifecycle)lifecycle.resume_call();
 }
 await sharp(path.join(out,'preview.png')).resize(96,96).png().toFile(path.join(out,'icon.png'));
 fs.copyFileSync(path.join(out,'preview.png'),path.join(projectRoot,'preview.png'));
 const assert=require('assert/strict');
 const active=widgets.find(w=>w.src && w.src.startsWith('zone/'));
 const arrow=widgets.find(w=>w.src==='marker.png');
 const heartCases=pulseVariant?[[40,0],[50,0],[53,0],[54,1],[76,7],[77,8],[85,10],[89,11],[90,12],[117,20],[129,23],[130,23],[150,23]]:[[40,0],[50,0],[63,0],[64,1],[76,1],[77,2],[85,2],[89,2],[90,3],[103,3],[104,4],[116,4],[117,5],[130,5],[150,5]];
 for(const [hr,zone] of heartCases){
   sensors.HEART.last=hr; heartCallbacks.HEART_LAST();
   assert.equal(active.src,`zone/${zone}.png`);
   assert.equal(arrow.angle,pulseVariant?57.5-zone*5:50-zone*20);
 }
 const hrLabel=widgets.find(w=>w.type==='TEXT' && w.text.startsWith('HR '));
 sensors.HEART.current=118;sensors.HEART.last=76;heartCallbacks.HEART_LAST();
 assert.equal(hrLabel.text,'HR 76','A stale CURRENT must not hide a newer LAST reading');
 assert.equal(active.src,pulseVariant?'zone/7.png':'zone/1.png');
 assert.deepEqual(Object.keys(heartCallbacks),['HEART_LAST'],'Must not request continuous measurements');
 sensors.HEART.current=118;sensors.HEART.last=0;heartCallbacks.HEART_LAST();
 assert.equal(hrLabel.text,'HR --','Missing LAST must not revive stale CURRENT');
 assert.equal(active.visible,false);assert.equal(arrow.visible,false);
 console.log('Verified HR boundaries, stale CURRENT=118 / LAST=76 regression, missing data and passive LAST-only subscription.');
 console.log('Assets and 480x480 runtime preview generated.');
}
main().catch(e=>{console.error(e);process.exit(1)});
