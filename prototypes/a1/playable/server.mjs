import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url);
const types={mp3:'audio/mpeg',webmanifest:'application/manifest+json',webp:'image/webp',woff2:'font/woff2',txt:'text/plain',html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8',ts:'text/javascript; charset=utf-8'};
const served=new Set([...['1','2','3','4','5','6','7','8','try'].map(id=>'/playable/media/tribuna-'+id+'.mp3'),'/playable/media/tribuna-metales.mp3','/playable/media/tribuna-bombos.mp3','/players/development.mjs','/players/positions.mjs','/match/contact.mjs','/players/ratings.mjs','/club/business.mjs','/club/support.mjs','/club/evolution.mjs','/club/press.mjs','/playable/body-language.mjs','/playable/ambience.mjs','/playable/touchline.mjs','/playable/portraits.mjs','/club/identity.mjs','/club/life.mjs','/club/community.mjs','/club/staff.mjs','/club/week.mjs','/club/microcycle.mjs','/playable/treasury.mjs','/playable/camp.mjs','/match/playbook.mjs','/match/strategy.mjs','/playable/board.mjs','/playable/choices.mjs','/playable/worker.mjs','/playable/career-runner.mjs','/playable/media/club.webp','/playable/media/barlow.woff2','/playable/media/OFL.txt','/playable/index.html','/playable/media/game.webmanifest','/playable/style.css','/playable/app.mjs','/playable/coaching.mjs','/playable/desk.mjs','/playable/community.mjs','/playable/reference.mjs','/competition/top14-data.mjs','/competition/top14-squads.mjs','/competition/playoffs.mjs','/competition/season.mjs','/competition/rules.mjs','/playable/ground.mjs','/playable/pitch.mjs','/playable/athlete.mjs','/playable/replay.mjs','/playable/match-motion.mjs','/playable/club-media.mjs','/deterministic.ts','/persistence/envelope.mjs','/persistence/indexeddb.mjs','/sport-validation.mjs','/match/spatial-laws.mjs','/match/decision.mjs','/match/collective.mjs','/match/unit.mjs','/match/continuity.mjs','/match/place-kick.mjs','/match/discipline.mjs','/match/penalty.mjs','/match/pods.mjs','/match/set-play.mjs','/match/world.mjs','/match/ball-physics.mjs','/match/duels.mjs','/match/reading.mjs','/match/stride.mjs','/players/rugby-profile.mjs','/match/spatial-validation.mjs','/match/spatial.mjs','/match/highlights.mjs','/integration/confirm.mjs','/competition/catalog.mjs','/competition/urba-ratings.mjs','/competition/urba-results-2024-26.mjs','/match/versions.mjs','/match/engine.mjs','/players/cycle.mjs','/players/academy.mjs','/players/academy-league.mjs','/club/finances.mjs','/career/career.mjs']);
export function makeServer({appTransform}={}){return createServer(async(req,res)=>{
 try{const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'){res.writeHead(302,{Location:'/playable/index.html'}).end();return}
 if(p==='/favicon.ico'){res.writeHead(204).end();return}
 if(!served.has(p)){res.writeHead(404).end();return}
 let source=await readFile(new URL(p.slice(1),root),p.endsWith('.mp3')||p.endsWith('.webp')||p.endsWith('.woff2')?null:'utf8');
 if(p==='/playable/app.mjs'&&appTransform)source=appTransform(source);
 const ext=p.split('.').at(-1);if(ext==='ts')source=stripTypeScriptTypes(source);
 res.writeHead(200,{'Content-Type':types[ext],'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; img-src 'self' https://urba.org.ar; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}).end(source);
 }catch(e){res.writeHead(500).end('Error de servidor local')}
})}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT??4173);
 const host=process.env.URBA_HOST??'127.0.0.1';
 makeServer().listen(port,host,()=>console.log('URBA local escuchando en '+host+':'+port));
}
