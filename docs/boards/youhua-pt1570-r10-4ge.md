# 友华 PT1570-R10 4GE（Realtek RTL9617C Taurus）FerroOS 支持说明

> 适用仓库：`https://github.com/teeom/FerroOS`  
> 维护分支：`taurus/pt1570-r10`（基于 FerroOS v6.5.0，已在 PT1570-R10 4GE 实机验证）  
> 说明：上游 `Heroicus/FerroOS` 从 v7.0 起对 FerroOS 目录和组件做了大规模重构，本分支的板级修复先在 v6.5.0 上验证和固化；移植到新的上游版本前请按「分支与上游同步」一节的流程验证。

PT1570-R10 4GE 是友华基于 Realtek RTL9617C（Taurus）的 10G-EPON 光猫。和 ZX279133 的 G100S/G100P 不同，这台机器没有 ZTE NPU，网络和 Wi-Fi 走 Realtek 的 PE 流表、`rtw89` 与开源 WFO。FerroOS 在这台机器上可以正常启动、上网、Wi-Fi、IPv6、DDNS、防火墙和透明代理，但涉及 ZTE NPU 专属功能的部分需要按本说明区分。

## 1. 硬件与识别信息

| 项目 | 规格 / 识别值 |
| :--- | :--- |
| 设备型号 | 友华 PT1570-R10 4GE |
| `board_id` | `pt1570-r10-4ge` |
| `compatible` | `youhua,pt1570-r10-4ge` |
| DTS | `rtl9617c-pt1570-r10-4ge.dts` |
| SoC / CPU | Realtek RTL9617C（Taurus），4× ARM64 Cortex-A55，OPP 500–1200 MHz |
| 内存 | 512 MiB DDR（DTS `memory@0` 为 512 MiB；系统报告约 461 MiB 可用） |
| 闪存 | 256 MiB SPI-NAND（128 KiB PEB，单 UBI，`fitblk`） |
| PON | 10G-EPON，BOSA 光前端（I2C `@0x51`）；实测 `EPON_LINK_UP` 可注册 |
| 有线网口 | 4× 1G LAN（`lan1`..`lan4`，内部 PHY） |
| Wi-Fi 6 | 5 GHz RTL8852CE（`pci10ec,c852`）+ 2.4 GHz RTL8192XBE（`pci10ec,0192`），`rtw89` + `kmod-rtl9617c-wfo` |
| USB | 1× USB 3.0 控制器，R10-4GE DTS 限制为 `high-speed`（USB 2.0 速率） |
| 串口 | UART 115200 8N1，3.3V TTL；TX 对 GND 为 3.3V，调试时只接 GND/TX/RX |
| 原厂基线（样机） | 硬件版本 `V2.01.02`，软件版本 `V3.04.15711U05`（10G-EPON 4+1+WiFi6，C 系统） |

> 原厂设备标识号、宽带账号密码、Wi-Fi 密码、DDNS 密钥等属于个人敏感信息，不应写入公开文档或提交到仓库。

## 2. 原厂闪存布局

以下布局来自本机 `/proc/mtd`、U-Boot 环境与 DTS，和 `rtl9617c-pt1570-r10-4ge.dts` 一致：

| MTD | 标签 | 起始偏移 | 大小 | 说明 |
| :--- | :--- | ---: | ---: | :--- |
| `mtd0` | `boot` | `0x000000` | `0x200000` (2 MiB) | 只读；U-Boot / BL2 / BL31 FIP |
| — | 预留间隙 | `0x200000` | `0x080000` (512 KiB) | 未分配 |
| `mtd1` | `env` | `0x280000` | `0x040000` (256 KiB) | U-Boot 主环境 |
| `mtd2` | `env2` | `0x2c0000` | `0x040000` (256 KiB) | U-Boot 冗余环境 |
| `mtd3` | `static_conf` | `0x300000` | `0x040000` (256 KiB) | 原厂静态配置 |
| `mtd4` | `ubi_device` | `0x340000` | `0x0f5c0000` (251648 KiB ≈ 245.75 MiB) | `fit` 固件卷、`factory` 校准/身份卷、`rootfs_data` 动态数据 |

U-Boot 的 `mtdparts` 为：

```text
mtdparts=ca_spinand_flash:2048K(boot),256K@0x280000(env),256K@0x2c0000(env2),256K@0x300000(static_conf),251648K@0x340000(ubi_device)
```

FerroOS 使用 `fitblk_single_ubi`（兼容版本 `1.0`）布局，固件包为 `*-squashfs-sysupgrade.itb`。

## 3. 刷机与备份注意事项

### 3.1 首次迁移前备份

首次刷 FerroOS 前务必完整备份原厂分区的可读内容（至少 `mtd0`–`mtd4`，其中 `env/env2/static_conf` 和 `ubi_device` 最容易被后续刷机覆盖）。已有实战备份文件示例：

