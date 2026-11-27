import type {Save} from './storage';
let ctx:AudioContext|undefined;
export function unlock(){ctx??=new AudioContext();void ctx.resume()}
export function tone(s:Save,hz:number,duration=.18,delay=0,music=false){if(s.mute||!ctx||document.hidden)return;const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=music?'sine':'triangle';o.frequency.value=hz;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,(music?s.music*.035:s.volume*.12)),t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+duration+.02)}
export function chime(s:Save,combo=0){[1,1.25,1.5].forEach((v,i)=>tone(s,(360+combo*25)*v,.28,i*.09))}
