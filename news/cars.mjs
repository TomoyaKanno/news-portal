// A car nobody has seen yet: dark studio, a few edges of light, no real model.
import {chromium} from "playwright-core"; import fs from "fs";
const body="M770 226 C764 194 766 166 777 147 C783 134 791 121 807 113 C872 84 944 39 1052 27 C1122 19 1178 26 1228 50 C1264 68 1292 91 1320 105 C1402 110 1484 122 1530 146 C1557 161 1567 182 1567 226 L1489 226 A74 74 0 0 0 1341 226 L989 226 A74 74 0 0 0 841 226 Z";
const roof="M779 143 C785 131 792 121 807 113 C872 84 944 39 1052 27 C1122 19 1178 26 1228 50 C1264 68 1292 91 1320 105 C1402 110 1484 122 1530 146";
const glass="M866 107 C934 64 1003 46 1066 43 C1130 40 1174 49 1211 69 C1237 83 1257 96 1271 107 C1130 114 985 116 866 107 Z";
const wheel=(x)=>`<circle cx="${x}" cy="226" r="66" fill="#050507"/><circle cx="${x}" cy="226" r="54" fill="url(#rim)"/>${Array.from({length:10},(_,i)=>`<path d="M${x-3.2} 226 L${x-5.5} 176 L${x+5.5} 176 L${x+3.2} 226Z" fill="#7d766c" opacity=".38" transform="rotate(${i*36} ${x} 226)"/>`).join("")}<circle cx="${x}" cy="226" r="54" fill="none" stroke="#d9d2c6" stroke-width="1.8" opacity=".55"/><path d="M${x-74} 226 A74 74 0 0 1 ${x+74} 226" fill="none" stroke="#f0e8da" stroke-width="1.6" opacity=".28"/>`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="210" viewBox="0 0 1600 210"><defs>
<linearGradient id="bg"><stop offset="0" stop-color="#0c0b0d"/><stop offset=".44" stop-color="#0f0d0f"/><stop offset=".72" stop-color="#2b211d"/><stop offset="1" stop-color="#1a1413"/></linearGradient>
<radialGradient id="soft"><stop offset="0" stop-color="#d98a52" stop-opacity=".62"/><stop offset=".45" stop-color="#a4542f" stop-opacity=".28"/><stop offset="1" stop-color="#5a2a1a" stop-opacity="0"/></radialGradient>
<linearGradient id="paint" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3a3431"/><stop offset=".4" stop-color="#1c1919"/><stop offset=".56" stop-color="#2e2826"/><stop offset=".74" stop-color="#141213"/><stop offset="1" stop-color="#0a090a"/></linearGradient>
<linearGradient id="shine"><stop offset="0" stop-color="#ffb58a" stop-opacity=".25"/><stop offset=".22" stop-color="#ffe7cf" stop-opacity=".75"/><stop offset=".46" stop-color="#fffaf2"/><stop offset=".7" stop-color="#fff1df" stop-opacity=".85"/><stop offset="1" stop-color="#ffe3c4" stop-opacity=".55"/></linearGradient>
<linearGradient id="belt"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#ffe9d2" stop-opacity=".5"/><stop offset=".72" stop-color="#fff6ea" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>
<linearGradient id="pane" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#17120f"/><stop offset=".45" stop-color="#5a4236"/><stop offset=".56" stop-color="#1b1513"/><stop offset="1" stop-color="#0c0a0a"/></linearGradient>
<radialGradient id="rim"><stop offset="0" stop-color="#5b544c"/><stop offset=".3" stop-color="#1c1a19"/><stop offset="1" stop-color="#2b2724"/></radialGradient>
<filter id="b2" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="2"/></filter><filter id="b7" x="-40%" y="-200%" width="180%" height="500%"><feGaussianBlur stdDeviation="8"/></filter><filter id="b30" x="-80%" y="-200%" width="260%" height="500%"><feGaussianBlur stdDeviation="26"/></filter>
<clipPath id="car"><path d="${body}"/></clipPath></defs>
<rect width="1600" height="210" fill="url(#bg)"/><ellipse cx="1150" cy="70" rx="470" ry="150" fill="url(#soft)"/>
<ellipse cx="1170" cy="212" rx="470" ry="16" fill="#000" opacity=".5" filter="url(#b7)"/>
<path d="${body}" fill="url(#paint)"/>
<g clip-path="url(#car)"><path d="M800 131 C960 119 1260 119 1540 150" fill="none" stroke="url(#belt)" stroke-width="13" opacity=".34" filter="url(#b7)"/><path d="M800 131 C960 119 1260 119 1540 150" fill="none" stroke="url(#belt)" stroke-width="1.8"/>
<path d="M985 187 C1090 176 1250 177 1345 188" fill="none" stroke="#ffe9d2" stroke-width="1.4" opacity=".42"/><path d="M985 187 C1090 176 1250 177 1345 188" fill="none" stroke="#ffcfa3" stroke-width="12" opacity=".16" filter="url(#b7)"/>
<path d="M1330 113 C1410 118 1478 128 1520 145" fill="none" stroke="#ffe9d2" stroke-width="7" opacity=".3" filter="url(#b2)"/></g>
<path d="${glass}" fill="url(#pane)"/><path d="${glass}" fill="none" stroke="#fff2e2" stroke-width="1.1" opacity=".45"/><path d="M1078 43 L1092 112 L1101 112 L1088 42Z" fill="#0b0909"/>
<path d="M1016 128 C1018 160 1012 190 1002 208 M1196 128 C1204 160 1206 190 1204 208" fill="none" stroke="#000" stroke-width="1.6" opacity=".7"/>
${wheel(915)}${wheel(1415)}
<path d="${roof}" fill="none" stroke="#ffb27d" stroke-width="9" opacity=".5" filter="url(#b7)"/><path d="${roof}" fill="none" stroke="url(#shine)" stroke-width="2.6"/>
<path d="M778 150 C796 138 822 132 852 131" fill="none" stroke="#ff2d1a" stroke-width="14" opacity=".7" filter="url(#b7)"/><path d="M779 149 C797 138 822 133 850 132" fill="none" stroke="#ff5a42" stroke-width="3.6" stroke-linecap="round"/>
<ellipse cx="1566" cy="168" rx="120" ry="34" fill="#fff0d6" opacity=".34" filter="url(#b30)"/>
<path d="M1474 143 C1505 147 1532 154 1552 167" fill="none" stroke="#fff3dc" stroke-width="16" opacity=".85" filter="url(#b7)"/><path d="M1474 143 C1505 147 1532 154 1552 167" fill="none" stroke="#fffdf7" stroke-width="4.6" stroke-linecap="round"/><path d="M1552 167 C1557 174 1559 184 1559 196" fill="none" stroke="#fffdf7" stroke-width="3.2" stroke-linecap="round"/>
</svg>`;
fs.writeFileSync("cars.html",`<body style="margin:0;background:#000">${svg}`);
const b=await chromium.launch({channel:"chrome"}); const p=await b.newPage({viewport:{width:1600,height:210},deviceScaleFactor:2}); await p.goto("file://"+process.cwd()+"/cars.html"); await p.waitForTimeout(200); await p.screenshot({path:"cars2x.png"}); await b.close();