- `mtd0-boot.bin` / `boot-main.bin`
- `mtd1-env.bin`
- `mtd2-env2.bin`
- `mtd3-static_conf.bin`
- `mtd4-ubi_device.bin` / `ubi_device-main.bin`

其中 `factory` UBI 卷包含 MAC、PON 序列号、光模块校准数据，不能丢失。

### 3.2 首次进入 U-Boot 救砖/迁移

- U-Boot Web Failsafe：**`http://192.168.0.1/`**，使用 1G LAN 口（`lan2`..`lan4` 任意一个；不要依赖 2.5G/未知网卡）连接。
- 仅在确认本机 DTS 为 `youhua,pt1570-r10-4ge` 时刷入 R10-4GE 的 factory / sysupgrade 镜像；**不要和 PT1570-H10-CT/CU 2.5G 或 TYFZA1 镜像混刷**。
- `.itb` 必须小于 48 MiB，未压缩内核 `Image` 必须小于 16 MiB。
- 需要串口时使用 3.3V TTL（115200 8N1）。原厂 U-Boot 提示符为 `TAURUS#`，`tftpboot`/`loady`/`nand`/`spi-nand` 等命令可用；不要将 5V 串口接到板子。

### 3.3 日常升级（FerroOS 已运行时）

1. 打开 `http://192.168.1.1/ferro/#/system/ota`（固件更新）。
2. 选择本地固件，文件名必须匹配 **`*-sysupgrade.itb`**（`.itb` 拓扑会自动启用，`.bin`/recovery/transit 镜像会被拦截）。
3. UI 会校验 SHA-256 和机型分区兼容性，默认保留用户配置（`/etc/config`、`/etc/ferro`、`/etc/mihomo/config.yaml` 等）。
4. 写入期间不要断电，等待约 45–90 秒自动重启。

也可在 SSH 下执行：

```sh
sha256sum /tmp/fw.itb
setsid sysupgrade -v /tmp/fw.itb > /tmp/su.log 2>&1 < /dev/null &
```

> 刷机后 PPPoE 重新拨号可能改变 IPv6 PD 前缀，DDNS 需要能跟随前缀变化（见第 5 节）。

## 4. 本分支已实现/验证的功能

| 功能 | 状态 | 说明 |
| :--- | :---: | :--- |
| 10G-EPON 光链路 | ✅ | `EPON_LINK_UP`，PON 状态/MPCP/流量 sysfs 适配 R10 实机 |
| 4×GE LAN | ✅ | `lan1`..`lan4` 桥接 `br-lan` |
| Wi-Fi 6（2.4G + 5G） | ✅ | `rtw89` + `rtl9617c-wfo`；支持 WPA2/WPA3，`psk-mixed`（WPA/WPA2 混合）已加入 |
| CPU 智能调频 | ✅ | `ferro-cpufreq` 开机执行 `ferro-ops cpufreq-apply`，重启后保留 `schedutil` 策略 |
| 本地 `.itb` 固件上传 | ✅ | 前端按 `flash_topology=fitblk_single_ubi` 自动接受 `*-sysupgrade.itb` |
| IPv6 / DDNS | ✅ | RA + DHCPv6 + PD；DDNS 使用 `get-ipv6.sh`（见第 5 节） |
| IPv6 入站转发 | ✅ | 支持 `wan→lan` 防火墙规则；例如 NAS 的 TCP 5666/5667/8099 |
| 外网禁 ping | ✅ | 可移除 IPv4 `Allow-Ping` 与 IPv6 `echo-request/echo-reply`，保留 PMTU/NDP 必需类型 |
| 防火墙规则编辑 | ✅ | 匿名 UCI 规则返回的 `@rule[N]` 可正确解析编辑/删除 |
| mihomo TPROXY | ✅ | 修复入站连接回包被 tproxy 劫持：`prerouting` 增加 `ct direction reply return` |
| 控制台端口转发 | ✅ | 示例：`WAN-9999-Console` 将外网 TCP 9999 DNAT 到本机 80 |
| 透明代理保存 | ✅ | `/api/traffic/qos` 不再依赖缺失的 `zte-npu-status` 外部进程；TCP CC 可设为 `cubic`/`reno` |

## 5. 已知限制与运维建议

### 5.1 智能流控硬件限制

PT1570-R10 使用 Realtek RTL9617C，没有 ZX279133 的 NPU 8 队列硬件，也没有 `sqm-npu-ctl` / `/etc/init.d/sqm-npu`。因此：

- Web UI 的「智能流控」页面可以保存配置，并实际设置内核支持的 TCP 拥塞控制（本机内核为 `reno`、`cubic`；不支持 `bbr`）；
- 但 **8 队列 NPU 整形、分应用流量调度和硬件限速不会生效**（`/api/traffic/qos` 返回的 `sqm_live.available` 为 `false`）；
- 如果需要在 Taurus 上做真正的带宽整形，需要单独接入 Linux `tc` 软件队列或 Realtek 的 `rtl9617c-qos-v2` 内核方案，这不在当前分支的默认镜像中。

