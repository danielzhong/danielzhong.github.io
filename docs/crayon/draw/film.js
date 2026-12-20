// Film timing in seconds. All frames are exposed offline, with the grain
// registered to the drawings so it never shimmers independently of the pose.
export const fps = 60;
const loops = {home:6, about:4.5, work:4.5, contact:4.5};
// The player can enter partway through a short return to the neutral pose.
// Zero means the drawing is already neutral at the start of the clip.
export const lead = {home: 12, about: 0, work: 0, contact: 12};
export const durations = {};
for (const [scene, seconds] of Object.entries(loops)) {
  durations[scene] = Math.round(seconds * fps);
  for (const other in loops) if (scene !== other) {
    const throughRest = scene !== 'home' && other !== 'home';
    // Give a full arm movement time to clear the edge of the paper.
    durations[scene+'-'+other] = lead[scene] + (throughRest ? 76 : 44);
  }
}
const clamp = n => Math.max(0,Math.min(1,n));
const mix = (a,b,t) => a+(b-a)*t;
const ease = (x,a=0,b=1) => {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
};
const bell = (x,a,b,c,d) => ease(x,a,b)-ease(x,c,d);
const cycle = t => Math.sin(2*Math.PI*t);

async function sheet(name) {
  const img=new Image();
  img.src=new URL('../cels/'+name+'.png',import.meta.url).href;
  await img.decode();
  return img;
}

// A paper cutout keeps its white interior and the rough pencil outline.
// Only paper connected to the outside edge of the cutout is clear.
function lift(img,x,y,w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  c.drawImage(img,x,y,w,h,0,0,w,h);
  const pixels=c.getImageData(0,0,w,h);
  const data=pixels.data, todo=[];
  function add(i) {
    if(data[i*4+3] && data[i*4]>165) {
      data[i*4+3]=0;
      todo.push(i);
    }
  }
  for(let i=0;i<w;i++){add(i);add((h-1)*w+i)}
  for(let i=0;i<h;i++){add(i*w);add(i*w+w-1)}
  while(todo.length){
    const i=todo.pop();
    if(i%w>0)add(i-1);
    if(i%w<w-1)add(i+1);
    if(i>=w)add(i-w);
    if(i<w*(h-1))add(i+w);
  }
  c.putImageData(pixels,0,0);
  return canvas;
}

// Use the paper showing through the original sweater as a dry crayon tip.
// Each feature samples one fixed swatch through the whole performance.
function crayonBrush(art, target) {
  const tile = document.createElement('canvas');
  const width = tile.width = 96;
  const height = tile.height = 64;
  const brush = tile.getContext('2d');
  brush.drawImage(art,294,452,width,height,0,0,width,height);
  const grain = brush.getImageData(0,0,width,height).data;
  const gaps = new Float32Array(width*height);
  const paper = i => grain[((i+gaps.length)%gaps.length)*4]/255;
  // Keep small skips in the wax and suppress the wide diagonal stripes.
  for(let i=0;i<gaps.length;i++) {
    const nearby = Math.min(paper(i-2),paper(i+2),paper(i-2*width),paper(i+2*width));
    gaps[i] = clamp(paper(i)-.84*nearby);
  }

  const mark = brush.createImageData(width,height);
  mark.data.fill(9);
  // Each mark has a soft, irregular outline and sparse gaps in its core.
  // Sample both at twice the cel resolution for subpixel movement.
  return (x,y,span,radius,bend,slope,slant,offset) => {
    const cap = Math.min(span,radius);
    for(let i=0;i<gaps.length;i++) {
      const v = (Math.floor(i/width)-(height-1)/2)/2;
      const u = ((i%width)-(width-1)/2)/2 - v*slant;
      const t = Math.max(-1,Math.min(1,u/(span-cap*.4)));
      const dy = v + t*(bend*t-slope) - .2*Math.sin(u*.65+offset);
      const dx = Math.max(0,Math.abs(u)-span+cap)*radius/cap;
      const distance = Math.hypot(dx,dy)-radius;
      const wax = gaps[(i+offset)%gaps.length];
      const tooth = gaps[(i+offset*width+459)%gaps.length];
      const coverage = clamp(.76-distance*.85-1.28*tooth);
      mark.data[i*4+3] = 255*coverage*(1-.64*wax);
    }
    brush.putImageData(mark,0,0);
    target.drawImage(tile,x-width/4,y-height/4,width/2,height/2);
  };
}

