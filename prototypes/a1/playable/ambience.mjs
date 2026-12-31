// Distant speech-like syllables with independently drifting glottal pulses
// and two vowel resonances. Only handclaps use short, decaying transients.
const rate=16000;
export async function standSamples(seed,cheer=false){
  const out=new Float32Array(rate*(cheer?3:9));
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tau=Math.PI*2;
  for(let j=0;j<(cheer?80:210);j++){
    // Yield in small batches so first use doesn't stall match animation.
    if(j%8===0)await new Promise(done=>setTimeout(done,0));
    const base=cheer?random()*.85:random()*9;
    const start=Math.floor(rate*base);
    const count=Math.floor(rate*(cheer?.4+random()*1.65:.18+random()*.52));
    const pitch=(cheer?150:98)+random()**2*(cheer?210:145);
    const slope=(random()-.65)*.43;
    const f1=320+random()*465,f2=920+random()*1120;
    const a=1.88*Math.cos(tau*f1/rate),b=1.84*Math.cos(tau*f2/rate);
    const weight=.2+random()*.8;
    let phase=random(),u=0,v=0,w=0,z=0;
    for(let i=0;i<count;i++){
      const t=i/count;
      phase+=pitch*(1+slope*t+.023*Math.sin(i*.0021+j))/rate;
      const pulse=phase>=1?1:0;
      phase-=pulse;
      const low=pulse+a*u-.8836*v,high=pulse+b*w-.8464*z;
      v=u;u=low;z=w;w=high;
      out[(start+i)%out.length]+=(low+.6*high)*weight*Math.min(1,t*7,(1-t)*3);
    }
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
        const bed=audio.createGain(),fx=audio.createGain();
        bed.gain.value=fx.gain.value=0;
        bed.connect(output);fx.connect(output);
        const instruments=[0,1].map(()=>{
          const bus=audio.createGain();bus.gain.value=0;bus.connect(output);
          return {bus};
        });
        const channel={side,bed,fx,instruments,active:false};
        channels.push(channel);
        void warm(channel).catch(silence);
      }
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{silence()}
}
async function warm(c){
  await Promise.all(c.instruments.map(async(layer,i)=>{
    layer.buffer=asBuffer(await terrace(3801+c.side*303,!!i));
  }));
  c.murmur=await sample(383+c.side,false);
  c.cheer=await sample(865+c.side,true);
}
function source(c,cheer){
  const node=audio.createBufferSource();
  node.buffer=cheer?c.cheer:c.murmur;
  node.loop=!cheer;
  node.playbackRate.value=(c.side?.973:1.018)+(cheer?.055*Math.sin(last):0);
  node.connect(cheer?c.fx:c.bed);
  node.onended=()=>node.disconnect();
  node.start(0,cheer?0:last%8);
  return node;
}
export function volume(crowd,levels,gains=[70,70],event=null){
  if(!audio||!crowd?.total||audio.currentTime-last<.085)return;
  last=audio.currentTime;
  const multiplier=i=>(gains[i]??80)/100;
  for(const c of channels){
    const {side,bed,fx}=c;
    const ratio=((side?crowd.visitors:crowd.local)+(crowd.other??0)*.5)/crowd.total;
    const level=levels[side];
    const amount=multiplier(2)*multiplier(side)*Math.sqrt(ratio*Math.min(1,crowd.total/2400));
    const mood=Math.min(1,level);
    const base=amount*multiplier(3)*(.023+.095*mood);
    const cheers=amount*multiplier(4)*.78;
    for(const [i,layer] of c.instruments.entries()){
      const gain=amount*multiplier(5+i)*(i?.24:.46)*Math.min(1,mood*2.4);
      if(!layer.node&&gain&&layer.buffer){
        const node=audio.createBufferSource();
        node.buffer=layer.buffer;node.loop=true;node.connect(layer.bus);
        node.onended=()=>node.disconnect();node.start(0,last%layer.buffer.duration);
        layer.node=node;
      }
      layer.bus.gain.setTargetAtTime(gain,last,.12);
    }
    const goal=event?.type==='SCORE'&&event.side===side&&event!==c.goal;
    if(!c.loop&&base&&c.murmur)c.loop=source(c,false);
    if(c.cheer&&cheers&&mood>.55&&(goal||!c.active&&last>=(c.next??0))){
      if(goal)c.goal=event;
      c.burst?.stop(last+.06);
      c.burst=source(c,true);
      c.next=last+3.4;
    }
    c.active=!!c.cheer&&mood>.55;
    bed.gain.setTargetAtTime(base,last,.2);
    fx.gain.setTargetAtTime(cheers,last,.07);
  }
}
export function silence(){
  if(!audio||last<0)return;
  const now=audio.currentTime;
  for(const c of channels){
    for(const {gain} of [c.bed,c.fx]){
      gain.cancelScheduledValues(now);gain.setTargetAtTime(0,now,.018);
    }
    for(const layer of c.instruments){
      layer.bus.gain.cancelScheduledValues(now);
      layer.bus.gain.setTargetAtTime(0,now,.018);
      layer.node?.stop(now+.1);layer.node=null;
    }
    c.loop?.stop(now+.1);c.burst?.stop(now+.1);
    c.loop=c.burst=null;c.active=false;c.next=0;
  }
  last=-1;
}

