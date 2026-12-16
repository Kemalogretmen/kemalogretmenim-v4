/* Small, allowlisted cosmetic IDs only. No uploaded images or executable styles. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.AquariumCosmetics=factory();
})(typeof window==='object'?window:this,function(){
  'use strict';
  const PROFILES={
    clown:{x:.83,y:.33,tilt:-9,eye:[.89,.45,.04,.065],body:[.57,.51,.28,.31]},
    tang:{x:.83,y:.25,tilt:-8,eye:[.875,.40,.04,.06],body:[.56,.49,.29,.32]},
    yellowtang:{x:.79,y:.32,tilt:-12,eye:[.815,.43,.045,.07],body:[.54,.49,.30,.34]},
    betta:{x:.83,y:.37,tilt:-7,eye:[.87,.45,.045,.065],body:[.67,.47,.18,.17]},
    goldfish:{x:.81,y:.35,tilt:-10,eye:[.834,.515,.045,.07],body:[.62,.51,.22,.29]},
    guppy:{x:.85,y:.41,tilt:-6,eye:[.88,.45,.045,.065],body:[.66,.48,.22,.15]},
    discus:{x:.71,y:.32,tilt:-7,eye:[.74,.48,.065,.08],body:[.55,.52,.25,.32]},
    parrot:{x:.79,y:.31,tilt:-6,eye:[.85,.45,.06,.08],body:[.54,.51,.27,.27]},
    puffer:{x:.80,y:.29,tilt:-5,eye:[.865,.416,.065,.08],body:[.53,.53,.27,.30]},
    piriltop:{x:.75,y:.25,tilt:-5,eye:[.77,.45,.08,.11],body:[.49,.53,.23,.28]},
    blobfish:{x:.67,y:.22,tilt:-3,eye:[.66,.44,.075,.09],body:[.43,.56,.25,.27]},
    cloudlet:{x:.73,y:.25,tilt:-6,eye:[.80,.45,.08,.10],body:[.49,.54,.24,.28]},
    neon:{x:.82,y:.28,tilt:-7,eye:[.84,.43,.045,.065],body:[.56,.51,.28,.22]},
    cardinal:{x:.82,y:.28,tilt:-7,eye:[.84,.43,.045,.065],body:[.56,.51,.28,.22]},
    anthias:{x:.80,y:.29,tilt:-8,eye:[.84,.44,.05,.07],body:[.55,.51,.29,.27]},
    goby:{x:.80,y:.30,tilt:-7,eye:[.84,.43,.05,.07],body:[.55,.51,.27,.25]},
    blenny:{x:.82,y:.29,tilt:-7,eye:[.85,.43,.05,.07],body:[.56,.51,.28,.25]},
    wrasse:{x:.82,y:.27,tilt:-7,eye:[.85,.43,.05,.07],body:[.55,.50,.30,.27]},
    moorish:{x:.79,y:.27,tilt:-8,eye:[.82,.43,.045,.065],body:[.55,.50,.27,.28]},
    rabbit:{x:.80,y:.27,tilt:-8,eye:[.83,.43,.05,.07],body:[.55,.51,.28,.27]},
    flame:{x:.80,y:.28,tilt:-8,eye:[.84,.43,.05,.07],body:[.55,.51,.28,.27]},
    boxfish:{x:.80,y:.27,tilt:-7,eye:[.83,.43,.05,.07],body:[.56,.52,.27,.28]},
    bannerfish:{x:.80,y:.25,tilt:-8,eye:[.83,.43,.05,.07],body:[.55,.51,.27,.28]},
    batfish:{x:.79,y:.25,tilt:-8,eye:[.83,.43,.05,.07],body:[.55,.51,.27,.29]},
    cuttlefish:{x:.77,y:.25,tilt:-7,eye:[.81,.43,.05,.07],body:[.53,.51,.27,.28]},
    swordfish:{x:.76,y:.24,tilt:-8,eye:[.79,.43,.045,.065],body:[.52,.51,.26,.24]},
    hammerhead:{x:.77,y:.25,tilt:-7,eye:[.76,.44,.055,.07],body:[.52,.52,.27,.24]},
    catfish:{x:.80,y:.28,tilt:-7,eye:[.84,.43,.05,.07],body:[.55,.51,.28,.26]},
    megalodon:{x:.76,y:.25,tilt:-7,eye:[.78,.43,.05,.07],body:[.52,.51,.28,.24]},
    odin:{x:.28,y:.26,tilt:5,eye:[.29,.50,.09,.11],body:[.54,.56,.24,.25]}
  };
  const ACCESSORIES=[
    {id:'none',name:'Aksesuarsız',collection:'basic'},
    {id:'sailor',name:'Minik denizci',collection:'basic'},
    {id:'flower',name:'Mercan çiçeği',collection:'basic'},
    {id:'leaf',name:'Deniz yaprağı',collection:'basic'},
    {id:'shell',name:'İnci toka',collection:'basic'},
    {id:'star',name:'Deniz yıldızı',collection:'together'},
    {id:'ribbon',name:'Deniz mavisi fiyonk',collection:'together'},
    {id:'beanie',name:'Minik bere',collection:'basic'},
    {id:'coralbow',name:'Mercan fiyonk',collection:'basic'},
    {id:'coralclip',name:'Mercan tokası',collection:'basic'},
    {id:'pearlcrown',name:'İnci tacı',collection:'together'},
    {id:'mooncrown',name:'Ay ışığı tacı',collection:'together'},
    {id:'seaglass',name:'Deniz camı tokası',collection:'basic'},
    {id:'bubblebeads',name:'Minik inci dizisi',collection:'basic'},
    {id:'kelpcrown',name:'Yosun tacı',collection:'basic'},
    {id:'sunclip',name:'Güneş kabuğu tokası',collection:'basic'},
    {id:'coralcrown',name:'Mercan tacı',collection:'together'},
    {id:'starglow',name:'Işıltılı yıldız tokası',collection:'together'},
    {id:'waveband',name:'Lagün dalgası bandı',collection:'basic'},
    {id:'rainbowbow',name:'Gökkuşağı fiyonk',collection:'together'}
  ];
  const PALETTES=[
    {id:'original',name:'Özgün renk',swatch:'#b6d5cf'},
    {id:'warm',name:'Gün ışığı',swatch:'#dfad83'},
    {id:'cool',name:'Lagün',swatch:'#7eafbd'},
    {id:'pearl',name:'Sedef',swatch:'#b6b9cc'},
    {id:'rose',name:'Gül mercanı',swatch:'#d8a6b2'},
    {id:'mint',name:'Deniz nanesi',swatch:'#9bc9b3'},
    {id:'violet',name:'Lavanta ışığı',swatch:'#b5a4d4'},
    {id:'sapphire',name:'Safir akıntısı',swatch:'#719be0'},
    {id:'coral',name:'Mercan pembesi',swatch:'#ed8f83'},
    {id:'amber',name:'Kehribar parıltısı',swatch:'#e1ba60'},
    {id:'lagoon',name:'Turkuaz lagün',swatch:'#55c5bd'},
    {id:'lilac',name:'Leylak köpüğü',swatch:'#cc9bdc'},
    {id:'emerald',name:'Zümrüt resif',swatch:'#71b57a'},
    {id:'berry',name:'Böğürtlen mercanı',swatch:'#cb78a4'}
  ];
  const SHAPES={
    beanie:'<path d="M20 48Q18 15 50 13Q82 15 80 48Z" fill="url(#green)" stroke="#567b75" stroke-width="2"/><path d="M28 40Q29 22 40 20M43 40V18M57 40V18M72 40Q71 22 62 20" fill="none" stroke="#d0dfcc" stroke-width="2"/><rect x="17" y="40" width="66" height="17" rx="7" fill="#8bb7a5" stroke="#567b75" stroke-width="2"/><circle cx="50" cy="12" r="8" fill="#bdcdb6"/>',
    coralbow:'<path d="M43 35Q17 11 15 29L19 56Q25 64 43 45M57 35Q83 11 85 29L81 56Q75 64 57 45" fill="url(#petal)" stroke="#ab7987" stroke-width="2"/><path d="M43 44L34 65L47 59L50 47L58 63L69 65L57 44" fill="#cf9ba5"/><rect x="42" y="29" width="16" height="22" rx="6" fill="#efc4bc" stroke="#b88992" stroke-width="2"/>',
    coralclip:'<path d="M50 65V22M49 44L31 31L24 17M49 51L70 38L78 23M32 32L15 31M68 39L66 19M49 30L61 16" stroke="#c38a8f" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 63V25M33 33L26 19M68 39L76 25" stroke="#ecc5b7" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="49" cy="64" rx="15" ry="5" fill="#c4ad80"/>',
    pearlcrown:'<path d="M22 35L28 61Q50 69 72 61L78 35L63 45L50 24L37 45Z" fill="url(#sand)" stroke="#b39768" stroke-width="2" stroke-linejoin="round"/><path d="M29 57Q50 63 71 57" stroke="#f5e7c4" stroke-width="4" fill="none"/><g fill="url(#cloth)" stroke="#aaa58f" stroke-width="1.5"><circle cx="22" cy="33" r="6"/><circle cx="50" cy="23" r="7"/><circle cx="78" cy="33" r="6"/></g>',
    mooncrown:'<path d="M29 57Q50 46 73 57L72 65Q50 57 30 65Z" fill="url(#blue)" stroke="#6c8798" stroke-width="2"/><path d="M61 13A21 21 0 1 0 67 49A18 18 0 0 1 61 13Z" fill="url(#sand)" stroke="#b6a071" stroke-width="2"/><path d="M77 21L80 28L87 31L80 34L77 41L74 34L67 31L74 28Z" fill="#e5d6b5"/>',
    sailor:'<path d="M19 45Q10 25 27 18Q50 5 73 18Q90 25 81 45Z" fill="url(#cloth)" stroke="#87999a" stroke-width="2"/><path d="M18 40Q50 49 82 40L80 54Q50 61 20 54Z" fill="#284b60"/><path d="M25 45Q50 51 75 45" fill="none" stroke="#9ebfc1" stroke-width="2"/><path d="M50 17V35M45 22H55M42 29Q50 40 58 29" fill="none" stroke="#496376" stroke-width="2.5" stroke-linecap="round"/>',
    flower:'<path d="M48 53Q42 43 28 45Q27 61 48 62" fill="#729a7c"/><g fill="url(#petal)" stroke="#b1878e" stroke-width="1.2"><ellipse cx="50" cy="23" rx="11" ry="16"/><ellipse cx="33" cy="35" rx="16" ry="11" transform="rotate(25 33 35)"/><ellipse cx="39" cy="52" rx="11" ry="16" transform="rotate(30 39 52)"/><ellipse cx="61" cy="52" rx="11" ry="16" transform="rotate(-30 61 52)"/><ellipse cx="67" cy="35" rx="16" ry="11" transform="rotate(-25 67 35)"/></g><circle cx="50" cy="38" r="10" fill="#d9ba70"/><circle cx="47" cy="35" r="3" fill="#efdeb0"/>',
    leaf:'<path d="M28 58Q13 20 72 12Q85 47 28 58Z" fill="url(#green)" stroke="#527766" stroke-width="2"/><path d="M27 60L66 20M36 48L34 32M45 39L62 38" fill="none" stroke="#c0c9a0" stroke-width="2" stroke-linecap="round"/>',
    shell:'<path d="M23 46Q6 21 28 15Q39 1 50 13Q65 1 74 17Q97 25 77 47L57 62H43Z" fill="url(#shell)" stroke="#aa967b" stroke-width="2"/><path d="M27 22L46 53M50 17V54M73 23L54 53M38 19L48 53M62 19L52 53" stroke="#bba98b" stroke-width="1.5" fill="none"/><ellipse cx="50" cy="55" rx="11" ry="8" fill="url(#cloth)"/>',
    star:'<path d="M50 7L61 29L87 31L68 48L72 72L50 60L28 72L32 48L13 31L39 29Z" fill="url(#sand)" stroke="#b99469" stroke-width="2.2" stroke-linejoin="round"/><g fill="#ecd7ae"><circle cx="50" cy="38" r="4"/><circle cx="49" cy="24" r="2"/><circle cx="34" cy="36" r="2"/><circle cx="65" cy="36" r="2"/><circle cx="39" cy="54" r="2"/><circle cx="61" cy="54" r="2"/></g>',
    ribbon:'<path d="M45 35Q18 5 13 24L18 56Q25 68 45 46M55 35Q82 5 87 24L82 56Q75 68 55 46" fill="url(#blue)" stroke="#547784" stroke-width="2"/><path d="M43 45L32 69L45 64L50 49L57 67L68 70L57 44" fill="#7198a3"/><path d="M43 30Q50 26 57 30L58 48Q50 53 42 48Z" fill="#adc5c7" stroke="#6e929c" stroke-width="2"/>' ,
    seaglass:'<path d="M31 20Q48 8 68 18L75 42Q60 58 38 52Q24 42 31 20Z" fill="#8dd2c8" stroke="#477e7d" stroke-width="3"/><path d="M37 23Q48 16 62 23L66 38Q53 48 40 42Z" fill="#d7f4dc" opacity=".72"/><path d="M29 49Q46 56 69 49" fill="none" stroke="#c9ad70" stroke-width="5" stroke-linecap="round"/>',
    bubblebeads:'<path d="M20 48Q50 59 80 47" fill="none" stroke="#8dbab9" stroke-width="5" stroke-linecap="round"/><g fill="url(#cloth)" stroke="#829e9e" stroke-width="2"><circle cx="25" cy="43" r="8"/><circle cx="38" cy="48" r="7"/><circle cx="51" cy="49" r="8"/><circle cx="64" cy="47" r="7"/><circle cx="76" cy="42" r="8"/></g><g fill="#fff"><circle cx="23" cy="40" r="2"/><circle cx="49" cy="46" r="2"/><circle cx="74" cy="39" r="2"/></g>',
    kelpcrown:'<path d="M19 54Q12 26 29 18Q24 39 38 45Q31 22 46 10Q43 34 54 44Q51 21 70 15Q63 37 78 50Q50 63 19 54Z" fill="url(#green)" stroke="#557b68" stroke-width="2"/><path d="M22 51Q50 57 75 49" fill="none" stroke="#d4dfb4" stroke-width="3"/>',
    sunclip:'<path d="M50 9L57 28L77 19L68 38L89 44L68 51L78 71L57 61L50 81L43 61L22 71L32 51L11 44L32 38L22 19L43 28Z" fill="url(#sand)" stroke="#aa8651" stroke-width="2"/><circle cx="50" cy="44" r="13" fill="#f5d783" stroke="#bc9560" stroke-width="2"/><circle cx="46" cy="40" r="4" fill="#fff0bf"/>',
    coralcrown:'<path d="M18 57V34L31 44V22L43 39V13L52 38L65 19V42L82 29V57Q50 68 18 57Z" fill="#e98e83" stroke="#a95f63" stroke-width="3" stroke-linejoin="round"/><path d="M24 55Q50 62 76 55" fill="none" stroke="#ffe1c3" stroke-width="4"/><circle cx="32" cy="33" r="4" fill="#f5d79e"/><circle cx="64" cy="31" r="4" fill="#f5d79e"/>',
    starglow:'<path d="M50 10L60 34L86 36L66 52L72 77L50 63L28 77L34 52L14 36L40 34Z" fill="#f6e3a0" stroke="#bd9d5f" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="46" r="8" fill="#fff9d8"/><path d="M50 30V21M34 43L27 40M66 43L73 40" stroke="#fff7cf" stroke-width="3" stroke-linecap="round"/>',
    waveband:'<path d="M18 45Q31 22 50 43T82 40L79 56Q62 64 48 52T21 59Z" fill="url(#blue)" stroke="#547784" stroke-width="2"/><path d="M22 46Q35 30 50 47T78 43" fill="none" stroke="#e4f3e9" stroke-width="4" stroke-linecap="round"/>',
    rainbowbow:'<path d="M43 35Q18 7 13 24L18 55Q25 66 43 46M57 35Q82 7 87 24L82 55Q75 66 57 46" fill="url(#rainbow)" stroke="#91728d" stroke-width="2"/><path d="M44 45L34 68L47 62L50 48L57 66L68 68L56 44" fill="#e5a7b4"/><circle cx="50" cy="39" r="9" fill="#fff2c6" stroke="#ae8b77" stroke-width="2"/>'
  };
  function svg(id){
    if(!Object.hasOwn(SHAPES,id))return '';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 80" aria-hidden="true"><defs><linearGradient id="cloth" x2=".6" y2="1"><stop stop-color="#fffdf2"/><stop offset="1" stop-color="#b9cac9"/></linearGradient><radialGradient id="petal"><stop stop-color="#edc5c6"/><stop offset="1" stop-color="#c88f9e"/></radialGradient><linearGradient id="green" x2="1" y2="1"><stop stop-color="#adc09b"/><stop offset="1" stop-color="#5f927b"/></linearGradient><linearGradient id="shell" x2=".6" y2="1"><stop stop-color="#f4e8cc"/><stop offset="1" stop-color="#c5a98c"/></linearGradient><linearGradient id="sand" x2=".5" y2="1"><stop stop-color="#efd6a0"/><stop offset="1" stop-color="#c9a477"/></linearGradient><linearGradient id="blue" x2=".7" y2="1"><stop stop-color="#b5d3d6"/><stop offset="1" stop-color="#658b9c"/></linearGradient><linearGradient id="rainbow" x2=".9" y2="1"><stop stop-color="#f49a9a"/><stop offset=".28" stop-color="#f3d17c"/><stop offset=".52" stop-color="#9acb9c"/><stop offset=".76" stop-color="#87bde0"/><stop offset="1" stop-color="#c8a0d8"/></linearGradient></defs>'+SHAPES[id]+'</svg>';
  }
  // Resource URLs are generated solely from the static catalog, never from saved input.
  const urls=new Map();
  function accessoryURL(id){if(!Object.hasOwn(SHAPES,id))return '';if(!urls.has(id))urls.set(id,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg(id)));return urls.get(id);}
  function placement(species,id){
    if(!Object.hasOwn(PROFILES,species)||!ACCESSORIES.some(a=>a.id===id)||id==='none')return null;
    const p=PROFILES[species],width=id==='sailor'?.22:id==='beanie'?.20:['ribbon','coralbow','pearlcrown','mooncrown','kelpcrown','coralcrown','rainbowbow'].includes(id)?.18:['bubblebeads','waveband'].includes(id)?.20:.15;
    return {x:p.x,y:p.y,tilt:p.tilt,width};
  }
  function normalize(raw,species){
    if(!Object.hasOwn(PROFILES,species))return {accessory:'none',palette:'original'};
    return {accessory:ACCESSORIES.some(x=>x.id===raw?.accessory)?raw.accessory:'none',palette:PALETTES.some(x=>x.id===raw?.palette)?raw.palette:'original'};
  }
  function config(raw){return {enabled:raw?.enabled===true,collectionUnlocked:raw?.collectionUnlocked===true};}
  function available(id,unlocked){const item=ACCESSORIES.find(x=>x.id===id);return !!item&&(item.collection==='basic'||unlocked===true);}
  function effective(raw,species,configuration){const cfg=config(configuration),style=normalize(raw,species);return cfg.enabled?{...style,accessory:available(style.accessory,cfg.collectionUnlocked)?style.accessory:'none'}:{accessory:'none',palette:'original'};}
  function styled(style){return style?.accessory!=='none'&&!!style?.accessory||style?.palette!=='original'&&!!style?.palette;}
  // A soft body-only tint preserves alpha, dark eyes/lines, white markings and texture.
  // The source and dimensions are unchanged, so articulated pieces still meet exactly.
  function tintPixels(pixels,width,height,species,palette){
    if(!Object.hasOwn(PROFILES,species)||!PALETTES.some(p=>p.id===palette))return pixels;
    const p=PROFILES[species],color={warm:[220,164,110],cool:[91,160,178],pearl:[180,174,200],rose:[207,138,166],mint:[112,185,153],violet:[161,137,204],sapphire:[92,126,218],coral:[225,112,101],amber:[210,159,55],lagoon:[54,174,169],lilac:[188,128,203],emerald:[80,156,83],berry:[184,75,134]}[palette];
    if(!p||!color)return pixels;
    const [cx,cy,rx,ry]=p.body,[ex,ey,erx,ery]=p.eye;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=(y*width+x)*4,alpha=pixels[i+3];if(!alpha)continue;
      const d=((x/width-cx)/rx)**2+((y/height-cy)/ry)**2;if(d>=1||((x/width-ex)/erx)**2+((y/height-ey)/ery)**2<1)continue;
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2],light=(r+g+b)/3;
      if(light<32||light>224||Math.max(r,g,b)-Math.min(r,g,b)<24)continue;
      const amount=.28*(1-d)**.7*Math.min(1,(light-32)/45,(224-light)/40),targetLight=(color[0]+color[1]+color[2])/3;
      for(let c=0;c<3;c++)pixels[i+c]=Math.round(Math.max(0,Math.min(255,pixels[i+c]+(color[c]-targetLight)*amount)));
    }
    return pixels;
  }
  // Share generated tints across pupils; bound settled URLs on older boards.
  function createPainter(doc){
    const cache=new Map();
    function trim(){for(const [key,value] of cache){if(cache.size<=24)break;if(!value.waiting)cache.delete(key);}}
    function source(src,species,palette,notify){
      if(palette==='original'||!PROFILES[species])return src;
      const key=src+'|'+species+'|'+palette;let entry=cache.get(key);
      if(entry){cache.delete(key);cache.set(key,entry);if(entry.waiting&&notify)entry.waiting.add(notify);return entry.url;}
      entry={url:src,waiting:new Set(notify?[notify]:[])};cache.set(key,entry);
      const img=doc.createElement('img');img.onload=()=>{
        try{
          const canvas=doc.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('No canvas');
          ctx.drawImage(img,0,0);const data=ctx.getImageData(0,0,canvas.width,canvas.height);
          tintPixels(data.data,canvas.width,canvas.height,species,palette);ctx.putImageData(data,0,0);entry.url=canvas.toDataURL('image/png');
        }catch(_){}const waiting=entry.waiting;entry.waiting=null;waiting.forEach(fn=>fn());trim();
      };let retried=false;img.onerror=()=>{if(!retried&&src.includes('/web-v1/')&&src.endsWith('.webp')){retried=true;img.src=src.replace('/web-v1/','/').replace(/\.webp$/,'.png');}else{entry.waiting=null;trim();}};img.src=src;trim();return src;
    }
    return {source};
  }
  return {PROFILES,ACCESSORIES,PALETTES,placement,normalize,config,available,effective,styled,svg,accessoryURL,tintPixels,createPainter};
});
