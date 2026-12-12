(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const workspace = $('workspace'), canvas = $('viewCanvas');
  const view = canvas.getContext('2d', { alpha: true, desynchronized: true });
  const brushes = ['Pencil','Pen','Soft Brush','Hard Brush','Marker','Oil Brush','Airbrush','Watercolor','Dry Brush','Ink Brush','Feather Brush','Charcoal','Pastel Brush','Glyph Brush','Particle Brush','Smudge Brush'];
  const erasers = ['Soft Eraser','Hard Eraser','Vector Eraser','Pixel Eraser','Magic Eraser','Brush Eraser','Block Eraser','Noise Eraser','Shade Eraser','Round Eraser'];
  const state = { w:0,h:0,dpr:1,docW:1200,docH:1200,fit:1,offsetX:0,offsetY:0,zoom:1,panX:0,panY:0,tool:'brush',brush:'Pencil',eraser:'Hard Eraser',size:12,opacity:1,colorOpacity:1,smoothing:.35,color:'#28c9e8',previous:'#28c9e8',layers:[],active:0,undo:[],redo:[],stroke:null,pointers:new Map(),gesture:null,referenceGesture:null,grid:false,gridSpacing:32,tolerance:24,closeGaps:false,reference:null,refX:24,refY:24,refW:240,refH:200,refScale:1,refInitialScale:1,refOffsetX:0,refOffsetY:0,referenceMode:'draw',referenceMove:false,recent:[],hue:190,sat:.83,val:.91,toastTimer:0,historyLabel:'Ready',historyStructures:[] };
  let nextLayerId=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function notify(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>t.classList.remove('show'),1350);}
  function createLayer(name){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(state.w*state.dpr));c.height=Math.max(1,Math.round(state.h*state.dpr));const ctx=c.getContext('2d',{alpha:true,willReadFrequently:true});ctx.setTransform(state.dpr,0,0,state.dpr,0,0);return{id:++nextLayerId,name,canvas:c,ctx,visible:true,opacity:1};}
  function sizeCanvas(){const r=workspace.getBoundingClientRect();if(!r.width||!r.height)return;const oldW=state.w,oldH=state.h,oldDpr=state.dpr;state.w=r.width;state.h=r.height;state.dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(state.w*state.dpr);canvas.height=Math.round(state.h*state.dpr);if(!state.layers.length)state.layers=[createLayer('Layer 1')];else if(oldW&&oldH&&(oldW!==state.w||oldH!==state.h||oldDpr!==state.dpr)){for(const l of state.layers){const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;const x=c.getContext('2d',{alpha:true,willReadFrequently:true});x.drawImage(l.canvas,0,0,l.canvas.width,l.canvas.height,0,0,c.width,c.height);x.setTransform(state.dpr,0,0,state.dpr,0,0);l.canvas=c;l.ctx=x;}}render();drawLayers();}
  function render(){if(!canvas.width)return;view.setTransform(1,0,0,1,0,0);view.clearRect(0,0,canvas.width,canvas.height);view.setTransform(state.dpr*state.zoom,0,0,state.dpr*state.zoom,state.dpr*state.panX,state.dpr*state.panY);for(const l of state.layers){if(l.visible){view.globalAlpha=l.opacity;view.drawImage(l.canvas,0,0,state.w,state.h);}}view.globalAlpha=1;if(state.grid)paintGrid();$('zoomIndicator').textContent=Math.round(state.zoom*100)+'%';const active=state.layers[state.active];$('layerStatus').textContent=active?active.name:'No layer';positionReference();}
  function paintGrid(){const s=state.gridSpacing,left=-state.panX/state.zoom,top=-state.panY/state.zoom,right=left+state.w/state.zoom,bottom=top+state.h/state.zoom;view.save();view.setTransform(state.dpr*state.zoom,0,0,state.dpr*state.zoom,state.dpr*state.panX,state.dpr*state.panY);view.strokeStyle='rgba(16,150,180,.2)';view.lineWidth=1/state.zoom;view.beginPath();for(let x=Math.floor(left/s)*s;x<right;x+=s){view.moveTo(x,top);view.lineTo(x,bottom);}for(let y=Math.floor(top/s)*s;y<bottom;y+=s){view.moveTo(left,y);view.lineTo(right,y);}view.stroke();view.restore();}
  function pos(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left-state.panX)/state.zoom,y:(e.clientY-r.top-state.panY)/state.zoom,sx:e.clientX,sy:e.clientY,pressure:e.pointerType==='pen'&&e.pressure>0?e.pressure:.5};}
  function snapshot(layer){return layer.ctx.getImageData(0,0,layer.canvas.width,layer.canvas.height);}
  function record(layer,before){state.undo.push({id:layer.id,before,after:snapshot(layer)});if(state.undo.length>6)state.undo.shift();state.redo.length=0;updateHistory();}
  function restoreAction(a,key){const l=state.layers.find(x=>x.id===a.id);if(!l)return;l.ctx.setTransform(1,0,0,1,0,0);l.ctx.putImageData(a[key],0,0);l.ctx.setTransform(state.dpr,0,0,state.dpr,0,0);render();drawLayers();}
  function updateHistory(){$('undoButton').disabled=!state.undo.length;$('redoButton').disabled=!state.redo.length;}
  function undo(){if(!state.undo.length)return;const a=state.undo.pop();state.redo.push(a);restoreAction(a,'before');updateHistory();}
  function redo(){if(!state.redo.length)return;const a=state.redo.pop();state.undo.push(a);restoreAction(a,'after');updateHistory();}
  $('undoButton').onclick=undo;$('redoButton').onclick=redo;

  const panelIds=['brushPanel','eraserPanel','sizePanel','colorPanel','fillPanel','layersPanel','referencePanel','gridPanel','framePanel','morePanel','historyPanel'];
  function closePanels(){panelIds.forEach(id=>$(id).hidden=true);}
  function togglePanel(id){const open=$(id).hidden;closePanels();$(id).hidden=!open;}
  function showToolPanel(id){panelIds.filter(panel=>panel!=='brushPanel'&&panel!=='eraserPanel').forEach(panel=>$(panel).hidden=true);$(id).hidden=false;}
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{const panel=b.closest('.popup');if(panel)panel.hidden=true;else closePanels();});
  function selectTool(name){state.tool=name;document.querySelectorAll('.tool-button').forEach(b=>b.classList.remove('selected'));const ids={brush:'brushButton',eraser:'eraserButton',fill:'fillButton',eyedropper:'eyedropperButton'};if(ids[name])$(ids[name]).classList.add('selected');}
  function optionGrid(id,names,kind){const root=$(id);names.forEach((name,i)=>{const b=document.createElement('button');b.className='option-button';b.setAttribute('aria-label',name);b.innerHTML=`<span class="tool-swatch ${kind}-swatch swatch-${i}"><svg viewBox="0 0 36 36" aria-hidden="true">${kind==='brush'?'<path d="M7 28 24 8l5 4-17 20-6 1z"/><path d="m22 10 5 4M7 28l5 4" />':'<path d="m7 21 13-13a3 3 0 0 1 4 0l6 6a3 3 0 0 1 0 4L17 31H9l-3-3v-4z"/><path d="m12 16 11 11" />'}</svg></span><small>${name.replace(' Brush','').replace(' Eraser','')}</small>`;if(kind==='eraser'&&name==='Vector Eraser'){b.disabled=true;b.title='Vector erasing requires vector layers';b.setAttribute('aria-label','Vector Eraser unavailable on raster layers');}b.onclick=()=>{if(b.disabled)return;if(kind==='brush'){state.brush=name;selectTool('brush');}else{state.eraser=name;selectTool('eraser');}root.querySelectorAll('.option-button').forEach(x=>x.classList.toggle('active',x===b));};root.appendChild(b);});const selected=kind==='brush'?state.brush:state.eraser;const match=[...root.querySelectorAll('.option-button')].find(button=>button.getAttribute('aria-label')===selected);(match||root.firstElementChild)?.classList.add('active');}
  optionGrid('brushOptions',brushes,'brush');optionGrid('eraserOptions',erasers,'eraser');
  $('brushButton').onclick=()=>togglePanel('brushPanel');$('eraserButton').onclick=()=>togglePanel('eraserPanel');$('fillButton').onclick=()=>{selectTool('fill');togglePanel('fillPanel');};$('eyedropperButton').onclick=()=>{selectTool('eyedropper');closePanels();notify('Tap the canvas or reference to sample');};$('sizeButton').onclick=()=>togglePanel('sizePanel');$('paletteButton').onclick=()=>togglePanel('colorPanel');$('layersButton').onclick=()=>{drawLayers();togglePanel('layersPanel');};$('referenceButton').onclick=()=>state.reference?togglePanel('referencePanel'):$('imageUpload').click();
  function setSize(value){state.size=clamp(Math.round(Number(value)||1),1,1000);$('sizeNumber').value=state.size;$('sizeSlider').value=clamp(state.size,1,300);$('sizeLabel').textContent=state.size+' px';if($('sizeDot')){$('sizeDot').style.width=Math.min(18,Math.max(4,state.size/3))+'px';$('sizeDot').style.height=Math.min(18,Math.max(4,state.size/3))+'px';}}
  setSize(12);$('sizeNumber').onchange=()=>setSize($('sizeNumber').value);$('sizeSlider').oninput=()=>setSize($('sizeSlider').value);$('sizeMinus').onclick=()=>setSize(state.size-1);$('sizePlus').onclick=()=>setSize(state.size+1);$('sizeLabel').onclick=()=>togglePanel('sizePanel');$('opacitySlider').oninput=()=>{state.opacity=Number($('opacitySlider').value)/100;$('opacityOutput').value=$('opacitySlider').value+'%';};$('toleranceSlider').oninput=()=>{state.tolerance=Number($('toleranceSlider').value);$('toleranceOutput').value=$('toleranceSlider').value;};

  function hsvRgb(h,s,v){h=((h%360)+360)%360;const c=v*s,x=c*(1-Math.abs(h/60%2-1)),m=v-c;let r=0,g=0,b=0;if(h<60)[r,g,b]=[c,x,0];else if(h<120)[r,g,b]=[x,c,0];else if(h<180)[r,g,b]=[0,c,x];else if(h<240)[r,g,b]=[0,x,c];else if(h<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];return[r,g,b].map(n=>Math.round((n+m)*255));}
  function rgbHsv(r,g,b){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0;if(d){if(max===r)h=60*((g-b)/d%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}return[(h+360)%360,max?d/max:0,max];}
  function hex(r,g,b){return'#'+[r,g,b].map(n=>clamp(Math.round(Number(n)||0),0,255).toString(16).padStart(2,'0')).join('').toUpperCase();}
  function setColor(value,remember=true){if(!/^#[\da-f]{6}$/i.test(value))return;const c=value.toLowerCase();if(c!==state.color)state.previous=state.color;state.color=c;const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));[state.hue,state.sat,state.val]=rgbHsv(r,g,b);$('currentColor').style.background=c;$('previewChip').style.background=c;$('previousChip').style.background=state.previous;$('hexInput').value=c.toUpperCase();$('redInput').value=r;$('greenInput').value=g;$('blueInput').value=b;$('hueSlider').value=Math.round(state.hue);positionColor();if(remember){state.recent=[c,...state.recent.filter(x=>x!==c)].slice(0,8);drawRecent();}}
  function positionColor(){$('svSquare').style.backgroundColor=`hsl(${state.hue},100%,50%)`;$('svSquare').style.backgroundImage='linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent)';$('svKnob').style.left=state.sat*100+'%';$('svKnob').style.top=(1-state.val)*100+'%';}
  function updateHSV(){const [r,g,b]=hsvRgb(state.hue,state.sat,state.val);setColor(hex(r,g,b));}
  function dragInput(el,fn){let active=false;el.onpointerdown=e=>{active=true;el.setPointerCapture(e.pointerId);e.preventDefault();fn(e);};el.onpointermove=e=>{if(active)fn(e);};el.onpointerup=el.onpointercancel=()=>active=false;}
  dragInput($('svSquare'),e=>{const r=$('svSquare').getBoundingClientRect();state.sat=clamp((e.clientX-r.left)/r.width,0,1);state.val=1-clamp((e.clientY-r.top)/r.height,0,1);updateHSV();});
  $('hueSlider').oninput=()=>{state.hue=Number($('hueSlider').value);updateHSV();};
  $('hexInput').oninput=()=>{let v=$('hexInput').value.trim();if(!v.startsWith('#'))v='#'+v;if(/^#[\da-f]{6}$/i.test(v))setColor(v);};$('hexInput').onchange=()=>{if(!/^#?[\da-f]{6}$/i.test($('hexInput').value.trim()))notify('Enter a valid HEX value');};['redInput','greenInput','blueInput'].forEach(id=>$(id).oninput=()=>setColor(hex($('redInput').value,$('greenInput').value,$('blueInput').value)));
  function drawRecent(){$('recentColors').replaceChildren();state.recent.forEach(c=>{const b=document.createElement('button');b.className='recent-swatch';b.style.background=c;b.title=c;b.onclick=()=>setColor(c,false);$('recentColors').appendChild(b);});}

  function rgba(c,a){const n=parseInt(c.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${a})`;}
  function startStroke(p){const l=state.layers[state.active];if(!l)return;if(state.tool==='eyedropper'){sample(p);return;}if(state.tool==='fill'){fill(l,p);return;}state.stroke={layer:l,before:snapshot(l),last:p,seed:Math.random()*1e6};stampLine(l,p,p);}
  function stampLine(l,a,b){const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),brush=state.tool==='eraser'?state.eraser:state.brush,count=Math.max(1,Math.ceil(d/Math.max(1,state.size*.14)));for(let i=1;i<=count;i++){const t=i/count;stamp(l,a.x+dx*t,a.y+dy*t,state.size*(.55+clamp(b.pressure,.05,1)*.9),brush,dx,dy);}}
  function stamp(l,x,y,size,name,dx,dy){const c=l.ctx,alpha=state.opacity,color=state.color;c.save();c.globalCompositeOperation=state.tool==='eraser'?'destination-out':'source-over';const random=n=>{const q=Math.sin((state.stroke?.seed||1)+n*78.233+x*12.9898+y*4.1414)*43758.5453;return q-Math.floor(q);};
    if(state.tool==='eraser'){if(name==='Block Eraser')c.fillRect(x-size/2,y-size/2,size,size);else if(name==='Pixel Eraser'){const s=Math.max(2,Math.round(size/5));c.fillRect(Math.floor(x/s)*s,Math.floor(y/s)*s,s,s);}else if(name==='Soft Eraser'||name==='Shade Eraser'){const r=size*.62,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba('#000000',alpha*(name==='Shade Eraser'?.3:1)));g.addColorStop(1,rgba('#000000',0));c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}else if(name==='Noise Eraser'){for(let i=0;i<16;i++){c.globalAlpha=alpha*(.2+random(i)*.7);c.fillRect(x+(random(i+20)-.5)*size,y+(random(i+40)-.5)*size,Math.max(1,size*.06),Math.max(1,size*.06));}}else{c.globalAlpha=alpha;c.beginPath();c.arc(x,y,size*.48,0,Math.PI*2);c.fill();}c.restore();return;}
    if(name==='Smudge'){smudge(l,x,y,size,dx,dy);c.restore();return;}
    if(name==='Pen'){c.globalAlpha=alpha;c.strokeStyle=color;c.lineCap='round';c.lineWidth=Math.max(.7,size*.55);c.beginPath();c.moveTo(x-dx*.4,y-dy*.4);c.lineTo(x+dx*.6,y+dy*.6);c.stroke();}
    else if(name==='Soft Brush'){const r=size*.76,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba(color,alpha));g.addColorStop(.55,rgba(color,alpha*.6));g.addColorStop(1,rgba(color,0));c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
    else if(name==='Airbrush'){c.fillStyle=color;for(let i=0;i<16;i++){const a=random(i)*Math.PI*2,r=Math.sqrt(random(i+20))*size*.76;c.globalAlpha=alpha*(.025+random(i+40)*.09);c.beginPath();c.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,Math.max(.35,size*.012),0,Math.PI*2);c.fill();}}
    else if(name==='Watercolor'){c.globalCompositeOperation='multiply';c.fillStyle=color;c.globalAlpha=alpha*.14;c.beginPath();c.ellipse(x+(random(1)-.5)*size*.12,y+(random(2)-.5)*size*.12,size*.5*(.8+random(3)*.35),size*.42*(.8+random(4)*.35),random(5)*Math.PI,0,Math.PI*2);c.fill();}
    else if(name==='Marker'){c.globalAlpha=alpha*.35;c.strokeStyle=color;c.lineCap='square';c.lineWidth=size*.8;c.beginPath();c.moveTo(x-dx*.4,y-dy*.4);c.lineTo(x+dx*.6,y+dy*.6);c.stroke();}
    else if(name==='Oil Brush'){c.strokeStyle=color;c.lineCap='round';for(let i=-3;i<=3;i++){c.globalAlpha=alpha*(.4+random(i+10)*.4);c.lineWidth=Math.max(.7,size*(.09+random(i+30)*.07));const o=i*size*.07;c.beginPath();c.moveTo(x-dx*.4+o-dy*.05,y-dy*.4-o+dx*.05);c.lineTo(x+dx*.6+o-dy*.05,y+dy*.6-o+dx*.05);c.stroke();}}
    else if(name==='Pencil'||name==='Charcoal'){c.fillStyle=color;const n=name==='Pencil'?10:20;for(let i=0;i<n;i++){c.globalAlpha=alpha*(name==='Pencil'?.25:.12+random(i+20)*.4);const gx=x+(random(i+40)-.5)*size*.85,gy=y+(random(i+60)-.5)*size*.85,r=name==='Pencil'?size*.22:Math.max(.4,size*(.02+random(i+80)*.04));c.beginPath();c.arc(gx,gy,r,0,Math.PI*2);c.fill();}}
    else{c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,size*.5,0,Math.PI*2);c.fill();}c.restore();}
  function smudge(l,x,y,size,dx,dy){const d=state.dpr,r=clamp(size*.45,2,28),sx=clamp(Math.floor((x-dx*.25-r)*d),0,l.canvas.width-1),sy=clamp(Math.floor((y-dy*.25-r)*d),0,l.canvas.height-1),w=Math.max(1,Math.min(Math.ceil(r*2*d),l.canvas.width-sx)),h=Math.max(1,Math.min(Math.ceil(r*2*d),l.canvas.height-sy));const patch=document.createElement('canvas');patch.width=w;patch.height=h;patch.getContext('2d').drawImage(l.canvas,sx,sy,w,h,0,0,w,h);const c=l.ctx;c.globalAlpha=state.opacity*.75;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();c.drawImage(patch,sx/d+dx*.45,sy/d+dy*.45,w/d,h/d);}
  function moveStroke(p){if(!state.stroke)return;stampLine(state.stroke.layer,state.stroke.last,p);state.stroke.last=p;render();}
  function endStroke(){if(!state.stroke)return;const s=state.stroke;state.stroke=null;record(s.layer,s.before);render();drawLayers();}

  function fill(l,p){const w=l.canvas.width,h=l.canvas.height,x=Math.floor(p.x*state.dpr),y=Math.floor(p.y*state.dpr);if(x<0||y<0||x>=w||y>=h)return;const before=snapshot(l),im=l.ctx.getImageData(0,0,w,h),d=im.data,i=(y*w+x)*4,t=[d[i],d[i+1],d[i+2],d[i+3]],rgb=[parseInt(state.color.slice(1,3),16),parseInt(state.color.slice(3,5),16),parseInt(state.color.slice(5,7),16)],tol=state.tolerance*2.55;if(t[3]>250&&Math.abs(t[0]-rgb[0])+Math.abs(t[1]-rgb[1])+Math.abs(t[2]-rgb[2])<5)return;const seen=new Uint8Array(w*h),stack=[y*w+x];let guard=0;while(stack.length&&guard++<w*h){const q=stack.pop();if(q<0||q>=w*h||seen[q])continue;seen[q]=1;const j=q*4;if(Math.abs(d[j]-t[0])+Math.abs(d[j+1]-t[1])+Math.abs(d[j+2]-t[2])+Math.abs(d[j+3]-t[3])>tol*3)continue;d[j]=rgb[0];d[j+1]=rgb[1];d[j+2]=rgb[2];d[j+3]=255;const xx=q%w,yy=(q/w)|0;if(xx)stack.push(q-1);if(xx<w-1)stack.push(q+1);if(yy)stack.push(q-w);if(yy<h-1)stack.push(q+w);}l.ctx.putImageData(im,0,0);record(l,before);render();drawLayers();}
  function referencePoint(sx,sy){const img=$('referenceImage');if(!state.reference||img.hidden)return null;const r=workspace.getBoundingClientRect(),x=(sx-r.left-state.refX)/state.refScale,y=(sy-r.top-state.refY)/state.refScale;return x>=0&&y>=0&&x<img.naturalWidth&&y<img.naturalHeight?{x,y}:null;}
  function canvasPixel(sx,sy){const r=canvas.getBoundingClientRect(),x=Math.floor(((sx-r.left-state.panX)/state.zoom)*state.dpr),y=Math.floor(((sy-r.top-state.panY)/state.zoom)*state.dpr);if(x<0||y<0||x>=canvas.width||y>=canvas.height)return null;const wr=workspace.getBoundingClientRect(),localX=sx-wr.left,localY=sy-wr.top,transparent=workspace.classList.contains('transparent'),dark=transparent&&((Math.floor(localX/9)+Math.floor(localY/9))%2===0),base=dark?[220,226,229]:[255,255,255];let rgb=base;for(const l of state.layers){if(!l.visible)continue;const p=l.ctx.getImageData(x,y,1,1).data,a=p[3]/255*l.opacity;if(a)rgb=[0,1,2].map(i=>Math.round(p[i]*a+rgb[i]*(1-a)));}return rgb;}
  function sample(p){const point=referencePoint(p.sx,p.sy);if(point){try{const img=$('referenceImage'),source=document.createElement('canvas');source.width=source.height=1;const ctx=source.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,Math.floor(point.x),Math.floor(point.y),1,1,0,0,1,1);const px=ctx.getImageData(0,0,1,1).data,under=canvasPixel(p.sx,p.sy)||[255,255,255],a=px[3]/255;setColor(hex(...[0,1,2].map(i=>Math.round(px[i]*a+under[i]*(1-a)))));}catch(error){console.error('Unable to sample reference image pixels',error);notify('Cannot read reference image pixels');return;}}else{const rgb=canvasPixel(p.sx,p.sy);if(!rgb)return;setColor(hex(...rgb));}selectTool('brush');closePanels();}

  function mid(a,b){return{x:(a.x+b.x)/2,y:(a.y+b.y)/2};}function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
  function down(e){if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();if(state.tool==='eyedropper'){sample(pos(e));return;}canvas.setPointerCapture(e.pointerId);const isReference=!!referencePoint(e.clientX,e.clientY);state.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,reference:isReference});if(state.pointers.size>=2){if(state.stroke)endStroke();const a=[...state.pointers.values()],m=mid(a[0],a[1]),r=workspace.getBoundingClientRect();if(state.referenceMove&&a.every(p=>p.reference)){const d=dist(a[0],a[1]);state.referenceGesture={type:'pinch',distance:d,scale:state.refScale,anchorX:(m.x-r.left-state.refX)/state.refScale,anchorY:(m.y-r.top-state.refY)/state.refScale};state.gesture=null;}else{const cr=canvas.getBoundingClientRect();state.referenceGesture=null;state.gesture={distance:dist(a[0],a[1]),zoom:state.zoom,worldX:(m.x-cr.left-state.panX)/state.zoom,worldY:(m.y-cr.top-state.panY)/state.zoom};}return;}if(state.referenceMove&&isReference){state.referenceGesture={type:'drag',x:e.clientX,y:e.clientY,refX:state.refX,refY:state.refY};return;}startStroke(pos(e));}
  function move(e){if(!state.pointers.has(e.pointerId))return;const current=state.pointers.get(e.pointerId);state.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,reference:current.reference});if(state.referenceGesture){if(state.referenceGesture.type==='drag'){state.refX=state.referenceGesture.refX+e.clientX-state.referenceGesture.x;state.refY=state.referenceGesture.refY+e.clientY-state.referenceGesture.y;}else if(state.pointers.size>=2){const a=[...state.pointers.values()],m=mid(a[0],a[1]),r=workspace.getBoundingClientRect();state.refScale=clamp(state.referenceGesture.scale*dist(a[0],a[1])/Math.max(1,state.referenceGesture.distance),.02,16);state.refX=m.x-r.left-state.referenceGesture.anchorX*state.refScale;state.refY=m.y-r.top-state.referenceGesture.anchorY*state.refScale;}positionReference();return;}if(state.pointers.size>=2){if(state.stroke)state.stroke=null;const a=[...state.pointers.values()],m=mid(a[0],a[1]),r=canvas.getBoundingClientRect();if(!state.gesture){state.gesture={distance:dist(a[0],a[1]),zoom:state.zoom,worldX:(m.x-r.left-state.panX)/state.zoom,worldY:(m.y-r.top-state.panY)/state.zoom};return;}state.zoom=clamp(state.gesture.zoom*dist(a[0],a[1])/Math.max(1,state.gesture.distance),.1,50);state.panX=m.x-r.left-state.gesture.worldX*state.zoom;state.panY=m.y-r.top-state.gesture.worldY*state.zoom;render();return;}if(!state.gesture&&state.stroke)moveStroke(pos(e));}
  function up(e){state.pointers.delete(e.pointerId);if(state.pointers.size<2)state.gesture=null;if(state.pointers.size<2)state.referenceGesture=null;if(!state.pointers.size)endStroke();}
  canvas.addEventListener('pointerdown',down,{passive:false});canvas.addEventListener('pointermove',move,{passive:false});canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',()=>{state.pointers.clear();state.gesture=null;state.referenceGesture=null;endStroke();});

  function drawLayers(){const list=$('layerList');if(!list)return;list.replaceChildren();state.layers.forEach((l,i)=>{const row=document.createElement('div');row.className='layer-item'+(i===state.active?' active':'');const thumb=document.createElement('canvas');thumb.className='layer-thumb';thumb.width=72;thumb.height=60;thumb.getContext('2d').drawImage(l.canvas,0,0,72,60);const eye=document.createElement('button');eye.textContent=l.visible?'◉':'○';eye.onclick=()=>{l.visible=!l.visible;render();drawLayers();};const name=document.createElement('input');name.className='layer-name';name.value=l.name;name.onchange=()=>{l.name=name.value.trim()||`Layer ${i+1}`;render();drawLayers();};const opacity=document.createElement('input');opacity.type='range';opacity.min='0';opacity.max='100';opacity.value=Math.round(l.opacity*100);opacity.className='layer-opacity';opacity.oninput=()=>{l.opacity=Number(opacity.value)/100;render();};const select=document.createElement('button');select.textContent='●';select.onclick=()=>{state.active=i;render();drawLayers();};const up=document.createElement('button');up.textContent='↑';up.disabled=i===state.layers.length-1;up.onclick=()=>reorder(i,1);const dn=document.createElement('button');dn.textContent='↓';dn.disabled=i===0;dn.onclick=()=>reorder(i,-1);const del=document.createElement('button');del.textContent='×';del.onclick=()=>deleteLayer(i);row.append(thumb,eye,name,opacity,select,up,dn,del);list.append(row);});}
  function reorder(i,d){const j=i+d;if(j<0||j>=state.layers.length)return;[state.layers[i],state.layers[j]]=[state.layers[j],state.layers[i]];state.active=j;render();drawLayers();}
  function deleteLayer(i){if(state.layers.length===1){notify('At least one layer is required');return;}state.layers.splice(i,1);state.active=clamp(state.active-(i<state.active?1:0),0,state.layers.length-1);state.undo=state.undo.filter(a=>state.layers.some(l=>l.id===a.id));state.redo=state.redo.filter(a=>state.layers.some(l=>l.id===a.id));render();drawLayers();updateHistory();}
  $('addLayer').onclick=()=>{const l=createLayer(`Layer ${state.layers.length+1}`);state.layers.splice(state.active+1,0,l);state.active++;render();drawLayers();};
  $('clearButton').onclick=()=>{if(!confirm('Clear all visible artwork?'))return;for(const l of state.layers){if(!l.visible)continue;const before=snapshot(l);l.ctx.setTransform(1,0,0,1,0,0);l.ctx.clearRect(0,0,l.canvas.width,l.canvas.height);l.ctx.setTransform(state.dpr,0,0,state.dpr,0,0);record(l,before);}render();drawLayers();};
  $('gridToggle').onchange=()=>{state.grid=$('gridToggle').checked;render();};$('transparentToggle').onchange=()=>workspace.classList.toggle('transparent',$('transparentToggle').checked);$('gridSpacing').oninput=()=>{state.gridSpacing=Number($('gridSpacing').value);$('gridSpacingOutput').value=state.gridSpacing+' px';render();};

  $('imageUpload').onchange=e=>{const file=e.target.files?.[0];if(!file)return;const url=URL.createObjectURL(file),img=$('referenceImage'),old=state.reference;img.onload=()=>{if(old)URL.revokeObjectURL(old);state.reference=url;img.hidden=false;state.refW=img.naturalWidth;state.refH=img.naturalHeight;const bounds=workspace.getBoundingClientRect();state.refInitialScale=Math.min(1,bounds.width*.55/state.refW,bounds.height*.55/state.refH);state.refScale=state.refInitialScale;state.refX=24;state.refY=24;img.style.width=state.refW+'px';img.style.height=state.refH+'px';$('referenceResize').hidden=false;$('toggleReference').textContent='Hide image';positionReference();togglePanel('referencePanel');};img.onerror=()=>{URL.revokeObjectURL(url);if(old&&state.reference===old){img.src=old;}else{img.removeAttribute('src');img.hidden=true;$('referenceResize').hidden=true;}notify('Could not load this image');};img.src=url;e.target.value='';};
  function positionReference(){const img=$('referenceImage');if(!state.reference||img.hidden)return;img.style.transform=`translate(${state.refX}px,${state.refY}px) scale(${state.refScale})`;$('referenceResize').style.left=(state.refX+state.refW*state.refScale-15)+'px';$('referenceResize').style.top=(state.refY+state.refH*state.refScale-15)+'px';}
  function fitReference(){if(!state.reference)return;const bounds=workspace.getBoundingClientRect();state.refScale=Math.min(bounds.width*.85/state.refW,bounds.height*.85/state.refH);state.refX=(bounds.width-state.refW*state.refScale)/2;state.refY=(bounds.height-state.refH*state.refScale)/2;positionReference();}
  function resetReference(){if(!state.reference)return;state.refScale=state.refInitialScale;state.refX=24;state.refY=24;positionReference();}
  function zoomReference(factor){if(!state.reference)return;const centerX=state.refX+state.refW*state.refScale/2,centerY=state.refY+state.refH*state.refScale/2;state.refScale=clamp(state.refScale*factor,.02,16);state.refX=centerX-state.refW*state.refScale/2;state.refY=centerY-state.refH*state.refScale/2;positionReference();}
  $('referenceMove').onclick=()=>{state.referenceMove=!state.referenceMove;$('referenceMove').textContent=state.referenceMove?'Move: on':'Move: off';$('referenceMove').classList.toggle('active',state.referenceMove);};
  $('referenceZoomOut').onclick=()=>zoomReference(.8);$('referenceZoomIn').onclick=()=>zoomReference(1.25);$('referenceFit').onclick=fitReference;$('referenceReset').onclick=resetReference;
  $('toggleReference').onclick=()=>{const img=$('referenceImage');img.hidden=!img.hidden;$('referenceResize').hidden=img.hidden;$('toggleReference').textContent=img.hidden?'Show image':'Hide image';};
  $('removeReference').onclick=()=>{if(state.reference)URL.revokeObjectURL(state.reference);state.reference=null;state.referenceMove=false;$('referenceMove').textContent='Move: off';$('referenceMove').classList.remove('active');$('referenceImage').removeAttribute('src');$('referenceImage').hidden=true;$('referenceResize').hidden=true;closePanels();};
  let resizeRef=null;$('referenceResize').onpointerdown=e=>{e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);resizeRef={x:e.clientX,y:e.clientY,scale:state.refScale};};$('referenceResize').onpointermove=e=>{if(!resizeRef)return;const dx=e.clientX-resizeRef.x,dy=e.clientY-resizeRef.y;state.refScale=clamp(resizeRef.scale+(dx/state.refW+dy/state.refH)/2,.02,16);positionReference();};$('referenceResize').onpointerup=$('referenceResize').onpointercancel=()=>resizeRef=null;

  $('exportButton').onclick=()=>{const out=document.createElement('canvas');out.width=canvas.width;out.height=canvas.height;const c=out.getContext('2d');for(const l of state.layers){if(l.visible){c.globalAlpha=l.opacity;c.drawImage(l.canvas,0,0);}}c.globalAlpha=1;const a=document.createElement('a');a.download=`artist-studio-${Date.now()}.png`;a.href=out.toDataURL('image/png');a.click();};
  $('backButton').onclick=()=>{if(history.length>1)window.history.back();else notify('Artist Studio');};$('fullscreenButton').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch(_){notify('Fullscreen is unavailable here');}};
  $('fitButton')?.addEventListener('click',()=>{state.zoom=1;state.panX=state.panY=0;render();});
  window.addEventListener('resize',()=>{sizeCanvas();positionColor();});if(window.visualViewport)window.visualViewport.addEventListener('resize',()=>{sizeCanvas();positionColor();});
  setColor('#28c9e8',false);sizeCanvas();updateHistory();

  const maxDocumentSize=4096, customPaletteKey='artist-studio-color-sets';
  let customColorSets=[];
  try{customColorSets=JSON.parse(localStorage.getItem(customPaletteKey)||'[]');if(!Array.isArray(customColorSets))customColorSets=[];}catch(error){console.warn('Could not load saved colour sets',error);}
  let activeColorSet='Main', refGesture=null, resizeGesture=null, shapeKinds=['Rectangle','Ellipse','Line'];

  function createLayer(name){
    const c=document.createElement('canvas');c.width=state.docW;c.height=state.docH;
    const ctx=c.getContext('2d',{alpha:true,willReadFrequently:true});
    return{id:++nextLayerId,name,canvas:c,ctx,visible:true,opacity:1};
  }
  function documentScale(){return state.fit*state.zoom;}
  function centerOffsetX(){return(state.w-state.docW*state.fit)/2;}
  function centerOffsetY(){return(state.h-state.docH*state.fit)/2;}
  function sizeCanvas(){
    const r=workspace.getBoundingClientRect();if(!r.width||!r.height)return;
    state.w=r.width;state.h=r.height;state.dpr=clamp(window.devicePixelRatio||1,1,3);
    canvas.width=Math.max(1,Math.round(state.w*state.dpr));canvas.height=Math.max(1,Math.round(state.h*state.dpr));
    state.fit=Math.min(state.w/state.docW,state.h/state.docH);
    if(!state.layers.length){state.zoom=5;state.panX=-(state.docW*state.fit*(state.zoom-1))/2;state.panY=-(state.docH*state.fit*(state.zoom-1))/2;state.layers=[createLayer('Layer 1')];}
    render();drawLayers();updateFrameStatus();
  }
  function render(){
    if(!canvas.width)return;
    view.setTransform(1,0,0,1,0,0);view.clearRect(0,0,canvas.width,canvas.height);
    const scale=documentScale(),ox=centerOffsetX()+state.panX,oy=centerOffsetY()+state.panY;
    view.setTransform(state.dpr*scale,0,0,state.dpr*scale,state.dpr*ox,state.dpr*oy);
    view.save();view.beginPath();view.rect(0,0,state.docW,state.docH);view.clip();
    if(!$('transparentToggle').checked){view.fillStyle='#fff';view.fillRect(0,0,state.docW,state.docH);}
    else{const tile=24;for(let y=0;y<state.docH;y+=tile)for(let x=0;x<state.docW;x+=tile){view.fillStyle=((Math.floor(x/tile)+Math.floor(y/tile))%2)?'#e5e9eb':'#fff';view.fillRect(x,y,tile,tile);}}
    for(const l of state.layers){if(l.visible){view.globalAlpha=l.opacity;view.drawImage(l.canvas,0,0);}}
    view.globalAlpha=1;
    if(state.grid)paintGrid();
    view.restore();view.setTransform(state.dpr,0,0,state.dpr,0,0);view.strokeStyle='rgba(25,42,50,.5)';view.lineWidth=1/state.dpr;view.strokeRect(ox,oy,state.docW*scale,state.docH*scale);
    $('zoomIndicator').textContent=Math.round(state.zoom*100)+'%';
    const active=state.layers[state.active];$('layerStatus').textContent=active?active.name:'No layer';
    $('canvasBadge').textContent=`${state.docW} × ${state.docH} px`;
    positionReference();
  }
  function paintGrid(){
    const s=state.gridSpacing;view.save();view.strokeStyle='rgba(16,150,180,.2)';view.lineWidth=1/documentScale();view.beginPath();
    for(let x=0;x<=state.docW;x+=s){view.moveTo(x,0);view.lineTo(x,state.docH);}
    for(let y=0;y<=state.docH;y+=s){view.moveTo(0,y);view.lineTo(state.docW,y);}
    view.stroke();view.restore();
  }
  function pos(e){
    const r=workspace.getBoundingClientRect(),scale=documentScale(),ox=centerOffsetX()+state.panX,oy=centerOffsetY()+state.panY;
    return{x:(e.clientX-r.left-ox)/scale,y:(e.clientY-r.top-oy)/scale,sx:e.clientX,sy:e.clientY,pressure:e.pointerType==='pen'&&e.pressure>0?e.pressure:.5};
  }
  function snapshot(layer){return layer.ctx.getImageData(0,0,state.docW,state.docH);}
  function makePixelAction(layer,before,label='Stroke'){
    const after=snapshot(layer),width=state.docW,height=state.docH;let left=width,top=height,right=-1,bottom=-1;
    for(let y=0;y<height;y++){let offset=y*width*4;for(let x=0;x<width;x++){const i=offset+x*4;if(before.data[i]!==after.data[i]||before.data[i+1]!==after.data[i+1]||before.data[i+2]!==after.data[i+2]||before.data[i+3]!==after.data[i+3]){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}}
    if(right<left||bottom<top)return null;
    const patch=(source)=>{const w=right-left+1,h=bottom-top+1,out=new ImageData(w,h);for(let y=0;y<h;y++){const start=((top+y)*width+left)*4;out.data.set(source.data.subarray(start,start+w*4),y*w*4);}return out;};
    return{type:'pixel',id:layer.id,x:left,y:top,before:patch(before),after:patch(after),label};
  }
  function record(layer,before,label='Stroke'){
    const action=makePixelAction(layer,before,label);if(!action)return;state.undo.push(action);
    if(state.undo.length>30)state.undo.shift();state.redo.length=0;updateHistory();
  }
  function captureStructure(){return{layers:state.layers.map(layer=>({layer,name:layer.name,visible:layer.visible,opacity:layer.opacity})),active:state.active};}
  function pushStructure(label,before){state.undo.push({type:'structure',before,after:captureStructure(),label});if(state.undo.length>30)state.undo.shift();state.redo.length=0;updateHistory();}
  function captureFrame(){return{w:state.docW,h:state.docH,layers:state.layers.map(layer=>({layer,canvas:layer.canvas,ctx:layer.ctx}))};}
  function restoreAction(action,key){
    if(action.type==='structure'){const structure=action[key];state.layers=structure.layers.map(item=>{item.layer.name=item.name;item.layer.visible=item.visible;item.layer.opacity=item.opacity;return item.layer;});state.active=clamp(structure.active,0,state.layers.length-1);}
    else if(action.type==='frame'){const frame=action[key];state.docW=frame.w;state.docH=frame.h;frame.layers.forEach(item=>{item.layer.canvas=item.canvas;item.layer.ctx=item.ctx;});state.layers=frame.layers.map(item=>item.layer);state.active=clamp(state.active,0,state.layers.length-1);sizeCanvas();return;}
    else if(action.type==='multi-pixel'){for(const item of action.items){const layer=state.layers.find(candidate=>candidate.id===item.id);if(layer)layer.ctx.putImageData(item[key],item.x,item.y);}}
    else{const layer=state.layers.find(item=>item.id===action.id);if(!layer)return;layer.ctx.putImageData(action[key],action.x,action.y);}
    render();drawLayers();updateHistory();
  }
  function updateHistory(){
    $('undoButton').disabled=!state.undo.length;$('redoButton').disabled=!state.redo.length;
    const list=$('historyList');if(list){list.replaceChildren();[...state.undo].reverse().slice(0,12).forEach((item,index)=>{const row=document.createElement('button');row.className='history-entry';row.textContent=`${state.undo.length-index}. ${item.label||'Stroke'}`;row.disabled=index!==0;row.onclick=undo;list.appendChild(row);});}
  }
  function undo(){if(!state.undo.length)return;const action=state.undo.pop();state.redo.push(action);restoreAction(action,'before');updateHistory();}
  function redo(){if(!state.redo.length)return;const action=state.redo.pop();state.undo.push(action);restoreAction(action,'after');updateHistory();}
  function selectTool(name){
    state.tool=name;document.querySelectorAll('.tool-button').forEach(button=>button.classList.remove('selected'));
    const ids={brush:'brushButton',eraser:'eraserButton',fill:'fillButton',eyedropper:'eyedropperButton',shape:'moreButton'};
    if(ids[name])$(ids[name]).classList.add('selected');
  }
  function rgba(color,alpha){const n=parseInt(color.slice(1),16);return`rgba(${n>>16},${n>>8&255},${n&255},${alpha})`;}
  function randomAt(x,y,n){const q=Math.sin((state.stroke?.seed||1)+n*78.233+x*12.9898+y*4.1414)*43758.5453;return q-Math.floor(q);}
  function startStroke(p){
    const layer=state.layers[state.active];if(!layer||p.x<0||p.y<0||p.x>=state.docW||p.y>=state.docH)return;
    if(state.tool==='eyedropper'){sample(p);return;}
    if(state.tool==='fill'){fill(layer,p);return;}
    if(state.tool==='eraser'&&state.eraser==='Magic Eraser'){const before=snapshot(layer);magicErase(layer,p);record(layer,before,'Magic erase');render();drawLayers();return;}
    if(state.tool==='shape'){state.stroke={layer,before:snapshot(layer),last:p,start:p,seed:Math.random()*1e6};return;}
    state.stroke={layer,before:snapshot(layer),last:p,seed:Math.random()*1e6};
    stamp(layer,p.x,p.y,state.size,state.brush,0,0);
  }
  function stampLine(layer,a,b){
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),brush=state.tool==='eraser'?state.eraser:state.brush;
    const count=Math.max(1,Math.ceil(d/Math.max(.7,state.size*.1)));
    for(let i=1;i<=count;i++){const t=i/count;stamp(layer,a.x+dx*t,a.y+dy*t,state.size*(.65+clamp(b.pressure,.05,1)*.7),brush,dx/count,dy/count);}
  }
  function stamp(layer,x,y,size,name,dx=0,dy=0){
    const c=layer.ctx,alpha=state.opacity*state.colorOpacity,color=state.color,r=Math.max(.35,size*.5);c.save();
    if(state.tool==='eraser'){
      c.globalCompositeOperation='destination-out';c.globalAlpha=state.opacity;
      if(name==='Block Eraser'||name==='Hard Eraser')c.fillRect(x-size/2,y-size/2,size,size);
      else if(name==='Pixel Eraser'){const step=Math.max(2,Math.round(size/5));c.fillRect(Math.floor(x/step)*step,Math.floor(y/step)*step,step,step);}
      else if(name==='Soft Eraser'||name==='Shade Eraser'){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba('#000000',name==='Shade Eraser'?.32:1));g.addColorStop(1,rgba('#000000',0));c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
      else if(name==='Brush Eraser'){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.7,'rgba(0,0,0,.8)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.ellipse(x,y,r*1.1,r*.7,Math.atan2(dy,dx),0,Math.PI*2);c.fill();}
      else if(name==='Noise Eraser'){for(let i=0;i<30;i++){c.globalAlpha=state.opacity*(.2+randomAt(x,y,i)*.7);c.fillRect(x+(randomAt(x,y,i+33)-.5)*size,y+(randomAt(x,y,i+66)-.5)*size,Math.max(1,size*.035),Math.max(1,size*.035));}}
      else{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
      c.restore();return;
    }
    if(name==='Smudge Brush'){smudge(layer,x,y,size,dx,dy);c.restore();return;}
    if(name==='Pen'||name==='Ink Brush'){
      c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,r*(name==='Ink Brush'?1.05:.56),0,Math.PI*2);c.fill();
      if(Math.hypot(dx,dy)){c.strokeStyle=color;c.lineWidth=r*(name==='Ink Brush'?2:.9);c.lineCap='round';c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x,y);c.stroke();}
    }else if(name==='Soft Brush'){
      const g=c.createRadialGradient(x,y,0,x,y,r*1.6);g.addColorStop(0,rgba(color,alpha));g.addColorStop(.55,rgba(color,alpha*.65));g.addColorStop(1,rgba(color,0));c.fillStyle=g;c.beginPath();c.arc(x,y,r*1.6,0,Math.PI*2);c.fill();
    }else if(name==='Airbrush'){
      c.fillStyle=color;for(let i=0;i<30;i++){const angle=randomAt(x,y,i)*Math.PI*2,dist=Math.sqrt(randomAt(x,y,i+35))*r*1.5;c.globalAlpha=alpha*(.08+randomAt(x,y,i+70)*.18);c.beginPath();c.arc(x+Math.cos(angle)*dist,y+Math.sin(angle)*dist,Math.max(.7,size*.045),0,Math.PI*2);c.fill();}
    }else if(name==='Watercolor'){
      c.globalCompositeOperation='multiply';c.fillStyle=color;for(let i=0;i<3;i++){c.globalAlpha=alpha*.12;c.beginPath();c.ellipse(x+(randomAt(x,y,i)-.5)*size*.2,y+(randomAt(x,y,i+3)-.5)*size*.2,size*.48*(.8+randomAt(x,y,i+6)*.3),size*.38*(.8+randomAt(x,y,i+9)*.3),randomAt(x,y,i+12)*Math.PI,0,Math.PI*2);c.fill();}
    }else if(name==='Marker'){
      c.globalAlpha=alpha*.32;c.strokeStyle=color;c.lineCap='square';c.lineWidth=size*.8;c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x,y);c.stroke();
    }else if(name==='Oil Brush'){
      c.strokeStyle=color;c.lineCap='round';for(let i=-4;i<=4;i++){c.globalAlpha=alpha*(.35+randomAt(x,y,i+10)*.45);c.lineWidth=Math.max(.7,size*(.055+randomAt(x,y,i+30)*.11));const offset=i*size*.07;c.beginPath();c.moveTo(x-dx+offset-dy*.04,y-dy-offset+dx*.04);c.lineTo(x+offset,y);c.stroke();}
    }else if(name==='Dry Brush'){
      c.strokeStyle=color;c.lineCap='square';for(let i=0;i<12;i++){if(randomAt(x,y,i)>.64)continue;c.globalAlpha=alpha*(.22+randomAt(x,y,i+12)*.55);c.lineWidth=Math.max(.5,size*(.025+randomAt(x,y,i+24)*.08));const offset=(randomAt(x,y,i+36)-.5)*size*.85;c.beginPath();c.moveTo(x-dx+offset,y-dy+offset);c.lineTo(x+offset,y+offset);c.stroke();}
    }else if(name==='Feather Brush'){
      c.strokeStyle=color;c.lineCap='round';c.globalAlpha=alpha*.7;c.lineWidth=Math.max(.5,size*.035);c.beginPath();c.moveTo(x-dx,y-dy);c.lineTo(x,y);c.stroke();
      for(let i=0;i<7;i++){const side=i%2?1:-1,offset=(i+1)*size*.06;c.globalAlpha=alpha*.35;c.beginPath();c.moveTo(x-dx*.5+offset*side,y-dy*.5-offset*side);c.lineTo(x+offset*side*1.5,y-offset*side*1.5);c.stroke();}
    }else if(name==='Pencil'||name==='Charcoal'||name==='Pastel Brush'){
      c.fillStyle=color;const amount=name==='Charcoal'?35:name==='Pastel Brush'?24:16;
      for(let i=0;i<amount;i++){c.globalAlpha=alpha*(name==='Pencil'?.22:name==='Pastel Brush'?.32:.12+randomAt(x,y,i+20)*.4);const gx=x+(randomAt(x,y,i+40)-.5)*size*.95,gy=y+(randomAt(x,y,i+60)-.5)*size*.95,dot=name==='Pencil'?size*.1:Math.max(.4,size*(.015+randomAt(x,y,i+80)*.06));c.beginPath();c.arc(gx,gy,dot,0,Math.PI*2);c.fill();}
    }else if(name==='Glyph Brush'){
      c.globalAlpha=alpha;c.fillStyle=color;c.font=`${Math.max(8,size*.7)}px serif`;c.textAlign='center';c.textBaseline='middle';c.fillText('✦',x,y);
    }else if(name==='Particle Brush'){
      c.fillStyle=color;for(let i=0;i<12;i++){const angle=randomAt(x,y,i)*Math.PI*2,dist=Math.sqrt(randomAt(x,y,i+12))*size*.9;c.globalAlpha=alpha*(.35+randomAt(x,y,i+24)*.6);c.beginPath();c.arc(x+Math.cos(angle)*dist,y+Math.sin(angle)*dist,Math.max(.5,size*.035),0,Math.PI*2);c.fill();}
    }else{
      c.globalAlpha=alpha;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  function smudge(layer,x,y,size,dx,dy){
    if(!dx&&!dy)return;const r=clamp(size*.45,2,80),sx=clamp(Math.floor(x-r),0,state.docW-1),sy=clamp(Math.floor(y-r),0,state.docH-1),w=Math.max(1,Math.min(Math.ceil(r*2),state.docW-sx)),h=Math.max(1,Math.min(Math.ceil(r*2),state.docH-sy));
    const patch=document.createElement('canvas');patch.width=w;patch.height=h;patch.getContext('2d').drawImage(layer.canvas,sx,sy,w,h,0,0,w,h);
    const c=layer.ctx;c.globalAlpha=state.opacity;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();c.drawImage(patch,sx+dx*.45,sy+dy*.45,w,h);
  }
  function fill(layer,p){
    const x=Math.floor(p.x),y=Math.floor(p.y),w=state.docW,h=state.docH;if(x<0||y<0||x>=w||y>=h)return;
    const before=snapshot(layer),im=layer.ctx.getImageData(0,0,w,h),d=im.data,start=(y*w+x)*4,target=[d[start],d[start+1],d[start+2],d[start+3]];
    const color=[parseInt(state.color.slice(1,3),16),parseInt(state.color.slice(3,5),16),parseInt(state.color.slice(5,7),16)],tolerance=state.tolerance*2.55+(state.closeGaps?20:0),alpha=Math.round(state.colorOpacity*255);
    if(target[3]===alpha&&target[0]===color[0]&&target[1]===color[1]&&target[2]===color[2])return;
    let wall=null;
    if(state.closeGaps){
      wall=new Uint8Array(w*h);
      for(let q=0;q<w*h;q++){const i=q*4;if(Math.abs(d[i]-target[0])+Math.abs(d[i+1]-target[1])+Math.abs(d[i+2]-target[2])+Math.abs(d[i+3]-target[3])>tolerance*3.2)wall[q]=1;}
      const edges=wall.slice();for(let q=0;q<w*h;q++)if(edges[q]){const xx=q%w,yy=Math.floor(q/w);if(xx)wall[q-1]=1;if(xx<w-1)wall[q+1]=1;if(yy)wall[q-w]=1;if(yy<h-1)wall[q+w]=1;}
    }
    const visited=new Uint8Array(w*h),stack=[y*w+x];visited[y*w+x]=1;let processed=0;
    while(stack.length&&processed<w*h){const q=stack.pop();processed++;if(wall?.[q])continue;const i=q*4;
      const delta=Math.abs(d[i]-target[0])+Math.abs(d[i+1]-target[1])+Math.abs(d[i+2]-target[2])+Math.abs(d[i+3]-target[3]);
      if(delta>tolerance*3.2)continue;
      d[i]=color[0];d[i+1]=color[1];d[i+2]=color[2];d[i+3]=alpha;
      const xx=q%w,yy=Math.floor(q/w);for(const n of [xx?q-1:-1,xx<w-1?q+1:-1,yy?q-w:-1,yy<h-1?q+w:-1])if(n>=0&&!visited[n]){visited[n]=1;stack.push(n);}
    }
    layer.ctx.putImageData(im,0,0);record(layer,before,'Fill');render();drawLayers();
  }
  function magicErase(layer,p){
    const x=Math.floor(p.x),y=Math.floor(p.y),im=layer.ctx.getImageData(0,0,state.docW,state.docH),d=im.data,w=state.docW,h=state.docH,i=(y*w+x)*4,target=[d[i],d[i+1],d[i+2],d[i+3]];
    if(!target[3])return;const stack=[y*w+x],seen=new Uint8Array(w*h),tolerance=state.tolerance*2.55+12;let count=0;
    while(stack.length&&count++<w*h){const q=stack.pop();if(q<0||q>=w*h||seen[q])continue;seen[q]=1;const p=q*4;if(Math.abs(d[p]-target[0])+Math.abs(d[p+1]-target[1])+Math.abs(d[p+2]-target[2])>tolerance*3)continue;d[p+3]=0;const xx=q%w,yy=(q/w)|0;if(xx)stack.push(q-1);if(xx<w-1)stack.push(q+1);if(yy)stack.push(q-w);if(yy<h-1)stack.push(q+w);}
    layer.ctx.putImageData(im,0,0);
  }
  function moveStroke(p){
    if(!state.stroke)return;
    if(state.tool==='shape'){state.stroke.last=p;render();const scale=documentScale(),ox=centerOffsetX()+state.panX,oy=centerOffsetY()+state.panY;view.save();view.setTransform(state.dpr*scale,0,0,state.dpr*scale,state.dpr*ox,state.dpr*oy);view.strokeStyle=state.color;view.lineWidth=state.size;view.setLineDash([6/scale,4/scale]);drawShape(view,state.stroke.start,p);view.restore();return;}
    const amount=state.smoothing*.65,from=state.stroke.last,smoothed={...p,x:from.x+(p.x-from.x)*(1-amount),y:from.y+(p.y-from.y)*(1-amount)};stampLine(state.stroke.layer,from,smoothed);state.stroke.last=smoothed;render();
  }
  function drawShape(ctx,a,b){const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(a.x-b.x),h=Math.abs(a.y-b.y);ctx.beginPath();if(state.shapeKind==='Ellipse')ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);else if(state.shapeKind==='Line'){ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}else ctx.rect(x,y,w,h);ctx.stroke();}
  function endStroke(){
    if(!state.stroke)return;const s=state.stroke;state.stroke=null;
    if(state.tool==='shape'){s.layer.ctx.save();s.layer.ctx.strokeStyle=state.color;s.layer.ctx.globalAlpha=state.opacity*state.colorOpacity;s.layer.ctx.lineWidth=state.size;s.layer.ctx.lineCap='round';drawShape(s.layer.ctx,s.start,s.last);s.layer.ctx.restore();record(s.layer,s.before,state.shapeKind);render();drawLayers();return;}
    record(s.layer,s.before,state.tool==='eraser'?state.eraser:state.brush);render();drawLayers();
  }
  function down(e){
    if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();
    if(state.tool==='eyedropper'){sample(pos(e));return;}
    canvas.setPointerCapture(e.pointerId);state.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(state.pointers.size>=2){if(state.stroke){state.stroke.layer.ctx.putImageData(state.stroke.before,0,0);state.stroke=null;render();}const points=[...state.pointers.values()],m=mid(points[0],points[1]),r=workspace.getBoundingClientRect();state.gesture={distance:dist(points[0],points[1]),zoom:state.zoom,worldX:(m.x-r.left-centerOffsetX()-state.panX)/documentScale(),worldY:(m.y-r.top-centerOffsetY()-state.panY)/documentScale()};return;}
    startStroke(pos(e));
  }
  function move(e){
    if(!state.pointers.has(e.pointerId))return;state.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(state.pointers.size>=2){const points=[...state.pointers.values()],m=mid(points[0],points[1]),r=workspace.getBoundingClientRect();if(!state.gesture){state.gesture={distance:dist(points[0],points[1]),zoom:state.zoom,worldX:(m.x-r.left-centerOffsetX()-state.panX)/documentScale(),worldY:(m.y-r.top-centerOffsetY()-state.panY)/documentScale()};return;}state.zoom=clamp(state.gesture.zoom*dist(points[0],points[1])/Math.max(1,state.gesture.distance),.1,50);state.panX=m.x-r.left-centerOffsetX()-state.gesture.worldX*documentScale();state.panY=m.y-r.top-centerOffsetY()-state.gesture.worldY*documentScale();render();return;}
    if(state.stroke)moveStroke(pos(e));
  }
  function up(e){if(state.stroke&&state.pointers.size===1&&state.tool!=='shape'){const p=pos(e),last=state.stroke.last;if(dist(last,p)>.15){stampLine(state.stroke.layer,last,p);state.stroke.last=p;}}state.pointers.delete(e.pointerId);if(state.pointers.size<2)state.gesture=null;if(!state.pointers.size)endStroke();}
  function setColor(value,remember=true){
    if(!/^#[\da-f]{6}$/i.test(value))return;const c=value.toLowerCase();if(c!==state.color)state.previous=state.color;state.color=c;
    const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));[state.hue,state.sat,state.val]=rgbHsv(r,g,b);
    $('currentColor').style.background=c;$('currentColor').style.setProperty('--active-color',rgba(c,state.colorOpacity));$('previewChip').style.backgroundColor=rgba(c,state.colorOpacity);$('previewChip').style.setProperty('--preview-color',rgba(c,state.colorOpacity));$('previousChip').style.background=state.previous;$('hexInput').value=c.toUpperCase();$('redInput').value=r;$('greenInput').value=g;$('blueInput').value=b;$('hueSlider').value=Math.round(state.hue);
    $('colorOpacity').value=Math.round(state.colorOpacity*100);$('colorOpacityOutput').value=Math.round(state.colorOpacity*100)+'%';positionColor();
    if(remember){state.recent=[c,...state.recent.filter(item=>item!==c)].slice(0,8);drawRecent();drawColorSets();}
  }
  function positionColor(){$('svSquare').style.backgroundColor=`hsl(${state.hue},100%,50%)`;$('svSquare').style.backgroundImage='linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent)';$('svKnob').style.left=state.sat*100+'%';$('svKnob').style.top=(1-state.val)*100+'%';}
  function updateHSV(){const [r,g,b]=hsvRgb(state.hue,state.sat,state.val);setColor(hex(r,g,b));}
  function referencePoint(sx,sy){
    if(!state.reference||$('referenceWindow').hidden)return null;const rect=$('referenceViewport').getBoundingClientRect(),x=(sx-rect.left-state.refOffsetX)/state.refScale,y=(sy-rect.top-state.refOffsetY)/state.refScale,img=$('referenceImage');
    return x>=0&&y>=0&&x<img.naturalWidth&&y<img.naturalHeight?{x,y}:null;
  }
  function canvasPixel(sx,sy){
    const r=workspace.getBoundingClientRect(),scale=documentScale(),x=Math.floor((sx-r.left-centerOffsetX()-state.panX)/scale),y=Math.floor((sy-r.top-centerOffsetY()-state.panY)/scale);
    if(x<0||y<0||x>=state.docW||y>=state.docH)return null;let rgb=[255,255,255];
    if($('transparentToggle').checked)rgb=((Math.floor(x/24)+Math.floor(y/24))%2)?[229,233,235]:[255,255,255];
    for(const layer of state.layers){if(!layer.visible)continue;const px=layer.ctx.getImageData(x,y,1,1).data,a=px[3]/255*layer.opacity;if(a)rgb=[0,1,2].map(i=>Math.round(px[i]*a+rgb[i]*(1-a)));}
    return rgb;
  }
  function sample(p){
    const point=referencePoint(p.sx,p.sy);
    if(point){try{const img=$('referenceImage'),source=document.createElement('canvas');source.width=source.height=1;const ctx=source.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,Math.floor(point.x),Math.floor(point.y),1,1,0,0,1,1);const px=ctx.getImageData(0,0,1,1).data;state.colorOpacity=px[3]/255;setColor(hex(px[0],px[1],px[2]));}
      catch(error){console.error('Unable to sample reference image pixels',error);notify('Cannot read reference image pixels');return;}}
    else{const rgb=canvasPixel(p.sx,p.sy);if(!rgb)return;state.colorOpacity=1;setColor(hex(...rgb));}
    selectTool('brush');closePanels();
  }
  function positionReference(){
    if(!$('referenceWindow'))return;const win=$('referenceWindow');if(!state.reference||win.hidden)return;
    win.style.left=state.refX+'px';win.style.top=state.refY+'px';win.style.width=state.refW+'px';win.style.height=state.refH+'px';
    const img=$('referenceImage');img.style.width=img.naturalWidth+'px';img.style.height=img.naturalHeight+'px';img.style.transform=`translate(${state.refOffsetX}px,${state.refOffsetY}px) scale(${state.refScale})`;
    $('referenceZoomLabel').textContent=Math.round(state.refScale/state.refInitialScale*100)+'%';
    $('referenceMoveToggle').classList.toggle('active',state.referenceMode==='window');$('referenceImageMode').classList.toggle('active',state.referenceMode==='image');
    $('referenceMoveToggle').textContent=state.referenceMode==='window'?'Moving':'Move';$('referenceImageMode').textContent=state.referenceMode==='image'?'Panning':'Image';
  }
  function fitReference(){
    if(!state.reference)return;const viewport=$('referenceViewport'),w=viewport.clientWidth,h=viewport.clientHeight,img=$('referenceImage');
    state.refScale=Math.min(w/img.naturalWidth,h/img.naturalHeight);state.refInitialScale=state.refScale;
    state.refOffsetX=(w-img.naturalWidth*state.refScale)/2;state.refOffsetY=(h-img.naturalHeight*state.refScale)/2;positionReference();
  }
  function resetReference(){fitReference();}
  function zoomReference(factor){
    if(!state.reference)return;const viewport=$('referenceViewport'),cx=viewport.clientWidth/2,cy=viewport.clientHeight/2,ix=(cx-state.refOffsetX)/state.refScale,iy=(cy-state.refOffsetY)/state.refScale;
    state.refScale=clamp(state.refScale*factor,state.refInitialScale*.1,state.refInitialScale*50);state.refOffsetX=cx-ix*state.refScale;state.refOffsetY=cy-iy*state.refScale;positionReference();
  }
  function updateFrameStatus(){$('frameWidth').value=state.docW;$('frameHeight').value=state.docH;$('frameStatus').textContent=`${state.docW} × ${state.docH} px`;}
  function resizeDocument(width,height){
    const w=clamp(Math.round(Number(width)||state.docW),16,maxDocumentSize),h=clamp(Math.round(Number(height)||state.docH),16,maxDocumentSize);if(w===state.docW&&h===state.docH)return;
    const before=captureFrame(),oldW=state.docW,oldH=state.docH;state.docW=w;state.docH=h;
    for(const layer of state.layers){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{alpha:true,willReadFrequently:true});ctx.drawImage(layer.canvas,Math.round((w-oldW)/2),Math.round((h-oldH)/2));layer.canvas=c;layer.ctx=ctx;}
    const after=captureFrame();state.undo.push({type:'frame',before,after,label:'Canvas size'});if(state.undo.length>30)state.undo.shift();state.redo.length=0;state.fit=Math.min(state.w/w,state.h/h);state.panX=state.panY=0;render();drawLayers();updateHistory();updateFrameStatus();
  }
  function colorSetList(){
    const presets={Main:[state.color,'#111827','#FFFFFF','#EF4444','#F59E0B','#10B981','#3B82F6','#8B5CF6'],Warm:['#451A03','#9A3412','#EA580C','#F97316','#FDBA74','#FDE68A','#DC2626','#BE123C'],Cool:['#082F49','#0369A1','#0EA5E9','#22D3EE','#0F766E','#14B8A6','#4F46E5','#A5B4FC'],Pastel:['#FBCFE8','#F5D0FE','#DDD6FE','#BFDBFE','#BAE6FD','#A7F3D0','#D9F99D','#FEF3C7']};
    return{...presets,...Object.fromEntries(customColorSets.map(set=>[set.name,set.colors]))};
  }
  function saveCustomColorSets(){try{localStorage.setItem(customPaletteKey,JSON.stringify(customColorSets));}catch(error){console.error('Could not save colour sets',error);notify('Could not save colour set');}}
  function drawColorSets(){
    const groups=colorSetList(),tabs=$('colorSetTabs');if(!tabs)return;tabs.replaceChildren();
    Object.keys(groups).forEach(name=>{const b=document.createElement('button');b.textContent=name;b.className='set-tab'+(activeColorSet===name?' active':'');b.onclick=()=>{activeColorSet=name;drawColorSets();};tabs.appendChild(b);});
    const swatches=$('setSwatches');swatches.replaceChildren();const colors=groups[activeColorSet]||[];
    colors.forEach((color,index)=>{const wrap=document.createElement('span');wrap.className='set-swatch-wrap';const swatch=document.createElement('button');swatch.className='set-swatch';swatch.style.background=color;swatch.title=color;swatch.onclick=()=>setColor(color);wrap.appendChild(swatch);
      if(activeColorSet==='Main'&&index===0)swatch.classList.add('current-set-color');
      if(customColorSets.some(set=>set.name===activeColorSet)){const remove=document.createElement('button');remove.className='remove-swatch';remove.textContent='×';remove.setAttribute('aria-label','Remove custom colour');remove.onclick=()=>{customColorSets.find(set=>set.name===activeColorSet).colors.splice(index,1);saveCustomColorSets();drawColorSets();};wrap.appendChild(remove);}
      swatches.appendChild(wrap);});
  }
  function drawRecent(){const root=$('recentColors');root.replaceChildren();state.recent.forEach(color=>{const b=document.createElement('button');b.className='recent-swatch';b.style.background=color;b.title=color;b.onclick=()=>setColor(color,false);root.appendChild(b);});}
  function setPointerColorFromInput(){const value=$('hexInput').value.trim();if(/^#?[\da-f]{6}$/i.test(value)){state.colorOpacity=Number($('colorOpacity').value)/100;setColor(value.startsWith('#')?value:'#'+value);}}

  $('colorOpacity').oninput=()=>{state.colorOpacity=Number($('colorOpacity').value)/100;$('colorOpacityOutput').value=$('colorOpacity').value+'%';$('currentColor').style.setProperty('--active-color',rgba(state.color,state.colorOpacity));$('previewChip').style.backgroundColor=rgba(state.color,state.colorOpacity);$('previewChip').style.setProperty('--preview-color',rgba(state.color,state.colorOpacity));};
  $('opacitySlider').oninput=()=>{state.opacity=Number($('opacitySlider').value)/100;$('opacityOutput').value=$('opacitySlider').value+'%';};
  $('smoothingSlider').oninput=()=>{state.smoothing=Number($('smoothingSlider').value)/100;$('smoothingOutput').value=$('smoothingSlider').value+'%';};
  $('hexInput').oninput=setPointerColorFromInput;$('hexInput').onchange=()=>{if(!/^#?[\da-f]{6}$/i.test($('hexInput').value.trim()))notify('Enter a valid HEX value');};
  ['redInput','greenInput','blueInput'].forEach(id=>$(id).oninput=()=>{state.colorOpacity=Number($('colorOpacity').value)/100;setColor(hex($('redInput').value,$('greenInput').value,$('blueInput').value));});
  $('colorSetTabs').addEventListener('contextmenu',e=>{const button=e.target.closest('.set-tab');if(!button||!customColorSets.some(set=>set.name===button.textContent))return;e.preventDefault();customColorSets=customColorSets.filter(set=>set.name!==button.textContent);activeColorSet='Main';saveCustomColorSets();drawColorSets();});
  $('addCustomColor').onclick=()=>{let set=customColorSets.find(item=>item.name===activeColorSet);if(!set){set={name:'Custom',colors:[]};customColorSets.push(set);activeColorSet='Custom';}set.colors.push(state.color);saveCustomColorSets();drawColorSets();};
  $('saveColorSet').onclick=()=>{const name=prompt('Name this colour set');if(!name?.trim())return;const groups=colorSetList();customColorSets=customColorSets.filter(set=>set.name!==name.trim());customColorSets.push({name:name.trim(),colors:[...(groups[activeColorSet]||[])]});activeColorSet=name.trim();saveCustomColorSets();drawColorSets();};
  $('brushButton').onclick=()=>{selectTool('brush');showToolPanel('brushPanel');};$('eraserButton').onclick=()=>{selectTool('eraser');showToolPanel('eraserPanel');};
  $('fillButton').onclick=()=>{selectTool('fill');togglePanel('fillPanel');};
  $('eyedropperButton').onclick=()=>{selectTool('eyedropper');closePanels();notify('Tap the canvas or reference to sample');};
  $('moreButton').onclick=()=>togglePanel('morePanel');$('gridButton').onclick=()=>togglePanel('gridPanel');
  $('referenceButton').onclick=()=>state.reference?togglePanel('referencePanel'):$('imageUpload').click();
  $('moreBrushes').onclick=()=>{closePanels();togglePanel('brushPanel');};
  $('moreFrame').onclick=()=>{closePanels();togglePanel('framePanel');};
  $('moreCanvas').onclick=()=>{closePanels();togglePanel('gridPanel');};
  $('moreReference').onclick=()=>{closePanels();state.reference?togglePanel('referencePanel'):$('imageUpload').click();};
  $('moreHistory').onclick=()=>{updateHistory();closePanels();togglePanel('historyPanel');};
  $('moreFullscreen').onclick=()=>{$('fullscreenButton').click();closePanels();};
  $('importButton').onclick=()=>$('referenceButton').click();
  $('clearDockButton').onclick=()=>$('moreClear').click();
  $('moreClear').onclick=()=>{closePanels();if(!confirm('Clear all visible artwork?'))return;const actions=[];for(const layer of state.layers){if(!layer.visible)continue;const before=snapshot(layer);layer.ctx.clearRect(0,0,state.docW,state.docH);const action=makePixelAction(layer,before,'Clear');if(action)actions.push(action);}if(actions.length){state.undo.push({type:'multi-pixel',items:actions,label:'Clear'});if(state.undo.length>30)state.undo.shift();state.redo.length=0;updateHistory();}render();drawLayers();};
  $('shapeTool').onclick=()=>{state.shapeKind=shapeKinds[(shapeKinds.indexOf(state.shapeKind)+1)%shapeKinds.length]||'Rectangle';selectTool('shape');closePanels();notify(`${state.shapeKind} shape: drag on the canvas`);};
  $('selectionTool').onclick=()=>notify('Selection tool is not implemented yet');
  $('frameWidth').value=state.docW;$('frameHeight').value=state.docH;$('applyFrame').onclick=()=>resizeDocument($('frameWidth').value,$('frameHeight').value);
  $('framePlus').onclick=()=>resizeDocument(state.docW+100,state.docH+100);$('frameMinus').onclick=()=>resizeDocument(Math.max(16,state.docW-100),Math.max(16,state.docH-100));
  document.querySelectorAll('[data-frame]').forEach(button=>button.onclick=()=>{const presets={square:[1200,1200],portrait:[900,1200],landscape:[1200,900]};const [w,h]=presets[button.dataset.frame];resizeDocument(w,h);});
  $('fitCanvas').onclick=()=>{state.zoom=1;state.panX=state.panY=0;render();};
  $('resetZoom').onclick=()=>{state.zoom=1;state.panX=state.panY=0;render();};
  $('closeGapsToggle').onchange=()=>{state.closeGaps=$('closeGapsToggle').checked;};
  $('gridToggle').onchange=()=>{state.grid=$('gridToggle').checked;render();};
  $('transparentToggle').onchange=()=>{workspace.classList.toggle('transparent',$('transparentToggle').checked);render();};
  $('gridSpacing').oninput=()=>{state.gridSpacing=Number($('gridSpacing').value);$('gridSpacingOutput').value=state.gridSpacing+' px';render();};
  $('clearButton').onclick=$('moreClear').onclick;
  $('addLayer').onclick=()=>{const before=captureStructure(),layer=createLayer(`Layer ${state.layers.length+1}`);state.layers.splice(state.active+1,0,layer);state.active++;pushStructure('Add layer',before);render();drawLayers();};
  $('layersButton').onclick=()=>{drawLayers();togglePanel('layersPanel');};
  function drawLayers(){
    const list=$('layerList');if(!list)return;list.replaceChildren();
    state.layers.forEach((layer,index)=>{const row=document.createElement('div');row.className='layer-item'+(index===state.active?' active':'');
      const thumb=document.createElement('canvas');thumb.className='layer-thumb';thumb.width=72;thumb.height=60;thumb.getContext('2d').drawImage(layer.canvas,0,0,72,60);
      const eye=document.createElement('button');eye.textContent=layer.visible?'◉':'○';eye.setAttribute('aria-label',layer.visible?'Hide layer':'Show layer');eye.onclick=()=>{const before=captureStructure();layer.visible=!layer.visible;pushStructure(layer.visible?'Show layer':'Hide layer',before);render();drawLayers();};
      const name=document.createElement('input');name.className='layer-name';name.value=layer.name;name.setAttribute('aria-label','Layer name');name.onchange=()=>{const before=captureStructure();layer.name=name.value.trim()||`Layer ${index+1}`;pushStructure('Rename layer',before);render();drawLayers();};
      const opacity=document.createElement('input');opacity.type='range';opacity.min='0';opacity.max='100';opacity.value=Math.round(layer.opacity*100);opacity.className='layer-opacity';opacity.setAttribute('aria-label','Layer opacity');let beforeOpacity=null;opacity.onpointerdown=()=>beforeOpacity=captureStructure();opacity.onchange=()=>{if(beforeOpacity){pushStructure('Layer opacity',beforeOpacity);beforeOpacity=null;}};
      opacity.oninput=()=>{layer.opacity=Number(opacity.value)/100;render();};
      const select=document.createElement('button');select.textContent='●';select.setAttribute('aria-label','Select layer');select.onclick=()=>{state.active=index;render();drawLayers();};
      const up=document.createElement('button');up.textContent='↑';up.disabled=index===state.layers.length-1;up.setAttribute('aria-label','Move layer up');up.onclick=()=>reorder(index,1);
      const downButton=document.createElement('button');downButton.textContent='↓';downButton.disabled=index===0;downButton.setAttribute('aria-label','Move layer down');downButton.onclick=()=>reorder(index,-1);
      const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Delete layer');remove.onclick=()=>deleteLayer(index);
      row.append(thumb,eye,name,opacity,select,up,downButton,remove);list.appendChild(row);
    });
  }
  function reorder(index,direction){const target=index+direction;if(target<0||target>=state.layers.length)return;const before=captureStructure();[state.layers[index],state.layers[target]]=[state.layers[target],state.layers[index]];state.active=target;pushStructure('Reorder layers',before);render();drawLayers();}
  function deleteLayer(index){if(state.layers.length===1){notify('At least one layer is required');return;}const before=captureStructure();state.layers.splice(index,1);state.active=clamp(state.active-(index<state.active?1:0),0,state.layers.length-1);pushStructure('Delete layer',before);render();drawLayers();}
  $('imageUpload').onchange=e=>{
    const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){notify('Choose an image file');e.target.value='';return;}
    const url=URL.createObjectURL(file),img=$('referenceImage');img.onload=()=>{if(state.reference)URL.revokeObjectURL(state.reference);state.reference=url;const win=$('referenceWindow');win.hidden=false;state.refW=260;state.refH=230;state.refX=20;state.refY=20;positionReference();requestAnimationFrame(()=>fitReference());closePanels();};
    img.onerror=()=>{URL.revokeObjectURL(url);notify('Could not load this image');};img.src=url;e.target.value='';
  };
  $('referenceMoveToggle').onclick=()=>{state.referenceMode=state.referenceMode==='window'?'draw':'window';positionReference();};
  $('referenceImageMode').onclick=()=>{state.referenceMode=state.referenceMode==='image'?'draw':'image';positionReference();};
  $('referenceMove').onclick=()=>{state.referenceMode=state.referenceMode==='window'?'draw':'window';$('referenceMove').textContent=state.referenceMode==='window'?'Move: on':'Move: off';$('referenceMove').classList.toggle('active',state.referenceMode==='window');positionReference();};
  $('referencePipette').onclick=()=>{selectTool('eyedropper');closePanels();notify('Tap a reference pixel to sample');};
  $('referenceResetButton').onclick=resetReference;$('referenceFitButton').onclick=fitReference;
  $('referenceZoomIn').onclick=()=>zoomReference(1.25);$('referenceZoomOut').onclick=()=>zoomReference(.8);$('referenceFit').onclick=fitReference;$('referenceReset').onclick=resetReference;
  $('toggleReference').onclick=()=>{$('referenceWindow').hidden=!$('referenceWindow').hidden;$('toggleReference').textContent=$('referenceWindow').hidden?'Show image':'Hide image';};
  $('closeReference').onclick=()=>{$('referenceWindow').hidden=true;closePanels();};
  $('removeReference').onclick=()=>{if(state.reference)URL.revokeObjectURL(state.reference);state.reference=null;$('referenceImage').removeAttribute('src');$('referenceWindow').hidden=true;closePanels();};
  $('referenceWindow').addEventListener('pointerdown',e=>{
    e.preventDefault();e.stopPropagation();
    if(state.tool==='eyedropper'){sample({sx:e.clientX,sy:e.clientY});return;}
    const title=e.target.closest('.reference-titlebar'),viewport=e.target.closest('.reference-viewport');
    if(title&&state.referenceMode==='window'){e.currentTarget.setPointerCapture(e.pointerId);refGesture={type:'window',x:e.clientX,y:e.clientY,startX:state.refX,startY:state.refY};}
    else if(viewport&&state.referenceMode==='image'){
      e.currentTarget.setPointerCapture(e.pointerId);refGesture=refGesture||{type:'image',points:new Map(),scale:state.refScale,offsetX:state.refOffsetX,offsetY:state.refOffsetY};
      refGesture.points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(refGesture.points.size===2){const [a,b]=[...refGesture.points.values()],rect=$('referenceViewport').getBoundingClientRect(),m=mid(a,b);refGesture={type:'pinch',points:refGesture.points,distance:dist(a,b),scale:state.refScale,anchorX:(m.x-rect.left-state.refOffsetX)/state.refScale,anchorY:(m.y-rect.top-state.refOffsetY)/state.refScale};}
    }
  });
  $('referenceWindow').addEventListener('pointermove',e=>{
    if(!refGesture)return;e.preventDefault();e.stopPropagation();
    if(refGesture.type==='window'){const bounds=workspace.getBoundingClientRect();state.refX=clamp(refGesture.startX+e.clientX-refGesture.x,-state.refW+36,bounds.width-36);state.refY=clamp(refGesture.startY+e.clientY-refGesture.y,0,bounds.height-40);positionReference();}
    else if(refGesture.points){if(!refGesture.points.has(e.pointerId))return;refGesture.points.set(e.pointerId,{x:e.clientX,y:e.clientY});const rect=$('referenceViewport').getBoundingClientRect();
      if(refGesture.type==='pinch'&&refGesture.points.size>=2){const [a,b]=[...refGesture.points.values()],m=mid(a,b);state.refScale=clamp(refGesture.scale*dist(a,b)/Math.max(1,refGesture.distance),state.refInitialScale*.1,state.refInitialScale*50);state.refOffsetX=m.x-rect.left-refGesture.anchorX*state.refScale;state.refOffsetY=m.y-rect.top-refGesture.anchorY*state.refScale;}
      else{const point=refGesture.points.get(e.pointerId),dx=point.x-(refGesture.lastX??point.x),dy=point.y-(refGesture.lastY??point.y);state.refOffsetX+=dx;state.refOffsetY+=dy;refGesture.lastX=point.x;refGesture.lastY=point.y;}
      positionReference();
    }
  });
  $('referenceWindow').addEventListener('pointerup',e=>{if(refGesture?.points){refGesture.points.delete(e.pointerId);if(!refGesture.points.size)refGesture=null;else if(refGesture.type==='pinch'){const point=[...refGesture.points.values()][0];refGesture={type:'image',points:refGesture.points,lastX:point.x,lastY:point.y};}}else refGesture=null;});
  $('referenceWindow').addEventListener('pointercancel',()=>refGesture=null);
  $('referenceResize').onpointerdown=e=>{e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);resizeGesture={x:e.clientX,y:e.clientY,w:state.refW,h:state.refH};};
  $('referenceResize').onpointermove=e=>{if(!resizeGesture)return;state.refW=clamp(resizeGesture.w+e.clientX-resizeGesture.x,150,Math.max(150,state.w-state.refX));state.refH=clamp(resizeGesture.h+e.clientY-resizeGesture.y,130,Math.max(130,state.h-state.refY));positionReference();};
  $('referenceResize').onpointerup=$('referenceResize').onpointercancel=()=>resizeGesture=null;
  $('exportButton').onclick=()=>{
    const out=document.createElement('canvas');out.width=state.docW;out.height=state.docH;const ctx=out.getContext('2d');
    if(!$('transparentToggle').checked){ctx.fillStyle='#fff';ctx.fillRect(0,0,state.docW,state.docH);}
    for(const layer of state.layers){if(layer.visible){ctx.globalAlpha=layer.opacity;ctx.drawImage(layer.canvas,0,0);}}
    ctx.globalAlpha=1;const link=document.createElement('a');link.download=`artist-studio-${Date.now()}.png`;link.href=out.toDataURL('image/png');link.click();
  };
  drawColorSets();setColor('#28c9e8',false);sizeCanvas();updateHistory();
})();
