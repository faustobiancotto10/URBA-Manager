// Non-musical, band-limited crowd noise. Created only after user interaction.
let audio,channels=[];
export function unlock(){
  try{
    if(!audio){
      const Audio=window.AudioContext??window.webkitAudioContext;
      if(!Audio)return;
      audio=new Audio();
      const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
      const signal=buffer.getChannelData(0);
      let v=383;
      for(let i=0;i<signal.length;i++){
        v=(Math.imul(v,1664525)+1013904223)>>>0;
        signal[i]=v/2147483648-1;
      }
      for(const side of [0,1]){
        const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
        source.buffer=buffer;source.loop=true;filter.type='bandpass';filter.frequency.value=side?790:610;
        filter.Q.value=.75;gain.gain.value=0;
        source.connect(filter).connect(gain);
        if(audio.createStereoPanner){
          const pan=audio.createStereoPanner();pan.pan.value=side?.52:-.52;gain.connect(pan).connect(audio.destination);
        }else gain.connect(audio.destination);
        source.start(0,side);channels.push({gain:gain.gain,filter,buffer});
      }
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{silence()}
}
let last=-1;
export function volume(crowd,levels,gains=[70,70]){
  if(!audio||!crowd?.total||audio.currentTime-last<.085)return;
  last=audio.currentTime;
  channels.forEach(({gain,filter,buffer},side)=>{
    const ratio=((side?crowd.visitors:crowd.local)+(crowd.other??0)*.5)/crowd.total;
    const level=levels[side];
    const value=.23*gains[side]/100*Math.sqrt(ratio*Math.min(1,crowd.total/2400))*level;
    // Short, unpitched transients on loud reactions, with independent stereo levels.
    if(level>.55&&value>.006){
      const pop=audio.createBufferSource(),env=audio.createGain(),band=audio.createBiquadFilter();
      pop.buffer=buffer;band.type='bandpass';band.frequency.value=last%1<.14?118:1850;
      band.Q.value=1.25;
      env.gain.value=.38;
      env.gain.exponentialRampToValueAtTime(.001,last+.11);
      pop.connect(band).connect(env).connect(filter);
      pop.start(last,last%2,.12);
    }
    gain.setTargetAtTime(value,last,.12);
    filter.frequency.setTargetAtTime(490+level*720+side*90,last,.16);
  });
}
export function silence(){
  if(!audio)return;
  for(const {gain} of channels){
    gain.cancelScheduledValues(audio.currentTime);gain.setTargetAtTime(0,audio.currentTime,.024);
  }
  last=-1;
}