export async function makeFilm(canvas) {
  const [art,hands]=await Promise.all(['daniel','hands'].map(sheet));
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  c.imageSmoothingQuality='high';
  const mark=crayonBrush(art,c);
  const palm=lift(hands,491,51,286,365);
  const letter=lift(hands,841,916,402,252);

  function clip(path,paint) {
    c.save();c.clip(new Path2D(path));paint();c.restore();
  }
  function mount(x,y,scale,paint) {
    c.save();c.translate(x,y);c.scale(scale,scale);paint();c.restore();
  }
  function place(x,y,angle,paint) {
    c.save();c.translate(x,y);c.rotate(angle);c.translate(-x,-y);paint();c.restore();
  }
  function blank(x,y,w,h) {
    c.fillStyle='white';c.fillRect(x,y,w,h);
  }

  // Each pupil closes into a single textured lid. Clear the full original
  // mark, including its antialiasing, even on the in-between frames.
  function eye(x,y,blink,side,look) {
    c.beginPath();
    c.ellipse(x,y,12,15,0,0,2*Math.PI);
    c.fillStyle='#fefefe';
    c.fill();
    mark(x-12*look,y+10*look+3*blink,mix(8-.6*look,10,blink),mix(11-2*look,2,blink),
      blink*(2.8+side*.3),blink*(side-.5),0,side?29:39);
  }

  function expression(blink,smile,look) {
    eye(271,232,blink,0,look);
    eye(348,233,blink,1,look);
    if(look) {
      blank(294,240,19,42);
      c.drawImage(art,294,240,19,42,294-9*look,240+6*look,19,42);
    }
    blank(294,291,48,26);
    mark(317-8*look,306.5+3*look,17.5+1.5*smile,2.4,2.5+5.4*smile,-1-smile,0,40);
  }

  // Upper and lower paper cels meet inside the white of the neck. Only the
  // upper cel moves. No resampling of the shirt during breathing or gestures.
  function front(blink,smile,nod,tilt,look=0) {
    clip('M0 371H627V627H0Z',()=>c.drawImage(art,0,0,627,627,0,0,627,627));
    clip('M0 0H627V371H0Z',()=>{
      place(330,371,tilt,()=>{
        c.translate(0,nod);
        c.drawImage(art,0,0,627,380,0,0,627,380);
        expression(blink,smile,look);
      });
    });
  }

  function idle(time,attention=bell(time,1.04,1.86,3.36,4.42)) {
    const blink=bell(time,1.08,1.17,1.205,1.325)+bell(time,4.51,4.59,4.63,4.75);
    mount(-44,36,1.67,()=>{
      front(blink,attention,-2.4*cycle(time/3)+1.4*attention,
        -.041*attention+.008*cycle(time/6));
    });
  }

  // Carry the same hand through the edge of the page and into the wave.
  // The loop owns the blinks so two adjacent turns can't blink twice.
  function greeting(q,time) {
    const s=ease(q);
    // Blink on the outer arc. Every centre crossing now matches the open
    // eyes, head position and wrist angle at the start of the exit film.
    const blinking=bell(time,1.55,1.65,1.69,1.82)+bell(time,3.8,3.89,3.93,4.06);
    const weight=bell(time,0,.27,1.98,2.55)+.7*bell(time,3.08,3.47,4.13,4.5);
    const arc=cycle(time/.75);
    const swing=weight*arc*(.55+.45*arc*arc);
    const drift=cycle(time/4.5)*swing*swing;
    mount(-44+40*s,36+4*s,1.67-.035*s,()=>{
      front(blinking,s,-3*s-2.5*drift,.024*s-.017*swing);
      if(!q)return;
      const y=425+370*(1-s);
      const x=126+54*(1-s)-20*cycle(.5*s);
      const lean=.055*swing-.13*(1-s);
      clip('M0 0H627V595H0Z',()=>{
        c.translate(x-126,y-425);
        place(126,425,lean,()=>{
          place(126,427,.314*swing-.24*(1-s)+.04*drift,()=>{
            // Stop before the second cuff on the sheet.
            c.drawImage(palm,0,0,286,282,42,235,183,182);
            for(let y=416;y<440;y+=8) c.drawImage(palm,0,275,286,7,42,y,183,9);
          });
          // Follow the upper edge of the knit without masking the palm.
          clip('M30 441 L75 423 L82 414 L91 410 Q111 430 144 426 L157 420 L165 424 L168 432 L163 469 Q182 500 165 554 L152 586 L99 608 H30Z',()=>{
            c.drawImage(art,627,0,627,627,0,0,627,627);
          });
        });
      });
    });
  }

  // Keep one drawing registered at the cuff. Two short runs of keystrokes
  // taper to a pause without switching finger drawings mid-stroke.
  function type(time) {
    const active=bell(time,.12,.4,1.37,1.65)+bell(time,2.19,2.55,3.79,4.22);
    const phase=time*2.6+.045*cycle(time/.85);
    const lift=active*(.5-.5*Math.cos(2*Math.PI*phase));
    // Expose the row of keys beneath the fingertips. The palm and cuff meet
    // at the same stroke on the original drawing throughout the motion.
    clip('M230 555L265 549L314 550L351 559L359 566H231Z',()=>{
      c.fillStyle='#161516';c.fillRect(228,548,132,20);
    });
    place(369,545,.052*lift,()=>{
      clip('M228 559Q240 496 298 505L364 528L372 541L371 568L353 571L323 563L295 550L280 565L252 565Z',()=>{
        c.drawImage(art,0,627,627,627,0,0,627,627);
      });
    });
  }

  function offer(q,time,extend=bell(time,.62,1.18,1.6,2.5)) {
    const s=ease(q);
    const blink=bell(time,1.73,1.82,1.86,1.97)
      +bell(time,3.83,3.91,3.95,4.06);
    // The envelope and the nod share a pose on both sides of the cut.
    const drift=.8*extend+.2*cycle(time/4.5);
    mount(-44+26*s,36+9*s,1.67-.06*s,()=>{
      front(blink,s,4*extend-2*drift,.017*s-.035*extend);
      if(!q)return;
      const size=350+70*s+14*extend;
      const y=373+244*(1-s)-6*extend+2.3*drift;
      const x=326-size/2+19*(1-s);
      clip('M0 0H627V592H0Z',()=>{
        place(326,y+125,-.11*(1-s)-.014*drift,()=>{
          c.drawImage(letter,x,y,size,size*252/402);
        });
      });
    });
  }

  // One continuous lean from the same drawing used by the other gestures.
  // The laptop, desktop and sleeve travel together, a little behind the gaze.
  function sit(q,time) {
    const s=ease(q);
    const look=ease(q,0,.8);
    const blink=bell(q,.08,.24,.29,.48)+bell(time,1.56,1.64,1.68,1.8)
      +bell(time,3.98,4.06,4.1,4.21);
    const drift=cycle(time/4.5);
    mount(mix(-44,64,s),mix(36,128,s),mix(1.67,1.50,s),()=>{
      front(blink,0,9*s+2*drift,-.174*look-.009*drift,look);
    });
    const distance=1-ease(q,.04,.98);
    mount(10-16*distance,136+310*distance,1.54,()=>{
      clip('M0 400 H181 L190 427 L220 509 Q293 485 369 510 Q431 521 465 477 L507 464 L530 455 Q574 465 594 495 L623 510 V627 H0Z',()=>{
        c.drawImage(art,0,627,627,627,0,0,627,627);
      });
      type(time);
    });
  }

  const poses={about:greeting,work:sit,contact:offer};
  return (name,i)=>{
    c.save();
    blank(0,0,canvas.width,canvas.height);
    const [from,to]=name.split('-');
    if(!to) {
      if(from==='home') idle(i/fps);
      else poses[from](1,i/fps);
    } else if(i<lead[from]) {
      const weight=1-ease(i/lead[from]);
      if(from==='home') idle(0,weight);
      else offer(1,0,weight);
    } else {
      const p=(i-lead[from])/(durations[name]-lead[from]-1);
      if(from==='home') poses[to](p,0);
      else if(to==='home') poses[from](1-p,0);
      else if(p<.5) poses[from](1-2*p,0);
      else poses[to](2*p-1,0);
    }
    // Tint on export so displaying a frame doesn't have to blend the
    // whole scene with the sheet of paper underneath it at 60 Hz.
    c.globalCompositeOperation='multiply';
    c.fillStyle='#f8f7f2';
    c.fillRect(0,0,canvas.width,canvas.height);
    c.restore();
  };
}
