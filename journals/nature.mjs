import {W,H,face,shoot,ink} from "./lib.mjs";
const t=await ink("Nature","great-vibes",[26,-22,690,256]); console.log(t);
// [plant, centre x, top y, height, turn, mirror, brightness]
const back=[
 ["belladonna",130,40,380,-14,1,.5],["comfrey",330,-10,400,8,0,.5],["foxglove",560,30,380,-6,1,.45],["belladonna",760,30,380,10,0,.5],["comfrey",960,-10,400,-8,1,.5],["belladonna",1150,40,380,-6,1,.5],["comfrey",1360,0,400,6,0,.5],["belladonna",1540,40,380,8,0,.5]];
const front=[
 ["monkshood",40,-12,430,-7,0,1],["chamomile",196,0,400,4,1,1],["poppy",150,84,370,-10,1,1],["dandelion",392,-16,410,3,0,1],["poppy",520,-14,400,8,0,1],["monkshood",640,-20,440,2,0,1],["belladonna",300,140,260,-10,1,.85],
 ["comfrey",560,110,300,8,0,.8],["foxglove",870,-22,440,-4,0,1.05],["chamomile",760,20,380,-6,0,1],["poppy",1010,8,390,-6,1,1],["chamomile",1130,-4,400,5,1,1],["dandelion",1235,-14,400,-3,1,1],["monkshood",1352,-16,440,5,1,1],["belladonna",1090,130,270,12,0,.85],
 ["foxglove",1610,-26,440,-2,0,1.05],["belladonna",1330,140,260,-12,1,.85],["chamomile",1452,24,380,-4,0,1],["belladonna",840,146,250,6,1,.85]];
const over=[];
const plant=([n,x,y,h,r,m,b,c])=>`<img src="${n}.png" style="left:${x}px;top:${y}px;height:${h}px;transform:translateX(-50%) rotate(${r}deg) scaleX(${m?-1:1});filter:brightness(${b})${c?`;clip-path:${c}`:``}">`;
await shoot("nature",`<!doctype html><style>${face("great-vibes")}*{margin:0}body{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:radial-gradient(ellipse at 50% 30%,#1c4a4c,#0c2529 75%)}
.l{position:absolute;inset:0}.l img{position:absolute;transform-origin:50% 40%}.b{filter:saturate(.55) blur(.8px);opacity:.75}.f img{}.v{background:linear-gradient(#0c252900 55%,#0a1f22cc)}svg{position:absolute;inset:0}</style>
<div class="l b">${back.map(plant).join("")}</div><div class="l f">${front.map(plant).join("")}</div><div class="l v"></div><div class="l" style="background:#0b2226;opacity:.1"></div>
<svg width="${W}" height="${H}"><defs><filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="9"/></filter><filter id="s2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2"/></filter></defs>
<g font-family="great-vibes" font-size="${t.s}"><text x="${t.x}" y="${t.y}" fill="#061417" stroke="#061417" stroke-width="16" opacity=".7" filter="url(#s)">Nature</text><text x="${t.x+2}" y="${t.y+3}" fill="#061417" stroke="#061417" stroke-width="6" opacity=".7" filter="url(#s2)">Nature</text><text x="${t.x}" y="${t.y}" fill="#fbf6e6" stroke="#fbf6e6" stroke-width="2">Nature</text></g></svg><div class="l f" style="filter:drop-shadow(0 5px 7px #0008)">${over.map(plant).join("")}</div>`);
