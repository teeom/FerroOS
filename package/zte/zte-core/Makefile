# SPDX-License-Identifier: GPL-2.0-only
include $(TOPDIR)/rules.mk

PKG_NAME:=zte-core
PKG_VERSION:=6.5.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only

ZTE_RS_DIR ?= $(if $(wildcard $(CURDIR)/../zte-rs/Cargo.toml),$(CURDIR)/../zte-rs,$(TOPDIR)/package/zte/zte-rs)

PKG_FILE_DEPENDS := \
	$(ZTE_RS_DIR) \
	$(CURDIR)/files

include $(INCLUDE_DIR)/package.mk

define Package/zte-core
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=FerroOS / ZWRT-OS unified pure-Rust multi-call control binary
  DEPENDS:=@(TARGET_zte_zx279133||TARGET_mediatek_filogic||TARGET_rockchip_armv8||TARGET_x86_64||TARGET_taurus||TARGET_rtl9617c) +TARGET_zte_zx279133:kmod-zte-npu +TARGET_zte_zx279133:kmod-zte-fnoffload +libgcc +usign +curl +ca-bundle
endef

define Package/zte-core/description
  Production hardware control, signed OTA updates, and FerroOS 6.1.5 ferro-apid
  deterministic HTTP-over-UDS control plane for OpenWrt (zero standalone
  legacy cockpit, zero AI/MCP features).
endef

define Package/zte-core/conffiles
/etc/config/zte_ota
/etc/config/ferroos
/etc/config/ferro_gate
/etc/ferro-gate/
/etc/config/socat
/etc/config/npu_proxy
/etc/npu-proxy/
endef

define Package/zte-core/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || { [ -x /etc/init.d/rpcd ] && /etc/init.d/rpcd reload >/dev/null 2>&1; } || true
endef

define Build/Prepare
	rm -rf $(PKG_BUILD_DIR)/zte-rs
	mkdir -p $(PKG_BUILD_DIR)/zte-rs
	$(CP) $(ZTE_RS_DIR)/Cargo.toml $(PKG_BUILD_DIR)/zte-rs/
	$(CP) $(ZTE_RS_DIR)/Cargo.lock $(PKG_BUILD_DIR)/zte-rs/
	$(CP) $(ZTE_RS_DIR)/crates $(PKG_BUILD_DIR)/zte-rs/
endef

define Build/Configure
endef

ifeq ($(CONFIG_TARGET_x86_64),y)
  RUST_TARGET_TRIPLE := x86_64-unknown-linux-musl
  RUST_LINKER_VAR := CARGO_TARGET_X86_64_UNKNOWN_LINUX_MUSL_LINKER
else
  RUST_TARGET_TRIPLE := aarch64-unknown-linux-musl
  RUST_LINKER_VAR := CARGO_TARGET_AARCH64_UNKNOWN_LINUX_MUSL_LINKER
endif

RUST_BASE_FLAGS := -C target-feature=-crt-static -C force-unwind-tables=no -C link-arg=-Wl,--gc-sections -C link-arg=-Wl,--as-needed -C link-arg=-Wl,--no-eh-frame-hdr
ifneq ($(filter aarch64,$(ARCH))$(filter y,$(CONFIG_aarch64)),)
  # ZX279133 Cortex-A53 has NO ARMv8 Crypto Extensions (aes/pmull/sha1/sha2);
  # disable crypto, aes, and sha2 explicitly alongside cortex-a53 so LLVM
  # never emits SIGILL CE instructions while keeping Cortex-A53 scheduling + CRC32.
  RUST_TARGET_FLAGS := -C target-cpu=cortex-a53 -C target-feature=-crypto -C target-feature=-aes,-sha2 $(RUST_BASE_FLAGS)
else
  RUST_TARGET_FLAGS := $(RUST_BASE_FLAGS)
endif

define Build/Compile
	env \
		PATH="$(HOME)/.cargo/bin:$(PATH)" \
		STAGING_DIR="$(STAGING_DIR)" \
		CARGO_TARGET_DIR="$(PKG_BUILD_DIR)/target" \
		$(RUST_LINKER_VAR)="$(TARGET_CC)" \
		RUSTFLAGS="$(RUST_TARGET_FLAGS)" \
		cargo build --release --offline --locked -p zte-core-bin --no-default-features --features production,ferro-api \
			--manifest-path $(PKG_BUILD_DIR)/zte-rs/Cargo.toml \
			--bin zte-core \
			--target $(RUST_TARGET_TRIPLE)
	$(TARGET_CROSS)objcopy -R .eh_frame -R .eh_frame_hdr -R .gcc_except_table $(PKG_BUILD_DIR)/target/$(RUST_TARGET_TRIPLE)/release/zte-core
endef

ZWRT_BUILD_ID ?= $(shell git -C "$(CURDIR)" rev-parse --verify HEAD 2>/dev/null || git -C "$(TOPDIR)" rev-parse --verify HEAD 2>/dev/null)
APPLET_TABLE := $(ZTE_RS_DIR)/crates/zte-core-bin/applets.list
core_links = $(shell awk '($$1=="production" || $$1=="ferro-api") && $$4=="$(1)" {print $$2}' $(APPLET_TABLE))

