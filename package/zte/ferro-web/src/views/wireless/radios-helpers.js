// SPDX-License-Identifier: GPL-2.0-only
// FerroOS 6.5.0 Wi-Fi 7 Radios — Pure Band / Channel / Bandwidth / RegDB / MLO / SSID Permission Helpers

import { h, patchChildren, renderBadge, renderSelect } from '../../lib/ui-kit.js';
import { checkWirelessSave } from './shared/receipts.js';

export { checkWirelessSave };

export const COUNTRY_OPTIONS = [
  ['CN', 'CN · 中国大陆'],
  ['PA', 'PA · 巴拿马（免 DFS · 高功率）'],
  ['HK', 'HK · 中国香港'],
  ['US', 'US · 美国'],
  ['JP', 'JP · 日本'],
  ['DE', 'DE · 德国'],
  ['GB', 'GB · 英国'],
  ['SG', 'SG · 新加坡'],
  ['TW', 'TW · 中国台湾'],
  ['AU', 'AU · 澳大利亚'],
];
export const HTMODE_2G = [
  ['EHT40', '40 MHz (Wi-Fi 7)'],
  ['EHT20', '20 MHz (Wi-Fi 7)'],
  ['HE40', '40 MHz (Wi-Fi 6)'],
  ['HE20', '20 MHz (Wi-Fi 6)'],
  ['HT40', '40 MHz (Wi-Fi 4)'],
  ['HT20', '20 MHz (Wi-Fi 4)'],
];
export const HTMODE_5G = [
  ['EHT160', '160 MHz (Wi-Fi 7)'],
  ['EHT80', '80 MHz (Wi-Fi 7)'],
  ['EHT40', '40 MHz (Wi-Fi 7)'],
  ['EHT20', '20 MHz (Wi-Fi 7)'],
  ['HE160', '160 MHz (Wi-Fi 6)'],
  ['HE80', '80 MHz (Wi-Fi 6)'],
  ['HE40', '40 MHz (Wi-Fi 6)'],
  ['VHT80', '80 MHz (Wi-Fi 5)'],
];
export const MLO_HTMODE_2G = HTMODE_2G.filter(([v]) => v.startsWith('EHT'));
export const MLO_HTMODE_5G = HTMODE_5G.filter(([v]) => v.startsWith('EHT'));
export const ENC_OPTIONS = [
  ['sae', 'WPA3-SAE（推荐 · Wi-Fi 7）'],
  ['sae-compat', 'WPA2 / WPA3 兼容模式（Wi-Fi 7 RSN Override）'],
  ['sae-mixed', 'WPA2 / WPA3 混合（传统终端兼容）'],
  ['psk2', 'WPA2-PSK（智能家居兼容）'],
  ['psk-mixed', 'WPA / WPA2 混合（老旧设备兼容）'],
  ['none', '开放无密码（不加密）'],
];
export const MLO_ENC_OPTIONS = [
  ['sae-mixed', 'WPA2/WPA3 混合模式（推荐 · 兼顾旧设备与全终端 MLO）'],
  ['sae', '纯 WPA3-SAE（高安全 · 兼容 iPhone / Wi-Fi 7）'],
  ['sae-compat', 'WPA2/WPA3 兼容模式（RSN Override · 老旧 IoT 兼容）'],
  ['owe', 'OWE 增强开放（无密码加密 · 支持 MLO）'],
];
export const isValidMloEnc = (v) => MLO_ENC_OPTIONS.some(([opt]) => opt === v);
export const ENC_SHORT = {
  sae: 'WPA3-SAE',
  'sae-compat': 'WPA2/WPA3 兼容 (RSN Override)',
  'sae-mixed': 'WPA2/WPA3 混合',
  psk2: 'WPA2-PSK',
  'psk-mixed': 'WPA/WPA2 混合',
  psk: 'WPA-PSK',
  owe: 'OWE 增强开放',
  none: '开放无密码',
};
export const CH_5G = [36, 40, 44, 48, 52, 56, 60, 64, 100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144, 149, 153, 157, 161, 165];

