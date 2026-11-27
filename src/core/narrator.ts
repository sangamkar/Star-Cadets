import type {Save} from './storage';
import {pack,asset} from './familyPack';
let clip:HTMLAudioElement|undefined;
export function silence(){clip?.pause();window.speechSynthesis?.cancel()}
export function speak(s:Save,id:string,line:string){silence();if(s.mute)return;function voice(){if(!window.speechSynthesis)return;const voices=speechSynthesis.getVoices().filter(v=>v.localService);const v=voices.find(v=>v.name===s.voice)||voices.find(v=>v.lang.startsWith('en'))||voices[0];if(!v)return;const u=new SpeechSynthesisUtterance(line);u.voice=v;u.rate=s.rate;u.volume=s.volume;speechSynthesis.speak(u)}const path=asset(pack.lines?.[id]);if(path){clip=new Audio(path);clip.volume=s.volume;void clip.play().catch(voice)}else voice()}
