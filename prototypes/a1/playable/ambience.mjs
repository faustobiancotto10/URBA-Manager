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
  let peak=0;
  for(const x of out)peak=Math.max(peak,Math.abs(x));
  for(let i=0;i<out.length;i++)out[i]*=.8/peak*(cheer?Math.min(1,i/800,(out.length-1-i)/6000):1);
  return out;
}

let audio,last=-1;
const channels=[];
async function sample(seed,cheer){
  const data=await standSamples(seed,cheer);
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
        const channel={side,bed,fx,active:false};
        channels.push(channel);
        void warm(channel).catch(silence);
      }
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{silence()}
}
async function warm(c){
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
export function volume(crowd,levels,gains=[70,70]){
  if(!audio||!crowd?.total||audio.currentTime-last<.085)return;
  last=audio.currentTime;
  const multiplier=i=>(gains[i]??80)/100;
  for(const c of channels){
    const {side,bed,fx}=c;
    const ratio=((side?crowd.visitors:crowd.local)+(crowd.other??0)*.5)/crowd.total;
    const level=levels[side];
    const amount=multiplier(2)*multiplier(side)*Math.sqrt(ratio*Math.min(1,crowd.total/2400));
    const mood=Math.min(1,level);
    const base=amount*multiplier(3)*(.04+.24*mood);
    const cheers=amount*multiplier(4)*.29;
    if(!c.loop&&base&&c.murmur)c.loop=source(c,false);
    if(c.cheer&&mood>.55&&!c.active&&cheers&&last>=(c.next??0)){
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
    c.loop?.stop(now+.1);c.burst?.stop(now+.1);
    c.loop=c.burst=null;c.active=false;c.next=0;
  }
  last=-1;
}
