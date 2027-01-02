// SPDX-License-Identifier: GPL-2.0-only
// System Local Firmware Upgrade (.bin/.itb Chunked Upload, Precheck, Partition Tiles & Shared Flash Mutex)

import {
  h,
  clearEl as clr,
  renderButton as mkB,
  renderModalActions as mFoot,
  renderSwitchRow as swRow,
  fmtBytes,
  renderAlert as A,
  renderBadge as B,
  renderCard as C,
} from '../../lib/ui-kit.js';
import {
  OTA_CH, OTA_MAX, T15, MN, MN_B, MN_S,
  isRo, hint, stk, row, hd, dot, kv, errS, fVer, fTopo, uploadBin, readBootId, mountProbe,
} from './common.js';

export function localFlashCard(ctx, ota, g, { flashLock = null, onLockChange = null } = {}) {
  const locked = isRo(ctx);
  // Mirror of `zte_ota::board::is_disallowed_ota_image_for_topology()`: which artifact
  // extension a board accepts depends on its flash topology. The backend stays the
  // authority, but the picker must let the right extension through in the first place --
  // rejecting every `.itb` made the FitblkSingleUbi boards unflashable from the UI.
  const topo = String(ota?.flash_topology || '').toLowerCase();
  const wantItb = topo === 'fitblk_single_ubi' || topo === 'fit_sysupgrade';
  const fwLabel = wantItb ? '.itb' : '.bin';
  const nandRo = Boolean(g.heyang_nand_read_only_guard || ota.heyang_read_only_guard);
  const ver = fVer(ota.current_version);
  let ph = 'idle';
  let err = '';
  let stg = null;
  let keep = true;
  let ctrl = null;
  let seq = 0;
  let stopP = null;
  let fName = '';
  let done = 0;
  let tot = 0;
  let note = '';
  let wrap = null;

  const onlineLocked = () => flashLock?.owner === 'online';
  const isDisabled = () => locked || nandRo || onlineLocked();
  const syncMutex = (nextPhase) => {
    if (!flashLock) return;
    if (nextPhase !== 'idle') flashLock.acquire('local');
    else if (flashLock.owner === 'local') flashLock.release('local');
    onLockChange?.();
  };

  const bdg = B(locked || nandRo || ota.boot_confirmed == null ? 'muted' : ota.boot_confirmed ? 'ok' : 'warn', locked ? '回放只读' : nandRo ? '只读保护' : ota.boot_confirmed == null ? '启动状态未知' : ota.boot_confirmed ? '分区正常' : '启动待确认');
  const setB = (t, s) => {
    bdg.className = `badge badge-${t}`;
    bdg.textContent = s;
  };
  const host = stk(12);
  const fIn = h('input', { type: 'file', accept: '.bin,.itb', style: { display: 'none' } });
  const clrSrv = async () => {
    try { await ctx.api.del('/api/system/ota/upload', undefined, T15); } catch (_) {}
  };

  async function cancelUp() {
    seq += 1;
    if (ctrl) {
      try { ctrl.abort(); } catch (_) {}
      ctrl = null;
    }
    ph = 'idle';
    err = '';
    stg = null;
    syncMutex('idle');
    await clrSrv();
    ctx.store.toast('已取消上传并清理临时固件文件', 'warn');
    paint();
  }

  async function startUp(file) {
    if (isDisabled() || !file) return;
    err = '';
    stg = null;
    const name = String(file.name || '').trim();
    const lo = name.toLowerCase();
    if (!name) { err = '无法读取所选固件文件名'; paint(); return; }
    if (lo.includes('transit') || lo.includes('recovery') || lo.includes('initramfs')) {
      err = '已拦截 recovery / initramfs / transit 恢复镜像，请选择正式的 sysupgrade 固件包';
      ctx.store.toast('已拦截恢复镜像', 'danger');
      paint();
      return;
    }
    if (wantItb) {
      if (!lo.endsWith('.itb')) { err = '当前闪存布局（fitblk single-UBI）需要 *-sysupgrade.itb 固件包'; paint(); return; }
      if (!/[-_]sysupgrade\.itb$/.test(lo)) { err = '需要 *-sysupgrade.itb 固件包'; paint(); return; }
    } else if (!lo.endsWith('.bin')) {
      err = '仅支持 .bin 格式的路由器升级固件包';
      paint();
      return;
    }
    const sz = Number(file.size || 0);
    if (sz <= 0 || sz > OTA_MAX) {
      err = sz <= 0 ? '固件文件为空' : `固件大小 ${fmtBytes(sz)} 超过 64 MiB 安全上限`;
      paint();
      return;
    }

    const my = ++seq;
    const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    ctrl = ac;
    ph = 'uploading';
    fName = name;
    done = 0;
    tot = sz;
    note = '正在分片上传至内存暂存区…';
    syncMutex('uploading');
    paint();
    try {
      let last = null;
      for (let off = 0; off < sz; off += OTA_CH) {
        if (my !== seq || ac?.signal?.aborted) return;
        const end = Math.min(sz, off + OTA_CH);
        const fin = end >= sz ? 1 : 0;
        const sl = file.slice(off, end);
        const buf = typeof sl.arrayBuffer === 'function' ? await sl.arrayBuffer() : sl;
        if (my !== seq || ac?.signal?.aborted) return;
        if (fin) { note = '正在完成完整性校验与硬件兼容性预检…'; paint(); }
        last = await uploadBin(ctx, `/api/system/ota/upload?offset=${off}&total=${sz}&filename=${encodeURIComponent(name)}&final=${fin}`, buf, { signal: ac?.signal });
        if (my !== seq || ac?.signal?.aborted) return;
        done = end;
        if (!fin) paint();
      }
      if (my !== seq || ac?.signal?.aborted) return;
      ctrl = null;
      stg = last || {};
      ph = 'staged';
      keep = true;
      ctx.store.toast(stg.sysupgrade_test_ok ? '本地固件兼容性预检通过' : '固件未通过兼容性校验', stg.sysupgrade_test_ok ? 'ok' : 'danger');
      paint();
    } catch (e) {
      if (my !== seq || e?.name === 'AbortError') return;
      ctrl = null;
      ph = 'idle';
      err = errS(e);
      syncMutex('idle');
      await clrSrv();
      ctx.store.toast(`上传失败：${err}`, 'danger');
      paint();
    }
  }

  function confirmFlash() {
    if (!stg?.sysupgrade_test_ok || isDisabled()) return;
    const eBox = h('div', null);
    const go = mkB('确认立即刷写', 'btn-danger', async () => {
      clr(eBox);
      go.disabled = true;
      go.textContent = '刷写中…';
      try {
        const prevBootId = await readBootId();
        const r = await ctx.api.post('/api/system/ota/flash', { expected_sha256: stg.sha256, keep_config: Boolean(keep) }, { timeoutMs: 60000 });
        ctx.store.closeModal();
        if (stopP) stopP();
        ph = 'flashing';
        syncMutex('flashing');
        stopP = mountProbe(ctx, host, () => wrap, {
          waitSec: 90,
          prevBootId,
          title: '正在写入新固件并重启，请勿切断电源！',
          detail: `${(r?.keep_config ?? keep) ? '保留当前配置与已装插件列表' : '清除配置恢复初始设置'} · 校验指纹 ${String(r?.sha256 || stg.sha256 || '').slice(0, 16)}…`,
          onBadge: setB,
        });
      } catch (e) {
        eBox.appendChild(A('danger', '刷写失败', errS(e)));
        if (go.isConnected !== false) { go.disabled = false; go.textContent = '确认立即刷写'; }
      }
    });
    ctx.store.openModal(
      '确认刷写本地固件',
      stk(
        12,
        A('danger', '升级期间请勿断电', keep ? '将写入新固件并无损保留现有宽带、无线与防火墙配置，耗时约 90 秒。' : '将清空全部个人配置并恢复出厂默认，请确认已完成配置备份！'),
        eBox,
        kv([['固件文件名', stg.filename || fName, MN_B], ['固件体积', fmtBytes(stg.size_bytes || tot), MN], ['SHA-256 指纹', stg.sha256 || '--', MN_S], ['升级策略', keep ? '保留当前配置' : '清除全部配置']])
      ),
      mFoot(ctx, go)
    );
  }

  fIn.addEventListener('change', () => {
    const f = fIn.files?.[0];
    fIn.value = '';
    if (f) startUp(f);
  });

  function paint() {
    clr(host);
    const dis = isDisabled();
    if (ph === 'uploading') {
      const pct = tot > 0 ? Math.min(100, Math.round((done / tot) * 100)) : 0;
      setB('info', `上传中 ${pct}%`);
      host.appendChild(
        h(
          'div',
          { class: 'stack soft-panel' },
          h('div', { class: 'spread' }, h('strong', { class: 'mono t-body sys-brk' }, fName), h('span', { class: 'mono hint' }, `${fmtBytes(done)} / ${fmtBytes(tot)} (${pct}%)`)),
          h('div', { class: 'pbar' }, h('div', { style: { width: `${Math.max(2, pct)}%`, background: 'var(--accent)' } })),
          h('div', { class: 'spread' }, hint(note), mkB('取消上传', 'btn-sm btn-danger', cancelUp))
        )
      );
      return;
    }
    if (ph === 'staged' && stg) {
      const ok = Boolean(stg.sysupgrade_test_ok);
      setB(ok ? 'ok' : 'danger', ok ? '预检通过' : '预检未通过');
      const chk = h('input', { type: 'checkbox', class: 'apple-switch', role: 'switch', checked: keep, disabled: !ok || dis });
      chk.checked = keep;
      chk.addEventListener('change', () => { keep = Boolean(chk.checked); });
      host.appendChild(A(ok ? 'ok' : 'danger', ok ? '固件签名与机型兼容性校验通过' : '固件兼容性校验未通过', ok ? '已验证镜像完整且适配当前硬件，可安全升级。' : '当前镜像与本机硬件或分区不匹配，已拦截刷写。'));
      host.appendChild(kv([['固件文件', stg.filename || fName, MN_B], ['镜像大小', fmtBytes(stg.size_bytes || tot), MN], ['SHA-256', stg.sha256 || '--', MN_S], ['兼容机型', `${stg.board || ota.compatible || '--'}`, MN]]));
      if (stg.test_output && String(stg.test_output).trim()) {
        host.appendChild(h('pre', { class: 'code-block', style: { maxHeight: '100px' } }, String(stg.test_output).trim()));
      }
      host.appendChild(swRow('保留当前配置', '保留宽带账号、Wi-Fi 密码、端口转发及插件配置', chk));
      host.appendChild(
        h(
          'div',
          { class: 'spread', style: { gap: '10px' } },
          mkB('取消并重选', '', async () => { await clrSrv(); stg = null; ph = 'idle'; err = ''; syncMutex('idle'); ctx.store.toast('已清除暂存固件', 'info'); paint(); }, { disabled: locked }),
          mkB('立即刷写并重启', 'btn-primary', confirmFlash, { disabled: !ok || dis })
        )
      );
      return;
    }

    setB(dis || ota.boot_confirmed == null ? 'muted' : ota.boot_confirmed ? 'ok' : 'warn', locked ? '回放只读' : nandRo ? '只读保护' : onlineLocked() ? '在线升级中' : ota.boot_confirmed == null ? '启动状态未知' : ota.boot_confirmed ? '分区正常' : '启动待确认');
    if (err) host.appendChild(A('danger', '本地固件校验未通过', err));
    if (nandRo) host.appendChild(A('warn', '闪存只读保护已开启', '当前硬件闪存处于只读保护模式，已锁定刷写操作。'));
    if (onlineLocked()) host.appendChild(A('info', '在线升级任务正在执行', '在线升级与本地刷写共享唯一刷写锁，请等待在线任务完成或取消后再操作。'));
    const dz = h(
      'div',
      { class: 'apk-dropzone soft-panel spread' },
      stk(
        2,
        h('strong', { class: 't-sub' }, dis ? (locked ? '回放只读模式已锁定本地升级' : onlineLocked() ? '在线升级进行中，已锁定本地刷写' : '闪存只读保护已锁定刷写') : `拖放本地 ${fwLabel} 固件包至此，或点击选择文件升级`),
        hint('自动核验 SHA-256 指纹与机型分区兼容性（默认保留全部用户配置）')
      ),
      mkB(`选择本地固件 (${fwLabel})`, 'btn-primary', () => { if (!isDisabled()) fIn.click(); }, { disabled: dis })
    );
    if (!dis) {
      const hl = (on) => { dz.style.borderColor = on ? 'var(--accent)' : ''; dz.style.background = on ? 'var(--accent-soft)' : ''; };
      dz.addEventListener('dragover', (e) => { e.preventDefault(); hl(true); });
      dz.addEventListener('dragleave', () => hl(false));
      dz.addEventListener('drop', (e) => { e.preventDefault(); hl(false); const f = e.dataTransfer?.files?.[0]; if (f) startUp(f); });
    }
    host.appendChild(dz);
  }

  paint();
  const hasDualSlot = Boolean(ota.supports_automatic_slot_rollback || ota.backup_slot_version);
  const partitionTiles = h(
    'div',
    { class: 'grid-2' },
    h(
      'div',
      { class: 'metric-cell' },
      hd(h('span', { class: 't-caption t-muted' }, '当前运行系统'), dot(ota.boot_confirmed == null ? 'muted' : ota.boot_confirmed ? 'ok' : 'warn')),
      h('strong', { class: 'mono t-title' }, `FerroOS ${ver}`),
      hint(ota.boot_confirmed == null ? '启动状态未上报' : ota.boot_confirmed ? '启动正常 · 已确认持久化运行' : '启动验证中 · 待确认稳定运行')
    ),
    h(
      'div',
      { class: 'metric-cell' },
      hd(h('span', { class: 't-caption t-muted' }, hasDualSlot ? '备用回退分区' : '闪存分区与升级防损保护'), dot(hasDualSlot ? 'info' : 'ok')),
      h('strong', { class: 'mono t-sub' }, hasDualSlot ? `FerroOS ${fVer(ota.backup_slot_version)}` : ota.layout_description || fTopo(ota.flash_topology)),
      hint(ota.kernel_partition_bytes ? `内核分区上限 ${fmtBytes(ota.kernel_partition_bytes)}` : '内核分区上限未上报')
    )
  );

  wrap = C(hd(row(8, h('h3', null, `固件分区状态与本地升级 (${fwLabel})`), bdg), null), stk(12, partitionTiles, fIn, host));
  wrap._uploadBusy = () => ph !== 'idle';
  wrap._syncLockUi = () => { if (ph !== 'flashing') paint(); };
  wrap._cleanup = () => {
    seq += 1;
    if (ctrl) { try { ctrl.abort(); } catch (_) {} ctrl = null; }
    if (stopP) { stopP(); stopP = null; }
    if (flashLock?.owner === 'local') flashLock.release('local');
  };
  return wrap;
}