define Package/zte-core/install
	$(INSTALL_DIR) $(1)/sbin $(1)/usr/sbin $(1)/usr/libexec \
		$(1)/etc/config \
		$(1)/etc/hotplug.d/dhcp $(1)/etc/hotplug.d/iface $(1)/etc/hotplug.d/net $(1)/etc/hotplug.d/ntp $(1)/etc/uci-defaults
	$(INSTALL_BIN) $(PKG_BUILD_DIR)/target/$(RUST_TARGET_TRIPLE)/release/zte-core $(1)/usr/sbin/zte-core
	$(LN) /usr/sbin/zte-core $(1)/sbin/zwrt-core
	$(foreach app,$(call core_links,sbin),$(LN) zte-core $(1)/usr/sbin/$(app);)
	$(foreach app,$(call core_links,libexec),$(LN) ../sbin/zte-core $(1)/usr/libexec/$(app);)
	$(if $(filter y,$(CONFIG_TARGET_taurus) $(CONFIG_TARGET_rtl9617c)),$(LN) zte-core $(1)/usr/sbin/zte-npu-status)
	$(INSTALL_DIR) $(1)/etc/init.d $(1)/usr/share/zte-ota/keys
	python3 -c 'import re, sys; sys.exit(0 if re.fullmatch(r"[0-9a-f]{40}", sys.argv[1]) else 1)' "$(ZWRT_BUILD_ID)"
	printf '%s\n' "$(ZWRT_BUILD_ID)" > $(1)/etc/zwrt_build
	$(INSTALL_BIN) ./files/etc/init.d/zte-ota-confirm $(1)/etc/init.d/zte-ota-confirm
	$(INSTALL_BIN) ./files/etc/init.d/ferro-apid $(1)/etc/init.d/ferro-apid
	$(INSTALL_BIN) ./files/etc/init.d/ferro-led $(1)/etc/init.d/ferro-led
	$(INSTALL_BIN) ./files/etc/init.d/ferro-wifi-gate $(1)/etc/init.d/ferro-wifi-gate
	$(INSTALL_BIN) ./files/etc/init.d/ferro-npu-proxy $(1)/etc/init.d/ferro-npu-proxy
	$(INSTALL_BIN) ./files/etc/init.d/ferro-gate $(1)/etc/init.d/ferro-gate
	$(INSTALL_BIN) ./files/etc/init.d/socat-fwd $(1)/etc/init.d/socat-fwd
	if [ -f ./files/usr/share/zte-ota/keys/release-current.pub ]; then \
		$(INSTALL_DATA) ./files/usr/share/zte-ota/keys/release-current.pub $(1)/usr/share/zte-ota/keys/; \
	fi
	$(INSTALL_CONF) ./files/etc/config/zte_ota $(1)/etc/config/zte_ota
	$(INSTALL_CONF) ./files/etc/config/ferroos $(1)/etc/config/ferroos
	$(INSTALL_CONF) ./files/etc/config/ferro_gate $(1)/etc/config/ferro_gate
	$(INSTALL_CONF) ./files/etc/config/socat $(1)/etc/config/socat
	$(INSTALL_DATA) ./files/etc/hotplug.d/iface/96-ferro-gate $(1)/etc/hotplug.d/iface/96-ferro-gate
	$(INSTALL_DATA) ./files/etc/hotplug.d/iface/97-ferro-wifi-gate $(1)/etc/hotplug.d/iface/97-ferro-wifi-gate
	$(INSTALL_DATA) ./files/etc/hotplug.d/iface/98-ferro-pkg-restore $(1)/etc/hotplug.d/iface/98-ferro-pkg-restore
	$(INSTALL_DATA) ./files/etc/hotplug.d/iface/98-npu-proxy $(1)/etc/hotplug.d/iface/98-npu-proxy
	$(INSTALL_DATA) ./files/etc/hotplug.d/iface/99-zte-ota-check $(1)/etc/hotplug.d/iface/99-zte-ota-check
	$(INSTALL_DATA) ./files/etc/hotplug.d/net/95-ferro-iface-limits $(1)/etc/hotplug.d/net/95-ferro-iface-limits
	$(INSTALL_DATA) ./files/etc/hotplug.d/ntp/98-ferro-pkg-restore $(1)/etc/hotplug.d/ntp/98-ferro-pkg-restore
	$(INSTALL_BIN) ./files/etc/hotplug.d/dhcp/25-ferro-dhcp-fp $(1)/etc/hotplug.d/dhcp/25-ferro-dhcp-fp
	$(INSTALL_BIN) ./files/etc/uci-defaults/13-ferro-migrate-early $(1)/etc/uci-defaults/13-ferro-migrate-early
	$(INSTALL_BIN) ./files/etc/uci-defaults/95-ferro-migrate $(1)/etc/uci-defaults/95-ferro-migrate
endef

$(eval $(call BuildPackage,zte-core))
