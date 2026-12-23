import {chromium} from "playwright-core"; import fs from "fs";
const img="data:image/png;base64,"+fs.readFileSync("wafer-strip.png").toString("base64");
const cx=1190; // lens axis
const barrel=(w,y0,y1,ry,fill)=>`<path d="M${cx-w/2} ${y0} V${y1} A${w/2} ${ry} 0 0 0 ${cx+w/2} ${y1} V${y0} Z" fill="url(#${fill})"/><path d="M${cx-w/2} ${y1} A${w/2} ${ry} 0 0 0 ${cx+w/2} ${y1}" fill="none" stroke="#ffd9a0" stroke-opacity=".55" stroke-width="1.6"/>`;
const steel=(id,a)=>`<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#0d1018"/><stop offset=".1" stop-color="#2b3242"/><stop offset=".26" stop-color="${a}"/><stop offset=".36" stop-color="#5b6478"/><stop offset=".62" stop-color="#1b202c"/><stop offset=".88" stop-color="#2f2a28"/><stop offset=".96" stop-color="#b98242"/><stop offset="1" stop-color="#5a3c18"/></linearGradient>`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="210" viewBox="0 0 1600 210"><defs>${steel("s1","#aab4c8")}${steel("s2","#d5dcea")}${steel("s3","#8f99ae")}
<linearGradient id="beam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#cbbcff" stop-opacity=".95"/><stop offset=".55" stop-color="#a48bff" stop-opacity=".62"/><stop offset="1" stop-color="#e9e2ff" stop-opacity=".95"/></linearGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#fff"/><stop offset=".18" stop-color="#cfc0ff" stop-opacity=".85"/><stop offset=".5" stop-color="#7a5cff" stop-opacity=".35"/><stop offset="1" stop-color="#4a2cff" stop-opacity="0"/></radialGradient>
<filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter><filter id="b14" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="15"/></filter><filter id="b1"><feGaussianBlur stdDeviation=".7"/></filter></defs>
<rect width="1600" height="210" fill="#0a0d17"/><image href="${img}" width="1600" height="210" style="mix-blend-mode:lighten"/>
<g style="mix-blend-mode:multiply"><ellipse cx="${cx+8}" cy="112" rx="190" ry="26" fill="#000" opacity=".55" filter="url(#b14)"/></g>
<g style="mix-blend-mode:screen"><ellipse cx="${cx-6}" cy="137" rx="260" ry="50" fill="url(#pool)" opacity=".9"/>
<path d="M${cx-56} 66 L${cx-82} 131 L${cx+58} 141 L${cx+56} 66 Z" fill="url(#beam)" filter="url(#b4)" opacity=".8"/>
<path d="M${cx-44} 66 L${cx-70} 130 L${cx+50} 140 L${cx+44} 66 Z" fill="url(#beam)" filter="url(#b1)"/></g>
<path d="M${cx-70} 127 L${cx+58} 130 L${cx+48} 146 L${cx-82} 143 Z" fill="#fff" filter="url(#b1)"/>
<g style="mix-blend-mode:screen"><path d="M${cx-70} 127 L${cx+58} 130 L${cx+48} 146 L${cx-82} 143 Z" fill="#b9a4ff" filter="url(#b14)"/></g>
<ellipse cx="${cx}" cy="69" rx="50" ry="8" fill="#d9ccff" filter="url(#b4)"/>
${barrel(108,-10,64,7,"s1")}${barrel(160,-10,50,10,"s2")}${barrel(236,-10,33,13,"s1")}${barrel(330,-10,12,17,"s3")}
${[[160,43,10],[236,25,13],[236,20,13]].map(([w,y,r])=>`<path d="M${cx-w/2} ${y} A${w/2} ${r} 0 0 0 ${cx+w/2} ${y}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.4"/>`).join("")}
</svg>`;
fs.writeFileSync("rap.html",`<body style="margin:0;background:#05060a">${svg}`);
const b=await chromium.launch({channel:"chrome"}); const p=await b.newPage({viewport:{width:1600,height:210},deviceScaleFactor:2}); await p.goto("file://"+process.cwd()+"/rap.html"); await p.waitForTimeout(300); await p.screenshot({path:"rap2x.png"}); await b.close();