export const dot = (t) => h('span', { class: `status-dot ${t ? `is-${t}` : ''}`.trim() });
export const fld = (l, el) => h('div', { class: 'field' }, h('label', null, l), el);
export const row = (gap, ...ch) => h('div', { class: 'row', style: { gap: `${gap}px`, flexWrap: 'wrap' } }, ...ch);
export const pwdWrap = (inp, eye) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', width: '100%' } }, inp, eye);
export const utf8Len = (s) => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(String(s)).length : String(s).length);
export const widthOf = (ht) => Number(String(ht || '').match(/(\d{2,3})$/)?.[1] || 80);
export const buildSel = (opts, cur, dis = false, extra = null, attrs = null) =>
  renderSelect(opts, String(cur ?? '') || opts[0]?.[0] || '', { disabled: dis, ...attrs }, extra);

export const unknownChannel = (v) => `信道 ${v}（请重新选择）`;

export function setOpts(sel, opts, val) {
  const list = [...opts];
  if (!list.some(([v]) => v === val)) list.push([val, unknownChannel(val)]);
  patchChildren(
    sel,
    list.map(([v, l]) => h('option', { value: String(v), 'data-key': String(v), selected: String(v) === String(val) }, l))
  );
  sel.value = String(val);
}

// Fixed-only 2.4G channels (ZERO 'auto' — prevents MT7993 single-wiphy ACS -EBUSY)
export function ch2gOpts(country) {
  const max = country === 'US' || country === 'TW' ? 11 : 13;
  return Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    const rec = n === 1 || n === 6 || n === 11 ? ' 推荐' : '';
    return [String(n), `${n} (${2407 + n * 5}MHz${rec})`];
  });
}

// Fixed-only 5G channels strictly constrained by real regulatory.db & bandwidth
export function ch5gOpts(htmode, country = 'CN') {
  const w = widthOf(htmode);
  const cc = String(country || 'CN').toUpperCase();
  const nums = CH_5G.filter((n) => {
    if (cc === 'CN' && n >= 100 && n <= 144) return false;
    if (cc === 'JP' && n >= 149) return false;
    if (cc === 'AU' && (n === 120 || n === 124 || n === 128)) return false;
    if ((cc === 'DE' || cc === 'PA') && n === 144) return false;
    if (cc === 'BO' && !((n >= 52 && n <= 64) || (n >= 149 && n <= 161))) return false;
    if (w > 20 && n === 165) return false;
    if (cc === 'AU' && w > 20 && n === 116) return false;
    if ((cc === 'DE' || cc === 'PA') && w > 20 && n === 140) return false;
    if ((cc === 'DE' || cc === 'PA') && w >= 80 && (n === 132 || n === 136)) return false;
    if (w >= 160 && (cc === 'BO' || (cc === 'AU' && n >= 100) || n >= 132)) return false;
    return true;
  });
  return nums.map((n) => {
    const dfs = cc !== 'PA' && n >= 52 && n <= 144;
    const rec = w >= 160 || cc === 'JP' ? n === 36 : n === 36 || n === 149;
    return [String(n), `${n} (${5000 + n * 5}MHz${dfs ? ' DFS' : rec ? ' 推荐' : ''})`];
  });
}

export function fix2gCh(raw, country) {
  const opts = ch2gOpts(country);
  const s = String(raw || '').trim();
  if (opts.some(([v]) => v === s)) return { value: s, adjusted: false, reason: '' };
  if (!s || s === 'auto' || s === '0') {
    return { value: '6', adjusted: true, reason: '双频单芯片须使用固定信道，已自动预选最优信道 6。' };
  }
  const fb = Number(s) > 11 ? '11' : '6';
  return { value: fb, adjusted: true, reason: `${country} 地区不支持 2.4G 信道 ${s}，已自动调整为信道 ${fb}。` };
}

