import { chromium } from "playwright-core";
import fs from "fs";
export const W=1600,H=210;
export const face=f=>`@font-face{font-family:"${f}";src:url(data:font/woff2;base64,${fs.readFileSync(`../node_modules/@fontsource/${f}/files/${f}-latin-400-normal.woff2`).toString("base64")})}`;
export async function shoot(name,html,fit){ // fit: text element sized by its real ink to fill the box
  const b=await chromium.launch({channel:"chrome"});
  const p=await b.newPage({viewport:{width:W,height:H}}); fs.writeFileSync(name+".html",html);
  await p.goto("file://"+process.cwd()+"/"+name+".html"); await p.evaluate(()=>document.fonts.ready);
  await p.waitForLoadState("networkidle"); await p.screenshot({path:`../originals/${name}.png`}); await b.close();
}
export async function ink(text,font,box){ // box:[x,y,w,h] → svg text attributes
  const b=await chromium.launch({channel:"chrome"});
  const p=await b.newPage(); await p.setContent(`<style>${face(font)}</style>`);
  const m=await p.evaluate(async([t,f])=>{await document.fonts.load(`100px "${f}"`,t);const c=document.createElement("canvas").getContext("2d");c.font=`1000px "${f}"`;const m=c.measureText(t);return [m.actualBoundingBoxLeft,m.actualBoundingBoxRight,m.actualBoundingBoxAscent,m.actualBoundingBoxDescent]},[text,font]); await b.close();
  const [l,r,a,d]=m.map(v=>v/1000),[x,y,w,h]=box,s=Math.min(w/(l+r),h/(a+d));
  return {s,x:x+(w-(l+r)*s)/2+l*s,y:y+(h-(a+d)*s)/2+a*s,w:(l+r)*s,h:(a+d)*s};
}
