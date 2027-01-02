import{h}from'./dom.js?v=cb390002';export function isUserBusyIn(root,ctx){if(typeof document!=='undefined'&&document.hidden)return true;const st=ctx?.store?.getState?.();if(ctx?.api?.isReplayMode?.()||st?.viewMode==='replay')return true;if(st?.auth?.checked&&st?.auth?.authenticated===false)return true;if(st?.modal?.open||st?.drawer?.open||st?.cmdkOpen)return true;if(root&&typeof root._sseBusy==='function'&&root._sseBusy())return true;if(typeof document!=='undefined'&&root&&document.activeElement&&root.contains?.(document.activeElement)){const tag=String(document.activeElement.tagName||'').toUpperCase();if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return true}
if(typeof window!=='undefined'&&typeof window.getSelection==='function'){try{const sel=window.getSelection();if(sel&&!sel.isCollapsed&&String(sel.toString()||'').trim()){if(!root||!sel.anchorNode||root.contains?.(sel.anchorNode))return true}}catch(_){}}
return false}
export function preserveUiState(container,fn){if(!container||typeof container.querySelectorAll!=='function')return fn();const detailStates=new Map();const detailByIdx=[];try{const dets=container.querySelectorAll('details');dets.forEach((d,idx)=>{const key=String(d.querySelector?.('summary')?.textContent||'').trim();const open=Boolean(d.open);if(key)detailStates.set(key,open);detailByIdx[idx]=open});}catch(_){}
const scrollStates=[];try{const scrollers=container.querySelectorAll('.code-block, .table-wrap, .subont-mib-table, .sys-log-scroll');scrollers.forEach((el,idx)=>{scrollStates[idx]={top:el.scrollTop||0,left:el.scrollLeft||0}});}catch(_){}
const winY=typeof window!=='undefined'&&typeof window.scrollY==='number'?window.scrollY:null;const restore=()=>{try{const dets=container.querySelectorAll('details');dets.forEach((d,idx)=>{const key=String(d.querySelector?.('summary')?.textContent||'').trim();if(key&&detailStates.has(key))d.open=detailStates.get(key);else if(idx<detailByIdx.length)d.open=detailByIdx[idx]});}catch(_){}
try{const scrollers=container.querySelectorAll('.code-block, .table-wrap, .subont-mib-table, .sys-log-scroll');scrollers.forEach((el,idx)=>{if(scrollStates[idx]){el.scrollTop=scrollStates[idx].top;el.scrollLeft=scrollStates[idx].left}});}catch(_){}
if(winY!==null&&typeof window!=='undefined'&&typeof window.scrollTo==='function'){try{if(Math.abs((window.scrollY||0)-winY)>2)window.scrollTo(window.scrollX||0,winY);}catch(_){}}};const res=fn();if(res&&typeof res.then==='function'){return res.then((val)=>{restore();return val});}
restore();return res}
export function createAutoRefresh({root,ctx,event=null,onData=null,intervalMs=5000,enabled=true,onTick,shouldPause,label}={}){const hasSseHook=Boolean(event&&typeof onData==='function'&&typeof ctx?.sse?.onTopic==='function');if(hasSseHook&&root&&typeof root==='object'){root._handlesSse=true}
let active=Boolean(enabled)&&!ctx?.store?.getState?.()?.livePaused;let stopped=false;let running=false;let timer=null;const pendingData=new Map();let seenConnected=Boolean(root&&root.isConnected);const unsubs=[];const sec=Math.max(1,Math.round(intervalMs /1000));const liveText=label||(hasSseHook?'实时推送':`实时 ${sec}s`);const dot=h('span',{class:`status-dot${active?' is-ok':''}`});const textEl=h('span',null,active?liveText:'已暂停');const el=h('button',{type:'button',class:`live-refresh-pill${active?' is-live':''}`,title:'点击暂停或恢复页面实时刷新','aria-pressed':active?'true':'false',onClick:()=>{if(typeof ctx?.sse?.setPaused==='function'){ctx.sse.setPaused(Boolean(!ctx.store?.getState?.()?.livePaused));}else{setEnabled(!active);}}},dot,textEl);function syncUi(){el.className=`live-refresh-pill${active?' is-live':''}`;el.setAttribute('aria-pressed',active?'true':'false');dot.className=`status-dot${active?' is-ok':''}`;textEl.textContent=active?liveText:'已暂停'}
function isBrowserEnv(){return typeof window!=='undefined'&&typeof document!=='undefined'&&typeof setTimeout==='function'}
function isRootGone(){if(!root)return false;if(root.isConnected){seenConnected=true;return false}
return seenConnected}
function isSseLiveNow(){if(!hasSseHook)return false;const st=ctx?.store?.getState?.();return st?.sseStatus==='connected'||Boolean(ctx?.sse?.isConnected?.());}
function isPausedNow(){if(isUserBusyIn(root,ctx))return true;if(typeof shouldPause==='function'&&shouldPause())return true;return false}
function clearTimer(){if(timer){clearTimeout(timer);timer=null}}
function schedule(delay=intervalMs){if(stopped||!active||!isBrowserEnv()||!onTick)return;if(isSseLiveNow()){clearTimer();return}
clearTimer();timer=setTimeout(tick,delay);}
function flushPending(){for(const[ev,payload]of pendingData){if(stopped||!active||isRootGone()||isPausedNow())return;pendingData.delete(ev);try{onData(payload,ev);}catch(_){}}}
const onFocusOut=()=>queueMicrotask(flushPending);async function tick(){timer=null;if(stopped||!active)return;if(isRootGone()){stop();return}
if(isSseLiveNow())return;if(running||isPausedNow()){schedule();return}
running=true;try{await onTick?.();}catch{}finally{running=false;if(!stopped&&active){if(isRootGone())stop();else schedule();}}}
const onVis=()=>{if(stopped)return;if(isRootGone()){stop();return}
if(!document.hidden&&active&&!running){if(isSseLiveNow())flushPending();else schedule(600);}};function setEnabled(next){active=Boolean(next);syncUi();if(!active){clearTimer();}else if(!stopped){if(isSseLiveNow())flushPending();else schedule(800);}}
function stop(){if(stopped)return;stopped=true;pendingData.clear();root?.removeEventListener?.('focusout',onFocusOut);clearTimer();while(unsubs.length){try{unsubs.pop()();}catch(_){}}
if(isBrowserEnv()&&typeof document.removeEventListener==='function'){document.removeEventListener('visibilitychange',onVis);}}
if(isBrowserEnv()){if(hasSseHook){root?.addEventListener?.('focusout',onFocusOut);const evList=Array.isArray(event)?event:[event];for(const evName of evList){unsubs.push(ctx.sse.onTopic(evName,(payload)=>{if(stopped)return;if(isRootGone()){stop();return}
pendingData.set(evName,payload);flushPending();}));}}
if(typeof ctx?.store?.subscribe==='function'){unsubs.push(ctx.store.subscribe((st,changed)=>{if(stopped)return;if(isRootGone()){stop();return}
if(!Array.isArray(changed))return;if(changed.includes('livePaused'))setEnabled(!st.livePaused);if(changed.includes('sseStatus')){if(isSseLiveNow())clearTimer();else if(active&&!timer)schedule(intervalMs);}
if((changed.includes('modal')||changed.includes('drawer')||changed.includes('viewMode')||changed.includes('cmdkOpen'))&&pendingData.size){flushPending();}}));}
if(typeof document.addEventListener==='function'){document.addEventListener('visibilitychange',onVis);}
if(root&&typeof root==='object'){const prev=root._cleanup;root._cleanup=()=>{stop();if(typeof prev==='function')prev();}}
if(active&&!isSseLiveNow())schedule();}
return{el,stop,setEnabled,isEnabled:()=>active,triggerNow:()=>tick()}}
