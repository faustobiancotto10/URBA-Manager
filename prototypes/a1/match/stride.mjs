import {clamp} from './spatial-laws.mjs';

// Seconds from commitment. Sampling the same support cycle in the solver
// and the rig keeps the braking impulse under the foot that produces it.
export const cycle={IN_OUT:1.28,OUT_IN:1.18,STOP_GO:1.32,SIDE_STEP:1.12,DOUBLE_STEP:1.48,GOOSE_STEP:1.22,BODY_FEINT:.98,PACE:1.04,SWERVE:1.15,DUMMY_PASS:.95};
const ramp=(a,b,t)=>clamp((t-a)/(b-a),0,1);
function pulse(a,b,c,t){
  const u=t<b?ramp(a,b,t):1-ramp(b,c,t);
  return u*u*(3-2*u);
}
export function strideAt(move,t,loaded=false){
  if(loaded&&move==='SIDE_STEP'){
    const load=pulse(0,.22,.43,t),push=pulse(.18,.47,.83,t),burst=pulse(.44,.75,1.12,t);
    return {foot:1,load,push,hop:0,reach:0,land:0,check:0,burst,lateral:push*2.35-load*.39,
      pace:clamp(.96-load*.85-push*.14+burst*.2,.13,1.16),boost:1+.85*Math.max(load,push,burst)};
  }
  if(move==='IN_OUT'||move==='OUT_IN'||move==='STOP_GO'){
    const stop=move==='STOP_GO',delay=move==='IN_OUT'?.39:.31;
    const check=stop?pulse(0,.36,.62,t):0;
    const sell=stop?0:pulse(0,.19,delay+.05,t);
    const load=stop?0:pulse(.13,delay,delay+.22,t);
    const push=stop?0:pulse(delay-.04,delay+.23,delay+.57,t);
    const burst=pulse(stop?.41:delay+.1,stop?.76:delay+.44,cycle[move],t);
    return {foot:1,load,push,hop:0,reach:0,land:0,check,burst,sell,
      lateral:stop?0:push*(move==='IN_OUT'?1.27:1.54)-sell*.72,
      pace:clamp(.95-check*.86-load*.49+burst*.22,.09,1.17),boost:1+Math.max(load,push,check,burst)*.84};
  }
  const double=move==='DOUBLE_STEP',early=double&&t<.42;
  const side=move==='SIDE_STEP'||double;
  const hitch=move==='GOOSE_STEP',feint=move==='BODY_FEINT';
  const local=double&&!early?t-.42:t;
  const foot=early?-1:1;
  const load=side?pulse(0,early?.1:.18,early?.21:.36,local):
    feint?pulse(0,.15,.32,t)*.8:0;
  const push=side?pulse(early?.1:.18,early?.25:.42,early?.42:.75,local):
    feint?pulse(.15,.31,.56,t)*.64:0;
  const hop=hitch?Math.min(ramp(.025,.22,t),1-ramp(.405,.535,t)):0;
  const reach=hitch?pulse(.145,.37,.55,t):0;
  const land=hitch?pulse(.424,.55,.71,t):0;
  const check=move==='PACE'?pulse(0,.19,.38,t):0;
  const burst=side&&!early?pulse(.36,.68,1.07,local):hitch?pulse(.5,.76,1.34,t):
    feint||move==='PACE'?pulse(.27,.57,.98,t):0;
  const brake=side?load:hop*.65+land*.83+check+load*.43;
  const lateral=side?foot*(push*1.48-.35*load):hitch?.09+.5*land+.2*burst:
    feint?push*.83:move==='SWERVE'?.48*pulse(0,.42,1.15,t):
    move==='DUMMY_PASS'?-.26*pulse(0,.18,.4,t)+.55*pulse(.26,.49,.9,t):.06;
  return {foot,load,push,hop,reach,land,check,burst,lateral,
    pace:clamp(.96-.66*brake+.21*burst-.16*push,.26,1.17),
    boost:clamp(1+brake+push+.76*burst,1,1.85)};
}