// Single, non-melodic brass calls and percussion. Render once off the draw
// path, then loop short mono buffers. No timers or oscillators per spectator.
export async function terrace(seed,brass=false){
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const beat=.47+random()*.07;
  const out=new Float32Array(Math.round(rate*beat*48));
  const tau=2*Math.PI;
  function hit(at,kind,velocity){
    const begin=Math.floor(rate*(at*beat+.012*random()));
    const duration=[.52,.15,.55,.64][kind],pitch=kind===3?371+random()*32:56+random()*8;
    let prev=0,phase=0;
    for(let i=0;i<rate*duration;i++){
      const t=i/rate,u=t/duration,s=random()*2-1;
      const fizz=(s-prev)*.6;prev=s;
      let value;
      if(kind===0){
        const a=tau*(pitch*t+1.05*(1-Math.exp(-t*47)));
        value=(Math.sin(a)+.42*Math.sin(1.53*a)+.47*fizz*Math.exp(-130*t))*Math.exp(-8.6*t);
      }else if(kind===1){
        value=(s+.55*Math.sin(tau*185*t))*Math.exp(-32*t);
      }else if(kind===2){
        value=(fizz+.17*Math.sin(tau*3690*t)+.12*Math.sin(tau*5550*t))*Math.exp(-9*t);
      }else{
        phase+=tau*pitch*(1-.08*Math.exp(-t*32)+.008*Math.sin(34*t)-.06*u**6)/rate;
        value=(Math.sin(phase)+.52*Math.sin(phase*2)+.37*Math.sin(phase*3)+.14*Math.sin(phase*5))*
          Math.min(1,t*16,(1-u)*4)*(.81+.13*Math.sin(23*t));
      }
      out[(begin+i)%out.length]+=velocity*value*Math.min(1,t*550,(1-u)*12);
    }
  }
  for(let bar=0;bar<12;bar++){
    if(bar%2===0)await new Promise(done=>setTimeout(done,0));
    const b=4*bar;
    if(brass){
      if(bar%3===1||bar===9)hit(b+random()*.42,3,.36);
      continue;
    }
    hit(b,0,.76);hit(b+2,0,.6);
    if(random()<.72)hit(b+1.5,0,.42);
    hit(b+1,1,.45);hit(b+3,1,.54);
    if(bar%2===0)hit(b+1,2,.29);
    if(bar%3===2)for(let k=1;k<8;k++)hit(b+2+k/4,1,.18+.20*random());
    else if(random()<.6)hit(b+3.5,0,.49);
  }
  for(let i=0;i<out.length;i++)out[i]=.88*Math.tanh(out[i]);
  return out;
}
