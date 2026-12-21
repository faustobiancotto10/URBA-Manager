import {clamp} from './spatial-laws.mjs';

// Seconds from commitment. Sampling the same support cycle in the solver
// and the rig keeps the braking impulse under the foot that produces it.
export const cycle={SIDE_STEP:1.12,DOUBLE_STEP:1.48,GOOSE_STEP:1.22,BODY_FEINT:.98,PACE:1.04,SWERVE:1.15,DUMMY_PASS:.95};
const ramp=(a,b,t)=>clamp((t-a)/(b-a),0,1);
function pulse(a,b,c,t){
  const u=t<b?ramp(a,b,t):1-ramp(b,c,t);
  return u*u*(3-2*u);
}
export function strideAt(move,t){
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