export function fix5gCh(raw, htmode, country = 'CN') {
  const w = widthOf(htmode);
  const cc = String(country || 'CN').toUpperCase();
  const opts = ch5gOpts(htmode, cc);
  const s = String(raw || '').trim();
  if (opts.some(([v]) => v === s)) {
    const n = Number(s);
    const reason =
      cc === 'PA'
        ? ''
        : w >= 160
          ? '160 MHz 超宽频包含雷达避让信道，生效需约 60 秒雷达避让检测（如需免等待可切 PA 地区）。'
          : n >= 52 && n <= 144
            ? '所选为雷达避让信道 (DFS)，生效需约 60 秒安静检测。'
            : '';
    return { value: s, adjusted: false, reason };
  }
  const pref = cc === 'BO' ? '149' : (w >= 160 || cc === 'JP' || cc === 'DE' ? '36' : '149');
  const fb = opts.some(([v]) => v === pref) ? pref : (opts[0]?.[0] || '36');
  if (s && s !== 'auto' && s !== '0') {
    return { value: fb, adjusted: true, reason: `${cc} / ${w} MHz 不支持信道 ${s}，已自动调整为合法信道 ${fb}。` };
  }
  return { value: fb, adjusted: true, reason: `双频单芯片须使用固定信道，已自动预选信道 ${fb}。` };
}

export const normBand = (raw) => {
  const s = String(raw || '').trim().toLowerCase();
  if (s === '2g' || s === '2.4g' || s === '2.4ghz') return '2g';
  if (s === '5g' || s === '5ghz') return '5g';
  return '';
};

export function resolveRadios(radios) {
  const list = Array.isArray(radios) ? radios : [];
  const radio2g = list.find((r) => normBand(r?.band) === '2g') || list.find((r) => !normBand(r?.band) && r?.name === 'radio0') || null;
  const radio5g = list.find((r) => normBand(r?.band) === '5g') || list.find((r) => r !== radio2g && !normBand(r?.band) && r?.name === 'radio1') || null;
  return { radio2g, radio5g, radioMap: { r2g: radio2g?.name || '', r5g: radio5g?.name || '' } };
}

export function bandOf(item, rm = {}) {
  const dev = String(item?.device || '').trim();
  const role = String(item?.role || '').trim().toLowerCase();
  if (item?.mlo || item?.mld || dev.includes(',') || role === 'mlo' || role === 'third_party_mlo') return 'mlo';
  const explicitBand = normBand(item?.band);
  if (explicitBand) return explicitBand;
  if (rm?.r5g && dev === rm.r5g) return '5g';
  if (rm?.r2g && dev === rm.r2g) return '2g';
  if (dev.toLowerCase().includes('5g')) return '5g';
  if (dev.toLowerCase().includes('2g')) return '2g';
  return '2g';
}
export const devOf = (k, rm) => (k === 'mlo' ? [rm.r2g || 'radio0', rm.r5g || 'radio1'].join(',') : k === '5g' ? (rm.r5g || 'radio1') : (rm.r2g || 'radio0'));
export const bandBadge = (it, rm) => {
  const k = bandOf(it, rm);
  return renderBadge(k === '2g' ? 'ok' : 'info', k === 'mlo' ? '2.4G + 5G (MLO)' : k === '5g' ? '5 GHz' : '2.4 GHz');
};
export const secRef = (it) => String(it?.uci_section || it?.section || it?.name || '').trim();
export const isManagedMloRef = (it) => [it?.section, it?.uci_section, it?.name].some((v) => String(v || '').trim().toLowerCase() === 'zte_wifi7_mlo');
export const isThirdPartyMloItem = (it, radioMap = {}) => {
  if (!it) return false;
  if (String(it.role || '').trim().toLowerCase() === 'third_party_mlo') return true;
  const multi = bandOf(it, radioMap) === 'mlo' || Boolean(it.mlo || it.mld || String(it.device || '').includes(','));
  return multi && !isManagedMloRef(it) && it.managed !== true;
};
export const isZmeshAp = (it) => /^zmesh_ap_/i.test(secRef(it));
export const isZmeshExt = (it) => /^zmesh_ext/i.test(secRef(it));
export const isDefaultRadio = (it) => /^default_radio/i.test(secRef(it));
export const matchesRef = (it, ref) => {
  const target = String(ref || '').trim();
  return Boolean(target && [secRef(it), it?.section, it?.uci_section, it?.name].some((v) => String(v || '').trim() === target));
};

