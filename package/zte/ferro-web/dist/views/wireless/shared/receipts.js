import{normalizeTxPayload,isTxFailed}from'../../../lib/api.js?v=cb390002';export function checkWirelessSave(res){const tx=normalizeTxPayload(res);if(res?.ok===false
||res?.saved===false
||isTxFailed(tx)
||['rolled_back','reverted','expired'].includes(tx?.phase)){throw new Error(tx?.detail||res?.message||res?.error||'无线配置未生效或已回滚');}
if(tx?.pending
||res?.confirm_required===true
||res?.applied_live===false
||res?.receipt?.runtime_applied===false){return true}
if(res?.saved!==true&&res?.ok!==true&&tx?.phase!=='confirmed'){throw new Error('未收到有效的无线配置回执');}
return false}
export function assertWirelessOk(res,fallbackMsg='操作失败'){if(!res||typeof res!=='object')return res;if(res.ok===false){throw new Error(res.message||res.error||res.reason||fallbackMsg);}
if(res.rpc_result?.ok===false){throw new Error(res.rpc_result.error||res.rpc_result.message||fallbackMsg);}
if(res.exit_code!=null&&Number(res.exit_code)!==0){throw new Error(res.message||res.error||`${fallbackMsg}（状态码 ${res.exit_code}）`);}
return res}
