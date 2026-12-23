import {W,H,face,shoot,ink} from "./lib.mjs"; import fs from "fs";
const M=JSON.parse(fs.readFileSync("mols.json")); const t=await ink("Science","league-gothic",[34,-22,660,254]); console.log(t);
// [molecule, centre x, centre y, scale, turn, grey]
const far=[["heme",420,100,1.9,14,"#dcdfe1"],["cholesterol",900,110,1.9,-14,"#dcdfe1"],["indigo",120,110,1.9,26,"#dcdfe1"],["heme",1330,110,1.9,-20,"#dcdfe1"]];
const near=JSON.parse(fs.readFileSync("near.json")).map(m=>[...m,"#a3a8ac"]);
const g=([n,x,y,s,r,c])=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(${-M[n].w/2} ${-M[n].h/2})" color="${c}">${M[n].svg}</g>`;
await shoot("science",`<!doctype html><style>${face("league-gothic")}*{margin:0}body{width:${W}px;height:${H}px;overflow:hidden;background:#f1f2f3}path{stroke-linecap:round!important}</style>
<svg width="${W}" height="${H}"><defs><clipPath id="c"><text x="${t.x}" y="${t.y}" font-family="league-gothic" font-size="${t.s}">Science</text></clipPath></defs><rect width="${W}" height="${H}" fill="#eff0f1"/><g>${far.map(g).join("")}</g><g>${near.map(g).join("")}</g>
<text x="${t.x}" y="${t.y}" font-family="league-gothic" font-size="${t.s}" fill="#cc1620">Science</text><g clip-path="url(#c)" opacity=".9">${near.map(([n,x,y,z,r])=>g([n,x,y,z,r,"#aa0f19"])).join("")}</g></svg>`);
