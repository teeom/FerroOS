import{svgEl}from'../../lib/dom.js?v=cb390002';const QR_M_SPECS=[null,[10,1,16,0,0,[]],[16,1,28,0,0,[6,18]],[26,1,44,0,0,[6,22]],[18,2,32,0,0,[6,26]],[24,2,43,0,0,[6,30]],[16,4,27,0,0,[6,34]],[18,4,31,0,0,[6,22,38]],[22,2,38,2,39,[6,24,42]],[22,3,36,2,37,[6,26,46]],[26,4,43,1,44,[6,28,50]]];const GF_EXP=new Uint8Array(512);const GF_LOG=new Uint8Array(256);(()=>{let x=1;for(let i=0;i<255;i++){GF_EXP[i]=x;GF_LOG[x]=i;x<<=1;if(x&0x100)x^=0x11d}
for(let i=255;i<512;i++)GF_EXP[i]=GF_EXP[i-255]})();function gfMul(a,b){return a===0||b===0?0:GF_EXP[GF_LOG[a]+GF_LOG[b]]}
function rsGenerator(deg){let poly=[1];for(let i=0;i<deg;i++){const next=new Array(poly.length+1).fill(0);const root=GF_EXP[i];for(let j=0;j<poly.length;j++){next[j]^=poly[j];next[j+1]^=gfMul(poly[j],root);}
poly=next}
return poly}
function rsEncode(data,ecLen){const gen=rsGenerator(ecLen);const rem=new Uint8Array(ecLen);for(let i=0;i<data.length;i++){const factor=data[i]^rem[0];for(let j=0;j<ecLen-1;j++)rem[j]=rem[j+1];rem[ecLen-1]=0;if(factor!==0){for(let j=0;j<ecLen;j++)rem[j]^=gfMul(gen[j+1],factor);}}
return rem}
function toUtf8Bytes(str){if(typeof TextEncoder!=='undefined')return Array.from(new TextEncoder().encode(String(str)));const out=[];for(let i=0;i<str.length;i++){let c=str.charCodeAt(i);if(c<0x80)out.push(c);else if(c<0x800)out.push(0xc0|(c>>6),0x80|(c&0x3f));else if(c>=0xd800&&c<=0xdbff&&i+1<str.length){const c2=str.charCodeAt(++i);const cp=0x10000+(((c&0x3ff)<<10)|(c2&0x3ff));out.push(0xf0|(cp>>18),0x80|((cp>>12)&0x3f),0x80|((cp>>6)&0x3f),0x80|(cp&0x3f));}else{out.push(0xe0|(c>>12),0x80|((c>>6)&0x3f),0x80|(c&0x3f));}}
return out}
function formatBitsM(mask){const data=mask&7;let rem=data<<10;for(let i=14;i>=10;i--){if((rem>>i)&1)rem^=0x537<<(i-10);}
return((data<<10)|rem)^0x5412}
function versionBits(ver){let rem=ver<<12;for(let i=17;i>=12;i--){if((rem>>i)&1)rem^=0x1f25<<(i-12);}
return(ver<<12)|rem}
function buildCodewords(bytes){let ver=0;for(let v=1;v<QR_M_SPECS.length;v++){const[,b1,d1,b2,d2]=QR_M_SPECS[v];const capBytes=b1*d1+b2*d2;const hdrBits=4+(v<=9?8:16);if(hdrBits+bytes.length*8<=capBytes*8){ver=v;break}}
if(!ver)return null;const[ecLen,b1,d1,b2,d2]=QR_M_SPECS[ver];const capBytes=b1*d1+b2*d2;const bits=[];const pushBits=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>i)&1);};pushBits(0b0100,4);pushBits(bytes.length,ver<=9?8:16);for(const b of bytes)pushBits(b,8);const term=Math.min(4,capBytes*8-bits.length);for(let i=0;i<term;i++)bits.push(0);while(bits.length%8!==0)bits.push(0);const data=[];for(let i=0;i<bits.length;i+=8){let v=0;for(let j=0;j<8;j++)v=(v<<1)|bits[i+j];data.push(v);}
for(let i=0;data.length<capBytes;i++)data.push(i%2===0?0xec:0x11);const dataBlocks=[];const ecBlocks=[];let off=0;for(let i=0;i<b1;i++){const blk=data.slice(off,off+d1);off+=d1;dataBlocks.push(blk);ecBlocks.push(rsEncode(blk,ecLen));}
for(let i=0;i<b2;i++){const blk=data.slice(off,off+d2);off+=d2;dataBlocks.push(blk);ecBlocks.push(rsEncode(blk,ecLen));}
const codewords=[];const maxD=Math.max(d1,d2);for(let i=0;i<maxD;i++){for(const blk of dataBlocks)if(i<blk.length)codewords.push(blk[i]);}
for(let i=0;i<ecLen;i++){for(const ec of ecBlocks)codewords.push(ec[i]);}
return{ver,codewords}}
function maskBit(mask,r,c){switch(mask){case 0:return(r+c)%2===0;case 1:return r%2===0;case 2:return c%3===0;case 3:return(r+c)%3===0;case 4:return((r>>1)+Math.floor(c /3))%2===0;case 5:return((r*c)%2)+((r*c)%3)===0;case 6:return((((r*c)%2)+((r*c)%3))%2)===0;default:return((((r+c)%2)+((r*c)%3))%2)===0}}
function penaltyScore(grid,size){let score=0;for(let r=0;r<size;r++){let run=1;for(let c=1;c<size;c++){if(grid[r][c]===grid[r][c-1])run++;else{if(run>=5)score+=3+(run-5);run=1}}
if(run>=5)score+=3+(run-5);}
for(let c=0;c<size;c++){let run=1;for(let r=1;r<size;r++){if(grid[r][c]===grid[r-1][c])run++;else{if(run>=5)score+=3+(run-5);run=1}}
if(run>=5)score+=3+(run-5);}
let dark=0;for(let r=0;r<size;r++){for(let c=0;c<size;c++){const v=grid[r][c];if(v)dark++;if(r+1<size&&c+1<size&&v===grid[r][c+1]&&v===grid[r+1][c]&&v===grid[r+1][c+1]){score+=3}}}
const pct=Math.abs((dark*100)/(size*size)-50);score+=Math.floor(pct /5)*10;return score}
export function encodeQrMatrix(text){const bytes=toUtf8Bytes(String(text||''));const built=buildCodewords(bytes);if(!built)return null;const{ver,codewords}=built;const size=17+4*ver;const align=QR_M_SPECS[ver][5];const base=Array.from({length:size},()=>new Uint8Array(size));const func=Array.from({length:size},()=>new Uint8Array(size));const setFunc=(r,c,v)=>{if(r>=0&&r<size&&c>=0&&c<size){base[r][c]=v?1:0;func[r][c]=1}};const drawFinder=(tr,tc)=>{for(let dr=-1;dr<=7;dr++){for(let dc=-1;dc<=7;dc++){const r=tr+dr,c=tc+dc;const inOuter=dr>=0&&dr<=6&&dc>=0&&dc<=6;const dark=inOuter&&(dr===0||dr===6||dc===0||dc===6||(dr>=2&&dr<=4&&dc>=2&&dc<=4));setFunc(r,c,dark);}}};drawFinder(0,0);drawFinder(0,size-7);drawFinder(size-7,0);for(let i=8;i<size-8;i++){setFunc(6,i,i%2===0);setFunc(i,6,i%2===0);}
for(const ar of align){for(const ac of align){if(func[ar][ac])continue;for(let dr=-2;dr<=2;dr++){for(let dc=-2;dc<=2;dc++){setFunc(ar+dr,ac+dc,Math.max(Math.abs(dr),Math.abs(dc))!==1);}}}}
for(let i=0;i<9;i++){if(i!==6){func[8][i]=1;func[i][8]=1}}
for(let i=0;i<8;i++){func[8][size-1-i]=1;func[size-1-i][8]=1}
setFunc(size-8,8,1);if(ver>=7){const vb=versionBits(ver);for(let i=0;i<18;i++){const bit=(vb>>i)&1;const r=Math.floor(i /3);const c=size-11+(i%3);setFunc(r,c,bit);setFunc(c,r,bit);}}
let bitIdx=0;const totalBits=codewords.length*8;for(let right=size-1;right>=1;right-=2){if(right===6)right=5;const upward=(((size-1-right)>>1)&1)===0;for(let step=0;step<size;step++){const r=upward?size-1-step:step;for(let dx=0;dx<2;dx++){const c=right-dx;if(func[r][c])continue;const bit=bitIdx<totalBits?(codewords[bitIdx>>3]>>(7-(bitIdx&7)))&1:0;base[r][c]=bit;bitIdx++}}}
let bestGrid=null;let bestScore=Infinity;for(let mask=0;mask<8;mask++){const g=base.map((row,r)=>row.map((v,c)=>(func[r][c]?v:(maskBit(mask,r,c)?v^1:v))));const fb=formatBitsM(mask);for(let i=0;i<6;i++)g[8][i]=(fb>>(14-i))&1;g[8][7]=(fb>>8)&1;g[8][8]=(fb>>7)&1;g[7][8]=(fb>>6)&1;for(let i=0;i<6;i++)g[5-i][8]=(fb>>(5-i))&1;for(let i=0;i<7;i++)g[size-1-i][8]=(fb>>(14-i))&1;for(let i=0;i<8;i++)g[8][size-8+i]=(fb>>(7-i))&1;const sc=penaltyScore(g,size);if(sc<bestScore){bestScore=sc;bestGrid=g}}
return{size,version:ver,matrix:bestGrid}}
function escapeWifiField(val){return String(val??'').replace(/([\\;,:"])/g,'\\$1');}
export function formatWifiQrPayload(ssid,password='',encryption='sae-mixed',hidden=false){const enc=String(encryption||'').trim().toLowerCase();const isOpen=enc==='none'||enc==='owe'||!password;const auth=isOpen?'nopass':enc==='wep'?'WEP':'WPA';const parts=[`T:${auth}`,`S:${escapeWifiField(ssid)}`];if(!isOpen)parts.push(`P:${escapeWifiField(password)}`);if(hidden)parts.push('H:true');return`WIFI:${parts.join(';')};;`}
export function renderQrSvg(text,pixelSize=196){const qr=encodeQrMatrix(text);if(!qr)return null;const qz=4;const dim=qr.size+qz*2;const segs=[];for(let r=0;r<qr.size;r++){let run=0;for(let c=0;c<=qr.size;c++){if(c<qr.size&&qr.matrix[r][c]){run++}else if(run>0){segs.push(`M${c-run+qz},${r+qz}h${run}v1h-${run}z`);run=0}}}
return svgEl('svg',{class:'ov-qr-svg',width:pixelSize,height:pixelSize,viewBox:`0 0 ${dim} ${dim}`,role:'img','aria-label':'Wi-Fi 扫码连网二维码','shape-rendering':'crispEdges'},svgEl('rect',{x:0,y:0,width:dim,height:dim,fill:'#FFFFFF',rx:2}),svgEl('path',{d:segs.join(''),fill:'#0F172A'}));}
