# SPDX-License-Identifier: GPL-2.0-only
include $(TOPDIR)/rules.mk

PKG_NAME:=ferro-cpufreq
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/ferro-cpufreq
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=Re-apply the saved cpufreq policy at boot
  DEPENDS:=+zte-core
  PROVIDES:=ferro-cpufreq
endef

define Package/ferro-cpufreq/description
  Upstream ships this init script in ferro-base-defaults, which the Taurus
  (RTL9617C) image does not include. Without it nothing calls
  `ferro-ops cpufreq-apply` at boot, so the governor falls back to the kernel
  default (`userspace`, fixed frequency) after every reboot -- silently
  discarding the policy saved from the Web UI, including any "smart scaling"
  (schedutil) selection.
endef

# File-only package: no source tree, nothing to compile.
define Build/Prepare
endef

define Build/Compile
endef

define Package/ferro-cpufreq/install
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./files/etc/init.d/cpufreq $(1)/etc/init.d/cpufreq
endef

$(eval $(call BuildPackage,ferro-cpufreq))