// Tiện ích, thông số chỉnh được, bảng vũ khí và cấu hình bot
import { CHARACTER_LIST, DEFAULT_CHARACTER, DEFAULT_MAP, DEFAULT_TUNING, MAP_LIST, DEFAULT_WEAPON, PASSIVE, SKILL, WEAPONS, WEAPON_LIST } from '@dtk/shared';
import { MAP_VISUALS } from './content.gen.js';
export const $=id=>document.getElementById(id);
export const rand=(a,b)=>a+Math.random()*(b-a);
export const rr=a=>rand(a[0],a[1]);
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const angWrap=d=>{while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;};
export const easeOut=t=>1-(1-t)*(1-t);

/* ---------------- settings ---------------- */
// gameplay tuning from the shared core, plus client-only settings (simulated ping, hit stop, mouse, volume)
export const DEF={...DEFAULT_TUNING,ping:0,hitstop:70,sens:1,volume:.6};
export const S=Object.assign({},DEF);
export const CFG={gm:'duel',diff:'med',pc:DEFAULT_CHARACTER,pw:'sword',bw:'rand',map:DEFAULT_MAP,indicator:true,tLesson:'counter',tType:'rand',tSpeed:'slow',name:''};
try{const s=JSON.parse(localStorage.getItem('dtk-settings')||'{}');Object.assign(S,s.S||{});Object.assign(CFG,s.CFG||{});}catch(e){}
// a saved weapon may have been removed from the catalog since: fall back instead of breaking the menu
if(!Object.prototype.hasOwnProperty.call(WEAPONS,CFG.pw))CFG.pw=DEFAULT_WEAPON;
if(CFG.bw!=='rand'&&!Object.prototype.hasOwnProperty.call(WEAPONS,CFG.bw))CFG.bw='rand';
if(!CHARACTER_LIST.some(c=>c.id===CFG.pc))CFG.pc=DEFAULT_CHARACTER;
if(!MAP_LIST.some(m=>m.id===CFG.map))CFG.map=DEFAULT_MAP;
/** Fill every [data-maps] selector with one button per map in the catalog. */
export function fillMapButtons(root=document){root.querySelectorAll('[data-maps]').forEach(seg=>{if(seg.dataset.filled)return;seg.dataset.filled='1';
  for(const m of MAP_LIST){const b=document.createElement('button');b.type='button';b.dataset.v=m.id;b.textContent=m.name;
    const d=MAP_VISUALS[m.id]?.desc;if(d){const s=document.createElement('small');s.textContent=d;b.appendChild(s);}seg.appendChild(b);}});}
/** Fill every [data-weapons] selector with one button per weapon in the catalog ("desc" adds the short description). */
/** Fill every [data-characters] selector with one button per character in the catalog. */
export function fillCharacterButtons(root=document){root.querySelectorAll('[data-characters]').forEach(seg=>{if(seg.dataset.filled)return;seg.dataset.filled='1';
  for(const c of CHARACTER_LIST){const b=document.createElement('button');b.type='button';b.dataset.v=c.id;b.textContent=c.name;
    // skill + passive under the name (the tooltip has the one-line descriptions)
    if(c.skill){const s=document.createElement('small');s.textContent=SKILL[c.skill].name+(c.passive?' · '+PASSIVE[c.passive].name:'');b.appendChild(s);
      b.title=SKILL[c.skill].name+': '+SKILL[c.skill].desc+(c.passive?'\n'+PASSIVE[c.passive].name+': '+PASSIVE[c.passive].desc:'');}
    seg.appendChild(b);}});}
export function fillWeaponButtons(root=document){root.querySelectorAll('[data-weapons]').forEach(seg=>{if(seg.dataset.filled)return;seg.dataset.filled='1';
  for(const w of WEAPON_LIST){const b=document.createElement('button');b.type='button';b.dataset.v=w.id;b.textContent=w.name;
    if(seg.dataset.weapons==='desc'){const s=document.createElement('small');s.textContent=w.desc;b.appendChild(s);}seg.appendChild(b);}});}
export function save(){try{localStorage.setItem('dtk-settings',JSON.stringify({S,CFG}));}catch(e){}}

/* ---------------- labels ---------------- */
export const ATK_NAME={slash:'Chém ngang',stab:'Đâm xiên',over:'Đập thẳng'};
export const KEY_OF={slash:'chuột trái',stab:'cuộn xuống',over:'cuộn lên'};
export const BOT_NAMES={easy:'Pháp Sư Xương',med:'Chiến Binh Man',hard:'Sát Thủ'};
// duel bot's character by difficulty (matches its name)
export const BOT_CHAR={easy:'kaykit-skeleton-mage',med:'kaykit-barbarian',hard:'kaykit-rogue-hooded'};
export const TABARD={easy:0x8a7a4a,med:0x4b5a78,hard:0x8e2222};
// free-for-all opponents: name, short name for the score line, tabard colour
export const FFA_BOTS=[{name:'Chiến Binh Man',short:'Man',tab:0x4b5a78,character:'kaykit-barbarian'},{name:'Đạo Tặc',short:'Đạo',tab:0x8e2222,character:'kaykit-rogue'},{name:'Pháp Sư',short:'Pháp',tab:0x8a7a4a,character:'kaykit-mage'}];
