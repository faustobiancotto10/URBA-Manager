// Distant speech-like syllables with independently drifting glottal pulses
// and two vowel resonances. Only handclaps use short, decaying transients.
const rate=16000;
export async function standSamples(seed,cheer=false,sector=null){
  const response=sector!==null;
  const out=new Float32Array(rate*(response?24:cheer?3:9));
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tau=Math.PI*2;
  const calls=[[.04,1,1.52],[.1,.61,1.34],[.32,1.48,1.98],[.06,.84,1.81]];
  for(let j=0;j<(response?288:cheer?80:210);j++){
    // Yield in small batches so first use doesn't stall match animation.
    if(j%8===0)await new Promise(done=>setTimeout(done,0));
    // Nonverbal shouts, with a scattered onset and a gap for the away end.
    const call=Math.floor(j/24),reply=call%3;
    const base=response?(sector*3+Math.floor(call/3)*6+calls[(Math.floor(call/3)+sector)%4][reply]+random()*.118):
      cheer?random()*.85:random()*9;
    const start=Math.floor(rate*base);
    const count=Math.floor(rate*(response?(reply===1?.23:.48)+random()*.27:cheer?.4+random()*1.65:.18+random()*.52));
    const pitch=(response?194:cheer?150:110)+random()**2*(cheer?210:response?143:129);
    const slope=(random()-.65)*.43;
    const f1=response?(reply===0?520:730)+random()*173:438+random()*391;
    const f2=response?(reply===0?1040:1550)+random()*310:920+random()*1120;
    const c=1.82*Math.cos(tau*(2500+random()*540)/rate);
    const a=1.88*Math.cos(tau*f1/rate),b=1.84*Math.cos(tau*f2/rate);
    const weight=.2+random()*.8;
    let phase=random(),u=0,v=0,w=0,z=0,r=0,q=0;
    for(let i=0;i<count;i++){
      const t=i/count;
      phase+=pitch*(1+slope*t+.023*Math.sin(i*.0021+j)+(response?.104*Math.sin(4.35*t)-.085:0))/rate;
      const pulse=phase>=1?1:0;
      phase-=pulse;
      const low=pulse+a*u-.8836*v,high=pulse+b*w-.8464*z;
      const air=pulse+c*r-.8281*q;
      v=u;u=low;z=w;w=high;q=r;r=air;
      const tone=low+1.14*high+1.16*air;
      out[(start+i)%out.length]+=tone*weight*Math.min(1,t*10,(1-t)*3);

    }
  }
  // Reflections in the grandstand carry the call into the next row.
  if(response)for(let i=out.length-1;i>=0;i--){
    out[i]+=.36*(out[i-1187]??0)+.21*(out[i-2413]??0)+.126*(out[i-4377]??0);
  }
  if(cheer)for(let j=0;j<78;j++){
    const start=Math.floor(rate*(.18+random()*2.45));
    let recent=0;
    for(let i=0;i<960;i++){
      const value=random()-.5;
      recent+=.6*(value-recent);
      out[start+i]+=recent*12*Math.exp(-i/190);
    }
  }
  // Individual calls rise before the sustained crowd vowel.
  if(cheer)for(let voice=0;voice<27;voice++){
    const start=Math.floor(rate*random()*.6),len=rate*(.75+random()*1.4);
    let phase=0;
    const hz=130+random()*185;
    for(let i=0;i<len;i++){
      const u=i/len;
      phase+=tau*hz*(1+.28*Math.sin(4*u)+.025*Math.sin(34*u+voice))/rate;
      out[start+i]+=4.7*(Math.sin(phase)+.65*Math.sin(phase*2)+.3*Math.sin(phase*4))*Math.min(1,u*18,(1-u)*2);
    }
  }
  let peak=0;
  for(const x of out)peak=Math.max(peak,Math.abs(x));
  for(let i=0;i<out.length;i++)out[i]*=.8/peak*(cheer?Math.min(1,i/800,(out.length-1-i)/6000):1);
  return out;
}