// Unified SSID permission guards — strictly protect readonly, third-party MLD, managed MLO & active primary/Mesh APs
export function canEditSsid(item, { radioMap = {}, isReplay = false } = {}) {
  if (!item || isReplay) return false;
  if (item.readonly === true) return false;
  if (isThirdPartyMloItem(item, radioMap)) return false;
  const role = String(item.role || '').trim().toLowerCase();
  if (isManagedMloRef(item) || role === 'mlo' || bandOf(item, radioMap) === 'mlo') return false;
  return true;
}

export function canDeleteSsid(item, { radioMap = {}, isReplay = false } = {}) {
  if (!item || isReplay) return false;
  if (item.readonly === true) return false;
  if (isThirdPartyMloItem(item, radioMap)) return false;
  const role = String(item.role || '').trim().toLowerCase();
  if (isManagedMloRef(item) || role === 'mlo' || bandOf(item, radioMap) === 'mlo') return false;
  if (!item.disabled && (isZmeshAp(item) || item.is_primary === true)) return false;
  return true;
}

export const isNonPrimary = (it) => {
  const role = String(it?.role || '').trim().toLowerCase();
  if (role === 'third_party_mlo') return true;
  if (it?.is_primary === true || role === 'primary' || role === 'mlo' || isManagedMloRef(it) || it?.managed === true) return false;
  if (it?.readonly === true) return true;
  if (role === 'guest' || role === 'iot' || role === 'extra' || role === 'backhaul') return true;
  if (it?.is_primary === false) return true;
  const ref = secRef(it).toLowerCase();
  return Boolean(
    it?.isolate
    || it?.network === 'guest'
    || it?.network === 'iot'
    || /(?:^|_)iot(?:_|$)|(?:^|_)guest(?:_|$)|(?:^|_)ext(?:_|$)|backhaul|^zmesh_ext/i.test(ref)
  );
};

export function pickActiveFirst(list) {
  return (
    list.find((s) => !s.disabled && s.ap_enabled === true && isZmeshAp(s))
    || list.find((s) => !s.disabled && s.ap_enabled === true && isDefaultRadio(s))
    || list.find((s) => !s.disabled && s.ap_enabled === true)
    || list.find((s) => !s.disabled && isZmeshAp(s))
    || list.find((s) => !s.disabled && isDefaultRadio(s))
    || list.find((s) => !s.disabled)
    || list[0]
    || null
  );
}

export function pickPrimarySsid(ssids, radioMap, band, mlo = null) {
  const list = (Array.isArray(ssids) ? ssids : []).filter((s) => bandOf(s, radioMap) === band);
  const hint = band === '5g' ? mlo?.primary_5g : mlo?.primary_2g;
  if (hint) {
    const byHint = list.find((s) => matchesRef(s, hint));
    if (byHint) return byHint;
  }
  const byFlag = list.filter((s) => s?.is_primary === true || String(s?.role || '').toLowerCase() === 'primary');
  if (byFlag.length) return pickActiveFirst(byFlag);
  return pickActiveFirst(list.filter((s) => !isNonPrimary(s)));
}

export function pickPrimaryMlo(_ssids, mloIfaces) {
  const list = (Array.isArray(mloIfaces) ? mloIfaces : []).filter(
    (s) => s && isManagedMloRef(s) && s.managed !== false && String(s.role || '').trim().toLowerCase() !== 'third_party_mlo'
  );
  return list.length ? pickActiveFirst(list) : null;
}

export const fmtLive = (r) => {
  if (!r) return '未检出射频';
  const ch = r.active_channel && r.active_channel !== 'auto' ? `CH ${r.active_channel}` : r.channel && r.channel !== 'auto' ? `CH ${r.channel}` : '待定信道';
  return `${ch} · ${r.active_width_mhz ? `${r.active_width_mhz} MHz` : r.htmode || '--'}`;
};