### 5.2 IPv6 DDNS 与 PD 前缀

- PPPoE 重拨后 WAN 接口地址和 LAN PD 前缀都可能改变；`get-ipv6.sh` 应从 `pppoe-wan`/`wan` 选择 `scope global` 的 IPv6 地址（排除 `fe80::` 和 ULA `fc00::/7`）。
- 在 FerroOS DDNS 页面或 `/etc/config/ddns` 中，建议设置：

```text
option ip_source 'script'
option ip_script '/usr/lib/ddns/get-ipv6.sh'
option lookup_host 'ferro.godzilla.top'   # 仅示例，填自己的域名
option use_ipv6 '1'
```

  **不要**使用 `ip_source 'network'` 搭配 `wan_6`，本机实测会选到 `fe80::` 链路本地地址导致阿里云更新失败。

### 5.3 外网端口

- 部分运营商/地区会封锁入站 TCP 80、8080 等常见端口；实测 9999 可用时，可保留 `WAN-9999-Console` 转发到本机 80，然后访问 `http://<域名>:9999/ferro/`。
- 公网访问管理页时应使用强密码；不要放行 7890/7893/9090 等 mihomo 面板端口到 WAN。
- 8080/9999 等规则要写入 `/etc/config/firewall` 并确认 `fw4 reload` 后仍然存在。

### 5.4 温度显示

- 光模块温度通过 BOSA（I2C `@0x51`）读取；SoC/光模块温度可正常显示。
- Wi-Fi 射频温度取决于 `rtw89` 驱动是否暴露对应 `hwmon`；本机没有 Wi-Fi 射频温度传感器时 UI 显示 `—` 属于硬件/驱动限制。

## 6. 分支与上游同步

本 fork：<https://github.com/teeom/FerroOS>，远端约定：

| 远端 | 仓库 | 用途 |
| :--- | :--- | :--- |
| `origin` | `https://github.com/Heroicus/FerroOS.git` | 上游只读同步源 |
| `fork` | `git@github.com:teeom/FerroOS.git` | 本 fork 推送目标 |

分支约定：

- `main`：与上游 `Heroicus/FerroOS:main` 保持同一份提交，不叠加板级修改。
- `taurus/pt1570-r10`：PT1570-R10 4GE 的板级修复分支，当前基于 v6.5.0；已在本机实机验证。

同步上游 `main`（只做 fast-forward，不改写历史）：

```sh
git fetch origin
git push fork origin/main:main
```

维护板级分支时，先检查上游变化再决定 rebase/移植（上游 v7.x 已将 `package/zte/zte-rs` 重构为 `package/ferro/ferro-rs`，不要直接强制 rebase 未验证的 v6.5.0 板级补丁到生产固件）：

```sh
git fetch origin
git switch taurus/pt1570-r10
git log --oneline HEAD..origin/main | Select-Object -First 20
# 在上游兼容性确认后，再 rebase / cherry-pick 并重新实机验证
```

## 7. 从本 fork 构建 R10-4GE 固件

本分支不能单独作为完整 OpenWrt 源码树使用，需要配合 `crysister/rtl9617c-immortalwrt`（`taurus/generic` 目标）作为 feed/buildroot：

1. 在构建树 `.config` 中选择 R10 设备（或使用已有的 PT1570 defconfig 后切换）：

```text
CONFIG_TARGET_taurus=y
CONFIG_TARGET_taurus_generic=y
CONFIG_TARGET_taurus_generic_DEVICE_youhua_pt1570_r10_4ge=y
CONFIG_PACKAGE_ferro-cpufreq=y
```

2. 将本 fork 的 `package/zte` 作为 `ferroos` feed 链接到构建树，例如：

```sh
ln -s /path/to/FerroOS/package/zte feeds/ferroos
```

3. 如使用本分支的 `ferro-cpufreq` 包，请确认目标镜像包列表已包含它（本机验证时在 `target/linux/taurus/image/Makefile` 的 `RTL9617C_COMMON_PACKAGES` 中加入 `ferro-cpufreq`，并在 `.config` 设置 `CONFIG_PACKAGE_ferro-cpufreq=y`）。
4. 构建（i9-12900H 等机器可用 `-j16`）：

```sh
make -j16
```

产物：

```text
bin/targets/taurus/generic/immortalwrt-taurus-generic-youhua_pt1570_r10_4ge-squashfs-sysupgrade.itb
```

> 每次向上游同步后，至少重新验证：PON 注册、IPv6 PD/DDNS、Wi-Fi `psk-mixed`、本地 `.itb` 上传、防火墙规则编辑、mihomo TPROXY 和 9999 控制台转发。
