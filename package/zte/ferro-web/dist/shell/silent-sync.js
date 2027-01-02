import{h,clearEl as clear,morphNode,isSubtreeEqual,isUserBusyIn,preserveUiState,renderAlert,renderButton}from'../lib/ui-kit.js?v=cb390002';import{renderDomainRoute}from'../lib/router.js?v=cb390002';function hasInteractiveControl(node){if(!node||node.nodeType!==1)return false;const tag=String(node.tagName||'').toUpperCase();if(tag==='FORM'||tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return true;const kids=node.childNodes?Array.from(node.childNodes):(node.children||[]);for(const k of kids)if(hasInteractiveControl(k))return true;return false}
export function createSilentSyncController({store,api,getViewHost,buildCtx,isShellMounted,isShellDestroyed,isViewDirty,clearViewDirty,isLogoutOpen,getRenderState}){let silentRefreshInFlight=false;let savedFocusEl=null;let backgroundInert=false;function canRefreshActiveViewOnRevert(){const viewHost=getViewHost();if(isShellDestroyed()||!isShellMounted()||!viewHost)return false;const st=store.getState();if(!st.auth?.authenticated||st.viewMode==='replay')return false;if(st.modal?.open||st.drawer?.open||st.cmdkOpen||isLogoutOpen())return false;if(isViewDirty()||Boolean(viewHost.firstChild?._sseBusy?.()))return false;if(typeof document!=='undefined'&&document.activeElement){const ae=document.activeElement;const tag=String(ae.tagName||'').toUpperCase();if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'){const inView=typeof viewHost.contains==='function'?viewHost.contains(ae):true;if(inView)return false}}
return true}
async function silentRefreshActiveView(){const viewHost=getViewHost();if(isShellDestroyed()||!isShellMounted()||!viewHost||silentRefreshInFlight)return;const st=store.getState();const activeNode=viewHost.firstChild;if(!activeNode||activeNode._handlesSse===true)return;if(st.livePaused||isLogoutOpen()||isViewDirty()||Boolean(activeNode._sseBusy?.())||isUserBusyIn(viewHost,buildCtx()))return;const{renderSeq:seq,lastRenderRouteKey:routeKey}=getRenderState();silentRefreshInFlight=true;try{const ctx=buildCtx();ctx.api={...api,get:(path,opts)=>api.get(path,{silentReuse:true,...opts})};const nextNode=await renderDomainRoute(ctx,st.route.domain,st.route.subRoute);ctx.api.get=api.get;const curState=getRenderState();if(isShellDestroyed()
||seq!==curState.renderSeq
||routeKey!==curState.lastRenderRouteKey
||isViewDirty()
||isLogoutOpen()
||store.getState().livePaused
||Boolean(viewHost.firstChild?._sseBusy?.())
||isUserBusyIn(viewHost,buildCtx())){nextNode?._cleanup?.();return}
if(!nextNode)return;preserveUiState(viewHost,()=>{const cur=viewHost.firstChild;const sameShell=Boolean(cur
&&cur.nodeType===1
&&nextNode.nodeType===1
&&cur.tagName===nextNode.tagName
&&(cur.namespaceURI||'')===(nextNode.namespaceURI||'')
&&typeof cur._cleanup!=='function'
&&typeof nextNode._cleanup!=='function');if(sameShell&&isSubtreeEqual(cur,nextNode))return;if(sameShell&&(nextNode._morphSafe===true||(!hasInteractiveControl(cur)&&!hasInteractiveControl(nextNode)))){morphNode(cur,nextNode);cur._handlesSse=nextNode._handlesSse;cur._sseBusy=nextNode._sseBusy;return}
if(sameShell){const curKids=cur.childNodes?Array.from(cur.childNodes):(cur.children||[]);const nextKids=nextNode.childNodes?Array.from(nextNode.childNodes):(nextNode.children||[]);const canPatchNonFormSiblings=curKids.length===nextKids.length
&&curKids.every((ck,idx)=>{const nk=nextKids[idx];if(!hasInteractiveControl(ck)&&!hasInteractiveControl(nk))return ck.nodeType===nk.nodeType&&ck.tagName===nk.tagName;return isSubtreeEqual(ck,nk);});if(canPatchNonFormSiblings){for(let i=0;i<curKids.length;i+=1){if(!hasInteractiveControl(curKids[i])&&!isSubtreeEqual(curKids[i],nextKids[i])){morphNode(curKids[i],nextKids[i]);}}
const prevBusy=cur._sseBusy;const nextBusy=nextNode._sseBusy;if(prevBusy||nextBusy)cur._sseBusy=()=>Boolean(prevBusy?.()||nextBusy?.());return}}
for(const ch of viewHost.children||[])ch?._cleanup?.();clear(viewHost);viewHost.appendChild(nextNode);});}catch(_){}finally{silentRefreshInFlight=false}}
function guardDirtyLeave(onProceed,{title='放弃未保存的更改？',message='当前页面存在未保存的配置更改，离开后草稿将丢失。',confirmLabel='放弃并继续'}={}){const viewHost=getViewHost();const activeNode=viewHost?.firstChild;const dirty=Boolean(isViewDirty()
||activeNode?._isDirty?.()
||activeNode?._sseBusy?.());if(!dirty){onProceed?.();return true}
store.openModal(title,renderAlert('warn','未保存更改提醒',message),h('div',{class:'row'},renderButton('继续编辑','',()=>store.closeModal()),renderButton(confirmLabel,'btn-danger',()=>{clearViewDirty();store.closeModal();onProceed?.();})));return false}
function syncBackgroundInert(targets,active){const next=Boolean(active);if(next&&!backgroundInert&&typeof document!=='undefined'){savedFocusEl=document.activeElement||null}
for(const el of targets){if(!el)continue;if(next){el.inert=true;el.setAttribute?.('inert','');el.setAttribute?.('aria-hidden','true');}else{el.inert=false;el.removeAttribute?.('inert');el.removeAttribute?.('aria-hidden');}}
if(!next&&backgroundInert){const target=savedFocusEl;savedFocusEl=null;if(target&&target.isConnected!==false&&typeof target.focus==='function'){try{target.focus({preventScroll:true});}catch(_){}}}
backgroundInert=next}
return{canRefreshActiveViewOnRevert,silentRefreshActiveView,guardDirtyLeave,syncBackgroundInert}}