// P0 Fix: never fabricate links=2 when links is missing; align directly with evaluateMloPoll
export function resolveMlo(mlo, mloIfaces = []) {
  const hasStatus = Boolean(mlo && typeof mlo === 'object' && Object.keys(mlo).length > 0);
  const managed = mlo?.managed === true;
  const configured = Boolean(mlo?.configured);
  const active = Boolean(mlo?.active);
  const opPhase = String(mlo?.op_phase || '').trim().toLowerCase();
  const opTarget = String(mlo?.op_target || '').trim().toLowerCase();
  const opResult = String(mlo?.op_result || '').trim();
  const pending = mlo?.pending === true || opPhase === 'pending';
  const lastError = String(mlo?.last_error || '').trim();
  const warning = String(mlo?.warning || '').trim();
  const reason = String(mlo?.reason || '').trim();
  const restoreMode = String(mlo?.restore_mode || 'none').trim().toLowerCase() || 'none';
  const snapshotAvailable = typeof mlo?.snapshot_available === 'boolean' ? mlo.snapshot_available : restoreMode === 'snapshot';
  const credentialsChanged = mlo?.credentials_changed === true;
  const hasRequiredConfirmationsField = Array.isArray(mlo?.required_confirmations);
  const requiredConfirmations = hasRequiredConfirmationsField
    ? mlo.required_confirmations.map((x) => String(x || '').trim()).filter(Boolean)
    : [];
  const operationId = String(mlo?.operation_id || '').trim();
  const thirdParty = !managed && (configured || active || (Array.isArray(mloIfaces) && mloIfaces.length > 0));
  const canEnable = hasStatus && typeof mlo.can_enable === 'boolean' ? mlo.can_enable && !pending : false;
  const canDisable = hasStatus && typeof mlo.can_disable === 'boolean' ? mlo.can_disable && !pending : false;
  const linksKnown = mlo?.links !== null && mlo?.links !== undefined && mlo?.links !== '' && Number.isFinite(Number(mlo.links));
  const links = linksKnown ? Number(mlo.links) : null;
  const max = Math.max(2, Number(mlo?.max_links || mlo?.total_links || 2));

  const [tone, badgeText] = pending ? ['info', '正在切换中…']
    : managed ? (
      active && linksKnown && links >= 2
        ? [lastError || warning ? 'warn' : 'ok', `MLO 双频合一已启用 · ${mlo?.ifname || 'zte-mld0'}`]
        : active && !linksKnown
          ? ['warn', '链路待确认']
          : linksKnown && links === 1
            ? ['warn', `单链路运行 (${links}/${max})`]
            : [lastError ? 'danger' : 'warn', `待就绪 (${linksKnown ? links : 0}/${max})`]
    )
      : thirdParty ? ['warn', '非受管 MLD']
        : !hasStatus ? ['muted', '状态未获取']
          : (canEnable || requiredConfirmations.length > 0) ? ['muted', '独立分频模式']
            : lastError ? ['danger', '切换失败']
              : ['warn', '暂不可开启'];

  return {
    hasStatus, managed, thirdParty, configured, active, pending, supported: mlo?.supported === true,
    canEnable, canDisable, restoreMode, snapshotAvailable, credentialsChanged,
    requiredConfirmations, hasRequiredConfirmationsField,
    operationId, opTarget, opPhase, opResult, warning,
    links, linksKnown, max, lastError, reason, tone, badgeText,
  };
}