let audio,last=-1;
const channels=[];
// Fan recordings are fetched only after enabling stadium audio. Keep
// their tempos intact. The two ends share a playlist and a transition envelope.
// One pass through all ten recordings, in a different order each time.
// Only the playing clip and its successor need decoded PCM on mobile.
export const tracks=['1','2','3','4','5','6','7','8','metales','bombos'];
const groups=[1,0,0,1,1,1,0,2,1,0];
export function rotation(previous=-1,random=Math.random){
  const bag=tracks.map((_,i)=>i);
  for(let i=bag.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [bag[i],bag[j]]=[bag[j],bag[i]];
  }
  if(bag[0]===previous)[bag[0],bag[1]]=[bag[1],bag[0]];
  return bag;
}
// The crowd bed and one-shots never enter the band shuffle.
const pools={
  try:['try','ovacion','delirio','salto'],
  cincuenta:['cincuenta','bandera','esquina'],
  conversion:['conversion','palmas','bandera'],
  corte:['corte','avance','escapada'],
  tackle:['tackle','choque','impacto'],
  alta:['impacto','choque','reclamo']
};
export const effects=['murmullo',...new Set(Object.values(pools).flat())];
const clips=new Map();
const intensity={try:2.25,ovacion:2.12,cincuenta:1.9,conversion:1.27,corte:1.38,tackle:.83,alta:.78,points:1.1};
// Both ends draw from the same bags. Exhaust each set before recycling it.
export function reactionPicker(buffers,random=Math.random){
  const bags=new Map();
  let previous;
  return ({cue,comeback})=>{
    const group=comeback||cue==='ovacion'?'try':cue==='points'?'conversion':cue;
    const options=pools[group]?.filter(id=>buffers.has(id))??[];
    if(!options.length)return;
    let state=bags.get(group);
    if(!state||!state.left.length){
      state={left:options,last:state?.last};
      bags.set(group,state);
    }
    let choices=state.left.filter(id=>id!==previous&&id!==state.last);
    // Overlapping pools can exhaust on the take just heard in another pool.
    if(!choices.length&&state.left[0]===previous&&options.length>1){
      state.left=options;
      choices=options.filter(id=>id!==previous&&id!==state.last);
    }
    if(!choices.length)choices=state.left;
    const id=choices[Math.floor(random()*choices.length)];
    state.left.splice(state.left.indexOf(id),1);
    previous=state.last=id;
    return buffers.get(id);
  };
}
const pick=reactionPicker(clips);
let stage=null,next=null,bag=rotation(),loading=false;
async function recording(id){
  const response=await fetch(new URL('./media/tribuna-'+id+'.mp3',import.meta.url));
  if(!response.ok)throw Error('STAND_MEDIA');
  return audio.decodeAudioData(await response.arrayBuffer());
}
async function queue(){
  if(loading||next)return;
  loading=true;
  for(let count=0;count<tracks.length;count++){
    if(!bag.length)bag=rotation(stage?.index);
    const index=bag.shift();
    try{
      const clip={index,loop:await recording(tracks[index])};
      if(!stage){stage=clip;count=-1;continue}
      next=clip;break;
    }catch{/* Skip just this track if temporarily unavailable. */}
  }
  loading=false;
  if(!stage)for(const c of channels)void fallback(c).catch(silence);
}
// Each recording keeps its own instrument mix during the dissolve.
// The dip between unrelated rhythms leaves the continuous crowd in front.
export function blend(progress){
  const t=Math.min(1,Math.max(0,progress));
  const angle=t*t*(3-2*t)*Math.PI/2;
  const dip=1-.32*Math.sin(2*angle);
  return [Math.cos(angle)*dip,Math.sin(angle)*dip];
}
function playTrack(track,time){
  const node=audio.createBufferSource(),fade=audio.createGain();
  node.buffer=track.loop;node.loop=true;
  node.connect(fade);
  const sends=channels.map(c=>{
    const send=audio.createGain();
    send.gain.value=0;
    fade.connect(send);send.connect(c.recording);
    return send;
  });
  node.onended=()=>{node.disconnect();fade.disconnect();for(const s of sends)s.disconnect()};
  const position=track.offset??0;
  track.since=time-position;
  node.start(time,position);
  Object.assign(track,{node,fade,sends});
}
function band(now,levels,ratios,styles,multiplier){
  if(!stage)return false;
  if(next?.node&&now>=stage.end){
    stage=next;next=null;
    void queue();
  }
  if(!stage.node)playTrack(stage,now);
  if(next&&!next.node){
    // Schedule on the audio clock so a long render cannot splice the tracks.
    const end=stage.since+stage.loop.duration;
    const start=Math.max(now,end-7);
    const seconds=Math.max(.15,end-start);
    const from=next.offset??0;
    playTrack(next,start);
    for(const [i,track] of [stage,next].entries()){
      const curve=Float32Array.from({length:129},(_,k)=>blend((from+seconds*k/128)/(from+seconds))[i]);
      track.fade.gain.setValueCurveAtTime(curve,start,seconds);
    }
    stage.end=start+seconds;
    stage.node.stop(stage.end);
  }
  for(const track of [stage,next]){
    if(!track?.node)continue;
    const instrument=groups[track.index];
    for(const c of channels){
      const i=c.side,mood=Math.max(0,Math.min(1,(levels[i]-.065)*4.5));
      const amount=ratios[i]*multiplier(instrument===2?3:5+instrument)*(styles[i]?.[instrument]??1);
      const duck=now<c.duckUntil?.72:1;
      c.recording.gain.setTargetAtTime(1,now,.12);
      track.sends[i].gain.setTargetAtTime(amount*(.38+.42*mood)*duck,now,.42);
    }
  }
  return true;
}
export function tryGain(crowd,side){
  const share=(side?crowd.visitors:crowd.local)/Math.max(1,crowd.total);
  const attendance=Math.min(1,Math.sqrt(crowd.total/1350));
  return share>0?attendance*(.83+.36*Math.sqrt(share))*(!side&&!crowd.neutral?1.16:1):0;
}
async function sample(seed,cheer){
  const data=await standSamples(seed,cheer);
  return asBuffer(data);
}
function asBuffer(data){
  const buffer=audio.createBuffer(1,data.length,rate);
  buffer.getChannelData(0).set(data);
  return buffer;
}
export function unlock(){
  try{
    if(!audio){
      const Audio=window.AudioContext??window.webkitAudioContext;
      if(!Audio)return;
      audio=new Audio();
      const master=audio.createDynamicsCompressor();
      master.threshold.value=-12;master.ratio.value=6;
      master.connect(audio.destination);
      for(const side of [0,1]){
        const output=audio.createStereoPanner?.()??audio.createGain();
        if(output.pan)output.pan.value=side?.45:-.45;
        output.connect(master);
        const recording=audio.createGain();
        recording.gain.value=0;recording.connect(output);
        const bed=audio.createGain(),fx=audio.createGain();
        bed.gain.value=fx.gain.value=0;
        bed.connect(output);fx.connect(output);
        const instruments=[0,1,2].map(()=>{
          const bus=audio.createGain();bus.gain.value=0;bus.connect(output);
          return {bus};
        });
        const channel={bursts:new Map(),side,bed,fx,recording,instruments,holdUntil:0,duckUntil:0};
        channels.push(channel);
        void warm(channel).catch(silence);
      }
      void queue();
      for(const id of effects){
        void recording(id).then(buffer=>clips.set(id,buffer)).catch(()=>{});
      }
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{silence()}
}
async function warm(c){
  c.murmur=await sample(383+c.side,false);
  c.cheer=await sample(865+c.side,true);
}
async function fallback(c){
  await Promise.all(c.instruments.map(async(layer,i)=>{
    layer.buffer=i===2?await sampleChants(c.side):asBuffer(await terrace(3801+c.side*303,!!i));
  }));
}
async function sampleChants(side){
  return asBuffer(await standSamples(8129+side,false,side));
}
// The camera never changes the Web Audio clock.
export function terraceTime(seconds,live){
  return live&&audio&&last>=0?audio.currentTime:seconds;
}
export function sectorPulse(seconds,side){
  const beat=(seconds-(side?.032:0))*2;
  const bar=Math.floor(beat/4);
  return {beat,rest:(bar+12)%12===7,call:((seconds+6-side*3)%6)<2.36};
}
function source(c,buffer,loop,speed,strength=1){
  const node=audio.createBufferSource();
  node.buffer=buffer;
  node.loop=loop;
  node.playbackRate.value=speed;
  if(loop){
    node.connect(c.bed);
    node.onended=()=>node.disconnect();
  }else{
    const gain=audio.createGain();
    gain.gain.value=strength;node.connect(gain);gain.connect(c.fx);
    c.bursts.set(node,gain);
    node.onended=()=>{node.disconnect();gain.disconnect();c.bursts.delete(node)};
  }
  node.start(last,loop?(last+c.side*4.1)%buffer.duration:0);
  return node;
}
function respond(c,event){
  const kind=event.cue;
  const big=event.comeback||kind==='try'||kind==='ovacion'||kind==='cincuenta';
  c.seen=event;
  const contact=kind==='tackle'||kind==='alta';
  if(!big&&kind!=='conversion'&&kind!=='points'&&channels.some(end=>last<end.holdUntil))return;
  const buffer=pick(event)??(big?clips.get('try'):null)??c.cheer;
  if(!buffer)return;
  // Let earlier shouts tail off under the next reaction, never hard-stop.
  for(const end of channels)for(const gain of end.bursts.values()){
    gain.gain.setTargetAtTime(0,last,.32);
  }
  const rate=1+.026*Math.sin(event.time*.0017+c.side);
  const strength=event.comeback?intensity.try:
    event.motion==='arms'?intensity[kind]*.65:intensity[kind];
  source(c,buffer,false,rate,strength);
  const length=buffer.duration/rate;
  c.holdUntil=last+(contact?2.8:Math.min(length,big?2.6:kind==='corte'?.8:1.2));
  for(const end of channels)end.duckUntil=last+Math.min(length,big?3.45:1.55);
}
// Simulated styles, independent of home/away status.
export function standStyle(id){
  let n=0;
  for(const ch of id)n=(n*31+ch.charCodeAt(0))>>>0;
  return [[1.16,.62,.92],[.9,1.24,.95],[.85,.78,1.2],[1,.94,1]][n%4];
}
export function volume(crowd,levels,gains=[70,70],event=null,styles=[]){
  if(!audio)return;
  if(!crowd?.total){silence();return}
  const target=event?.cue?channels[event.side]:null;
  const fresh=target&&target.seen!==event;
  if(audio.currentTime-last<.085&&!fresh)return;
  last=audio.currentTime;
  const multiplier=i=>(gains[i]??80)/100;
  const ratios=channels.map(({side})=>{
    const fans=(side?crowd.visitors:crowd.local)+(crowd.other??0)*.5;
    return multiplier(2)*multiplier(side)*Math.sqrt(fans/Math.max(1650,crowd.total));
  });
  if(fresh)respond(target,event);
  const recorded=band(last,levels,ratios,styles,multiplier);
  for(const c of channels){
    const {side,bed,fx}=c;
    const ratio=((side?crowd.visitors:crowd.local)+(crowd.other??0)*.5)/crowd.total;
    const level=levels[side];
    const amount=multiplier(2)*multiplier(side)*Math.sqrt(ratio*Math.min(1,crowd.total/2400));
    const mood=Math.min(1,level);
    const murmur=clips.get('murmullo')??c.murmur;
    const base=amount*multiplier(3)*(clips.has('murmullo')?.97+.14*mood:.17+.13*mood);
    const cheers=multiplier(2)*multiplier(side)*multiplier(4)*tryGain(crowd,side);
    if(!recorded)for(const [i,layer] of c.instruments.entries()){
      const playing=Math.min(1,Math.max(0,(mood-.07)*3.7));
      const intensity=playing*(.8+.2*Math.min(1,ratio*2));
      const gain=amount*intensity*(styles[side]?.[i]??1)*(i===2?multiplier(3)*.82:
        i===1?multiplier(6)*.205:multiplier(5)*.55);
      if(!layer.node&&gain&&layer.buffer){
        const node=audio.createBufferSource();
        node.buffer=layer.buffer;node.loop=true;node.connect(layer.bus);
        node.onended=()=>node.disconnect();node.start(last,last%layer.buffer.duration);
        layer.node=node;
      }
      layer.bus.gain.setTargetAtTime(gain,last,.12);
    }
    if(base&&murmur&&c.loop?.buffer!==murmur){
      c.loop?.stop(last+.04);
      c.loop=source(c,murmur,true,side?.985:1);
    }
    bed.gain.setTargetAtTime(base,last,.2);
    fx.gain.setTargetAtTime(cheers,last,.07);
  }
}
export function silence(){
  if(!audio||last<0)return;
  const now=audio.currentTime;
  if(next?.node&&now>=stage.end){stage=next;next=null;void queue()}
  for(const track of [stage,next]){
    if(!track?.node)continue;
    track.offset=Math.max(0,now-track.since)%track.loop.duration;
    track.node.stop(now+.08);
    track.node=track.fade=track.sends=null;
  }
  for(const c of channels){
    for(const {gain} of [c.bed,c.fx,c.recording]){
      gain.cancelScheduledValues(now);gain.setTargetAtTime(0,now,.018);
    }
    for(const layer of c.instruments){
      layer.bus.gain.cancelScheduledValues(now);
      layer.bus.gain.setTargetAtTime(0,now,.018);
      layer.node?.stop(now+.1);layer.node=null;
    }
    c.loop?.stop(now+.1);
    for(const node of c.bursts.keys())node.stop(now+.1);
    c.loop=null;c.holdUntil=c.duckUntil=0;
  }
  last=-1;
}

// A short ensemble of original stadium sounds. Bass membrane and shell,
// snare with a damped wire, bright cymbals and two unpitched-in-time brass
// calls. Rendered once off the animation path, with no per-frame audio nodes.
export async function terrace(seed,brass=false){
  const side=seed%2===0?1:0;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const out=new Float32Array(rate*24);
  const tau=2*Math.PI;
  function hit(at,kind,velocity,span){
    const begin=Math.floor(rate*(at*.5+.032*side+.009*random()));
    const duration=span??[.54,.2,.49,.74][kind],pitch=kind===3?265+random()*63:74+random()*10;
    let prev=0,phase=0,mid=0;
    for(let i=0;i<rate*duration;i++){
      const t=i/rate,u=t/duration,s=random()*2-1;
      mid+=.52*(s-mid);
      const fizz=(s-prev)*.55;prev=s;
      let value;
      if(kind===0){
        const a=tau*(pitch*t+.81*(1-Math.exp(-t*69)));
        value=(.83*Math.sin(a)+.59*Math.sin(1.62*a)+.38*Math.sin(2.32*a)+
          (.68*mid+.27*fizz)*Math.exp(-67*t))*Math.exp(-8.3*t);
      }else if(kind===1){
        const shell=Math.sin(tau*(190*t+.55*(1-Math.exp(-t*75))));
        value=(.67*shell*Math.exp(-13*t)+.7*mid+.54*fizz)*Math.exp(-22*t);
      }else if(kind===2){
        value=(fizz+.13*Math.sin(tau*3620*t)+.11*Math.sin(tau*5530*t))*Math.exp(-8*t);
      }else{
        // Lip attack, moving brightness and a second, slightly detuned bell.
        phase+=tau*pitch*(1-.086*Math.exp(-t*29)+.007*Math.sin(31*t)-.048*u**5)/rate;
        const rise=Math.min(1,t*16,(1-u)*5);
        const bell=phi=>Math.tanh((.97+rise)*Math.sin(phi+.58*Math.sin(phi)))+
          rise*(.32*Math.sin(3*phi)+.22*Math.sin(4*phi)+.13*Math.sin(5*phi));
        value=(bell(phase)+.65*bell(phase*1.009+.6)+.068*mid)*rise*(.81+.13*Math.sin(23*t));
      }
      out[(begin+i)%out.length]+=velocity*value*Math.min(1,t*610,(1-u)*14);
    }
  }
  for(let bar=0;bar<12;bar++){
    if(bar%2===0)await new Promise(done=>setTimeout(done,0));
    const b=4*bar;
    if(brass){
      if(bar%4===side*2){
        hit(b+.12,3,.39,.85);
        if(bar!==4)hit(b+2.5,3,.32,.25);
      }
      continue;
    }
    if(bar===7){hit(b,0,.89);hit(b,2,.28);continue}
    const accent=(bar+side)%3===0;
    hit(b,0,.74);hit(b+2,0,.62);
    if(accent)hit(b+1.5,0,.52);
    if(!side||bar%2)hit(b+3.5,0,.48);
    hit(b+1,1,.52);hit(b+3,1,.62);
    if(bar%2===side)hit(b+1,2,.28);
    if(bar%3===2||bar===6){
      for(let k=1;k<8;k++)if(k!==4)hit(b+2+k/4,1,.19+.24*random());
    }else if(accent){
      hit(b+.75,1,.28);hit(b+2.5,1,.28);
    }
  }
  // Very short reflections soften transients without a continuous hiss.
  for(let i=out.length-1;i>=0;i--){
    out[i]+=.18*out[(i+out.length-971)%out.length]+.09*out[(i+out.length-1784)%out.length];
  }
  for(let i=0;i<out.length;i++)out[i]=.88*Math.tanh(out[i]);
  return out;
}
