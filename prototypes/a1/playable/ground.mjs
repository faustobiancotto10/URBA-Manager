// The whole static venue is a single world-space layer. Keep only the latest
// surface, including when scrubbing between games in the archive.
let cached;
const left=-26,top=-16,width=152,height=102;
export function groundLayer(home,away,localName,crowd,end,battery){
  const res=battery?6:11;
  const key=[home.base,home.accent,away.base,localName,crowd?.total,crowd?.visitors,crowd?.other,crowd?.capacity,end,res].join('/');
  if(cached?.key===key)return cached.surface;
  const map=document.createElement('canvas');
  map.width=width*res;map.height=height*res;
  const c=map.getContext('2d',{alpha:false});
  if(!c)return null;
  c.scale(res,res);c.translate(-left,-top);
  // Decorative variation must not consume match randomness or shimmer on replay.
  let seed=187;
  for(const ch of localName)seed=Math.imul(seed,31)+ch.charCodeAt(0);
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const oval=(color,x,y,rx,ry)=>{
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
  };
  rect('#173e34',left,top,width,height);
  // Dark canopy beyond the touchlines, with an open safety margin for officials.
  for(let i=0;i<440;i++){
    const side=random()<.5,edge=random()<.5;
    const x=side?left+random()*width:(edge?-1:1)*(end+58+random()*6)+50;
    const y=side?(edge?-1:1)*(47+random()*4)+35:top+random()*height;
    const r=1.3+random()*2.4;
    oval('#092c2b7d',x-.8,y+.9,r*1.2,r);
    oval(random()<.5?'#205540':'#275e45',x,y,r,r*.9);
    oval('#64905266',x+r*.25,y-r*.28,r*.73,r*.6);
  }
  rect('#286445',-end-4,-5,108+end*2,80);
  rect('#20704a',-end,0,100+end*2,70);
  for(let i=0;i<10;i++)rect(i%2?'#308855':'#369357',i*10,0,10.02,70);
  // Mown bands and mottling, baked at a fixed resolution in metres.
  for(let i=0;i<490;i++)rect(i%2?'#dcffb405':'#053d3105',random()*100,0,.06+random()*.54,70);
  for(let i=0;i<1900;i++){
    const x=random()*120-10,y=random()*76-3;
    oval(i%2?'#efff9508':'#00342909',x,y,.3+random()*2,.2+random()*.95);
  }
  for(let i=0;i<(battery?6000:21000);i++){
    rect(i%2?'#e2f48621':'#00332e22',random()*124-12,random()*76-3,.07+random()*.18,.09);
  }
  for(const x of [2,22,50,78,98])for(let i=0;i<130;i++){
    rect('#b69a672e',x+(random()-.5)*random()*5,30+random()*10,random()*.53,.1);
  }
  const wash=c.createLinearGradient(0,0,0,70);
  wash.addColorStop(0,'#012d361f');wash.addColorStop(.52,'#dfed8009');wash.addColorStop(1,'#07372b21');
  rect(wash,-end,0,100+2*end,70);
  // A muted home monogram at each end, outside the posts.
  for(const sign of [-1,1])for(const y of [17,53]){
    c.save();c.translate(50+sign*(50+end*.52),y);c.rotate(sign*Math.PI/2);
    c.font='900 5px sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle='#f4ffeb47';c.fillText(localName,0,0,16);c.restore();
  }
  const gate=crowd?.total??0;
  const occupancy=Math.min(.99,Math.sqrt(gate/(crowd?.capacity??3600)));
  for(const side of [-1,1]){
    const edge=side===-1?0:70;
    const rail=edge+side*4.4;
    const depth=side===-1?-5.9:0;
    rect('#102e31',-end,rail+depth,100+2*end,5.9);
    for(let j=0;j<6;j++){
      const y=rail+depth+j*.95;
      rect('#304748',-end,y,100+2*end,.62);
      rect('#51635e',-end,y,100+2*end,.11);
      for(let i=-end+.5;i<100+end;i+=.73){
        if(Math.abs(i%18)<1||random()>=occupancy)continue;
        const x=i+random()*.18,head=y+.15+random()*.21;
        const seat=(x+end)/(100+end*2)*gate;
        const visiting=seat>=gate-(crowd?.visitors??0);
        const neutral=!visiting&&seat>=(crowd?.local??gate);
        const colors=visiting?away:home;
        const shirt=!neutral&&random()<.71?(random()<.65?colors.base:colors.accent):
          ['#758795','#213345','#84918d','#c2c7b7'][Math.floor(random()*4)];
        oval(shirt,x,head+.32,.31,.29);
        oval(random()<.6?'#312b27':'#a87c59',x,head,.175,.2);
      }
    }
    rect('#142c36',-end,rail-.4,100+2*end,.8);
    rect('#d2dbcd',-end,rail-.4,100+2*end,.1);
    for(let i=-end;i<100+end-4;i+=6)rect(i%12<6?home.base:home.accent,i,rail-.23,5.9,.5);
    // Two covered technical benches, with an open corridor at halfway.
    for(const x of [34,56]){
      const y=edge+side*3.2;
      rect('#102b2e80',x-.5,y-.45,10.4,1.75);
      rect('#112c3d',x,y-.78,10,1.56);
      rect('#587887',x,y-.76,10,.22);
      rect(x===34?home.base:away.base,x,y+.4,10,.29);
      for(let n=0;n<8;n++)rect('#d7e7ed66',x+.12+1.38*n,y-.77,.09,1.2);
    }
  }
  cached={key,surface:map};
  return map;
}

export function paintGround(c,project,map){
  const [x,y]=project({x:left,y:top});
  const [u,v]=project({x:left+width,y:top});
  const [s,t]=project({x:left,y:top+height});
  c.save();
  c.transform((u-x)/map.width,(v-y)/map.width,(s-x)/map.height,(t-y)/map.height,x,y);
  c.drawImage(map,0,0);
  c.restore();
}