export function evaluateMloPoll({ expectMlo, res, ssidsRes = null, ssidFailed = false, expectedOpId = '' }) {
  const m = res?.wifi7_live?.mlo;
  if (!m || typeof m !== 'object' || !Object.keys(m).length) {
    return { done: true, ok: false, pending: false, status: 'unknown', error: '缺少无线实时状态，无法确认 MLO 切换结果' };
  }
  const liveOpId = String(m.operation_id || '').trim();
  const expId = String(expectedOpId || '').trim();
  if (expId && liveOpId !== expId) return { done: false, ok: false, pending: true, status: 'pending' };

  const phase = String(m.op_phase || '').trim().toLowerCase();
  const result = String(m.op_result || '').trim().toLowerCase();
  if (m.pending === true || phase === 'pending') return { done: false, ok: false, pending: true, status: 'pending' };

  const lastError = String(m.last_error || '').trim();
  if (lastError || phase === 'failed' || result === 'failed') {
    return { done: true, ok: false, pending: false, status: 'failed', error: lastError || String(m.reason || 'MLO 切换失败') };
  }

  const linksKnown = m.links !== null && m.links !== undefined && m.links !== '' && Number.isFinite(Number(m.links));
  const links = linksKnown ? Number(m.links) : 0;
  const checkEnabled = () => (m.managed === true && m.configured === true && m.active === true && linksKnown && links >= 2
    ? { done: true, ok: true, pending: false, status: 'ok' }
    : { done: true, ok: false, pending: false, status: 'failed', error: String(m.reason || `MLO 开启未就绪（active=${Boolean(m.active)}, links=${linksKnown ? links : '待确认'}）`) });

  const checkDisabled = () => {
    if (m.managed === true || m.configured === true || m.active === true) {
      return { done: true, ok: false, pending: false, status: 'failed', error: String(m.reason || 'MLO 关闭后受管 MLD 仍在配置或运行中') };
    }
    if (ssidFailed || !Array.isArray(ssidsRes?.ssids)) {
      return { done: true, ok: false, pending: false, status: 'unknown', error: '无法读取热点列表，无法确认普通 2.4G / 5G 主热点已恢复' };
    }
    const { radioMap } = resolveRadios(res?.radios);
    const hasAp = (band, hint) => {
      const hSec = String(hint || '').trim();
      const ap = hSec
        ? ssidsRes.ssids.find((s) => bandOf(s, radioMap) === band && String(s?.uci_section || s?.section || '').trim() === hSec)
        : null;
      return Boolean(ap && !ap.disabled && ap.ap_enabled === true);
    };
    if (!String(m.primary_2g || '').trim() || !String(m.primary_5g || '').trim()) {
      return { done: true, ok: false, pending: false, status: 'unknown', error: '缺少主热点标识 (primary_2g / primary_5g)，无法确认普通双频主热点已恢复' };
    }
    return hasAp('2g', m.primary_2g) && hasAp('5g', m.primary_5g)
      ? { done: true, ok: true, pending: false, status: 'ok' }
      : { done: true, ok: false, pending: false, status: 'failed', error: String(m.reason || 'MLO 已关闭，但普通 2.4G / 5G 主热点尚未全部就绪') };
  };

  if (expectMlo === true) return checkEnabled();
  if (expectMlo === false) return checkDisabled();
  if (m.managed === true && m.configured === true && m.active === true && linksKnown && links >= 2) return { done: true, ok: true, pending: false, status: 'ok' };
  if (m.managed === false && m.configured === false && m.active === false) return checkDisabled();
  return { done: true, ok: false, pending: false, status: 'unknown', error: String(m.reason || 'MLO 切换已结束，但当前状态仍需确认') };
}

export function resolveMru(mruLive) {
  const m = mruLive?.mru
    || (mruLive && typeof mruLive === 'object' && ('supported' in mruLive || 'configured' in mruLive || 'active' in mruLive || 'enabled' in mruLive) ? mruLive : null);
  if (!m) {
    return { supported: false, known: false, on: false, tone: 'muted', badgeText: '状态未上报', reason: '暂未获取到 5 GHz 宽频抗干扰状态，请稍后刷新查看。' };
  }
  const sup = m.supported !== false;
  const cfg = Boolean(m.configured ?? m.enabled);
  if (!sup) return { supported: false, known: true, on: false, tone: 'muted', badgeText: '不可用', reason: m.reason || '需先在 5G 频段启用 Wi-Fi 7 协议。' };
  if (m.pending) return { supported: true, known: true, on: cfg, tone: 'warn', badgeText: '待生效', reason: m.reason || '无线配置应用后生效。' };
  if (m.active === true) return { supported: true, known: true, on: true, tone: 'ok', badgeText: '已启用', reason: m.reason || '5G 宽频自动抗干扰已激活。' };
  if (m.active === false) return { supported: true, known: true, on: cfg, tone: cfg ? 'warn' : 'muted', badgeText: cfg ? '待激活' : '已关闭', reason: m.reason || '宽频自动打孔抗干扰已关闭。' };
  return { supported: true, known: true, on: cfg, tone: cfg ? 'warn' : 'muted', badgeText: cfg ? '待确认' : '已关闭', reason: m.reason || '宽频信道遇邻道干扰时自动绕开受扰子载波。' };
}
