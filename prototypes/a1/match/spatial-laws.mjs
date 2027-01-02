export const SPATIAL_PHASE_MODEL='rugby-spatial-v1';
export const TACTICAL_SPATIAL_MODEL='rugby-spatial-v2';
export const COLLECTIVE_MODEL='rugby-spatial-v3';
export const UNIT_MODEL='rugby-spatial-v4';
export const CONTINUITY_MODEL='rugby-spatial-v5';
export const LAWS_MODEL='rugby-spatial-v6';
export const FLOW_LAWS_MODEL='rugby-spatial-v7';
export const FOOTWORK_MODEL='rugby-spatial-v8';
export const TEMPO_MODEL='rugby-spatial-v9';
export const PHASE_PLAY='rugby-spatial-v10';
export const DUELS='rugby-spatial-v11';
export const IDENTITY='rugby-spatial-v12';
export const CONSOLIDATED='rugby-spatial-v13';
export const LIVE_SPACE='rugby-spatial-v14';
export const BALANCED_XV='rugby-spatial-v15';
export const CONTACT_XV='rugby-spatial-v16';
// Pin new conversion movement separately. Existing XV16 reports replay unchanged.
export const HUDDLE_XV='rugby-spatial-v16b';
export const COVER_XV='rugby-spatial-v16c';
export const contactModel=model=>model===COVER_XV||model===CONTACT_XV||model===HUDDLE_XV;
export const variedModel=model=>model===BALANCED_XV||contactModel(model);
export const liveSpaceModel=model=>model===LIVE_SPACE||variedModel(model);
export const consolidated=model=>model===CONSOLIDATED||liveSpaceModel(model);
export const identityModel=model=>model===IDENTITY||consolidated(model);
export const duelsModel=model=>model===DUELS||identityModel(model);
export const phasePlayModel=model=>duelsModel(model)||model===PHASE_PLAY;
export const isFlowLawsModel=model=>phasePlayModel(model)||model===TEMPO_MODEL||model===FLOW_LAWS_MODEL||model===FOOTWORK_MODEL;
export const isLawsModel=model=>model===LAWS_MODEL||isFlowLawsModel(model);
export const isUnitModel=model=>isLawsModel(model)||model===UNIT_MODEL||model===CONTINUITY_MODEL;
export const isTacticalModel=model=>model===TACTICAL_SPATIAL_MODEL||model===COLLECTIVE_MODEL||isUnitModel(model);
export const isSpatialModel=model=>model===SPATIAL_PHASE_MODEL||isTacticalModel(model);
export const TICK_MS=200;
export const LENGTH=100;
export const WIDTH=70;
export const HALF_MS=2400000;
export const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const progress=(x,dir)=>dir===1?x:LENGTH-x;
export const point=(x,y)=>({x,y});
export const pitch=(x,y)=>point(clamp(x,.1,99.9),clamp(y,.1,69.9));
export const coordinates=p=>({x:Math.round(clamp(p.x,0,100)*100),y:Math.round(clamp(p.y,0,70)/70*10000)});
export const metres=p=>point(p.x/100,p.y*70/10000);
export const direction=(id,home,period)=>(id===home)===(period===1)?1:-1;
// "If in range" includes the lateral distance and the angle to the posts.
// Round to decimetres so the independent log validator reads the same mark.
export function withinPosts(x,y,sign){
  const depth=Math.round((100-progress(x,sign))*10)/10;
  const wide=Math.round(Math.abs(y-35)*10)/10;
  return depth<=45&&Math.hypot(depth,wide)+Math.max(0,wide-17)*.68<=45&&
    (wide<=24||depth>=wide*.65);
}
export const passRange=skill=>8+skill*.55;
export const kickOffside=(player,kicker,dir)=>dir*(player.x-kicker.x)>.05;
export function passIsLegal(from,to,dir,skill){
  return dir*(to.x-from.x)<=.05&&distance(from,to)<=passRange(skill)+.03;
}
export function fiftyTwentyTwo(from,end,dir,{bounced,eligible}){
  return eligible&&bounced&&progress(from.x,dir)<=50&&progress(end.x,dir)>=78&&(end.y===0||end.y===WIDTH);
}
export function kickRetreat(kick,dir){
  return dir===1?Math.min(kick.from.x-.15,kick.land.x-10):Math.max(kick.from.x+.15,kick.land.x+10);
}
