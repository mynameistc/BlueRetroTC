/*
 * Copyright (c) 2026, BlueRetroTC contributors
 * SPDX-License-Identifier: Apache-2.0
 *
 * BlueRetroTC extra settings. Kept out of struct config on purpose so the
 * official BlueRetro web config, which writes struct config byte for byte,
 * keeps working unchanged. Stored in NVS namespace "tc", key "cfg".
 */

#ifndef _TC_CFG_H_
#define _TC_CFG_H_

#include <stdint.h>
#include "zephyr/types.h"

#define TC_CFG_MAGIC0 'T'
#define TC_CFG_MAGIC1 'C'
#define TC_CFG_VERSION 1

/* DualSense trigger click: when it is applied */
enum {
    TC_TRIG_CLICK_FOLLOW_RUMBLE = 0, /* Upstream behaviour: only when the port's rumble is on */
    TC_TRIG_CLICK_ALWAYS,            /* On whatever the rumble setting */
    TC_TRIG_CLICK_OFF,               /* Never, even with rumble on */
    TC_TRIG_CLICK_MAX,
};

/* DualSense trigger click: how it feels */
enum {
    TC_TRIG_PROFILE_CLASSIC = 0, /* Upstream section-resistance curve, force scaled by strength */
    TC_TRIG_PROFILE_SNAP,        /* DualSense "weapon" effect: resistance that breaks at the click point */
    TC_TRIG_PROFILE_MAX,
};

#define TC_TRIG_STRENGTH_MIN 1
#define TC_TRIG_STRENGTH_MAX 8
#define TC_TRIG_POS_FROM_MAPPING 0 /* Click point follows the mapping's digital threshold */
#define TC_TRIG_POS_MAX 99         /* Otherwise a percentage of trigger travel, 1-99 */

struct tc_cfg {
    uint8_t magic[2];
    uint8_t version;
    uint8_t trig_click_mode;
    uint8_t trig_profile;
    uint8_t trig_strength;
    uint8_t trig_pos_l;
    uint8_t trig_pos_r;
    uint8_t reserved[8];
} __packed;

/* Live view of one console port, read with config command 0xC2 <port>.
 * This is the input after mapping, just before it is converted to the
 * console's wire format. Buttons are the generic PAD_* bits (see the web
 * config's btnList for what each one is on a given console); axes are
 * centered on 0 and already scaled to that console's range, in generic
 * direction (right and up are positive).
 */
#define TC_LIVE_MAGIC0 'T'
#define TC_LIVE_MAGIC1 'L'
#define TC_LIVE_VERSION 1
#define TC_LIVE_AXES 6

struct tc_live {
    uint8_t magic[2];
    uint8_t version;
    uint8_t port;
    uint8_t system_id;   /* WIRED_* */
    uint8_t dev_mode;    /* out_cfg dev_mode: 0 pad, 1 pad alt, 2 kb, 3 mouse */
    uint8_t connected;   /* a controller is assigned to this port and up */
    uint8_t bt_type;     /* BT_* of that controller, 0xFF if none */
    uint8_t bt_subtype;
    uint8_t reserved[3];
    uint32_t btns;       /* generic PAD_* bits */
    int16_t axes[TC_LIVE_AXES];     /* LX, LY, RX, RY, LT, RT */
    int16_t axes_max[TC_LIVE_AXES]; /* positive reach; 0 if the console has no such axis */
    int16_t axes_min[TC_LIVE_AXES]; /* negative reach, as a positive number */
} __packed;

/* Link signal strength, read with config command 0xC3 after a 0xC3 write starts a
 * measurement. Values are the most recent measurements (HCI Read RSSI), so a reading
 * lags one poll behind. LE links (config page, Switch 2 / BLE controllers) are in dBm.
 * Bluetooth Classic links (most controllers) are relative to the radio's "golden
 * range": 0 means comfortably in range, negative means that many dB below it.
 */
#define TC_RSSI_MAGIC0 'T'
#define TC_RSSI_MAGIC1 'R'
#define TC_RSSI_VERSION 1
#define TC_RSSI_PORTS 4

struct tc_rssi_port {
    uint8_t valid;
    uint8_t ble;
    int8_t rssi;
    uint8_t reserved;
} __packed;

struct tc_rssi {
    uint8_t magic[2];
    uint8_t version;
    uint8_t reserved;
    uint8_t conf_valid;  /* the config page's own link (always LE, dBm) */
    int8_t conf_rssi;
    uint8_t reserved2[2];
    struct tc_rssi_port port[TC_RSSI_PORTS];
} __packed;

/* Firmware update progress, read with config command 0xC4. The site uses it to
 * check that every byte sent without acknowledgement actually arrived. */
#define TC_OTA_MAGIC0 'T'
#define TC_OTA_MAGIC1 'O'
#define TC_OTA_VERSION 1

struct tc_ota_status {
    uint8_t magic[2];
    uint8_t version;
    uint8_t active;     /* an update is open */
    uint8_t error;      /* a write to flash failed */
    uint8_t reserved[3];
    uint32_t received;  /* bytes written so far */
} __packed;

extern struct tc_cfg tc_cfg;

void tc_cfg_init(void);
/* Validate and store a new config. Returns 0 on success, -1 if rejected. */
int32_t tc_cfg_set(const uint8_t *data, uint32_t len);

/* Controller-side buttons before mapping, read with config command 0xC5 after a
 * 0xC5 write selects the port. Lets the mapping page show which of the
 * controller's buttons is held ("press a button to assign"). Bits are generic
 * PAD_* ids, like map_cfg.src_btn; stick directions and analog triggers are set
 * once pushed past half way.
 */
#define TC_SRC_MAGIC0 'T'
#define TC_SRC_MAGIC1 'S'
#define TC_SRC_VERSION 1

struct tc_src {
    uint8_t magic[2];
    uint8_t version;
    uint8_t port;
    uint8_t connected;
    uint8_t bt_type;
    uint8_t bt_subtype;
    uint8_t reserved;
    uint16_t vid;
    uint16_t pid;        /* tells a Switch 2 GameCube pad from a Pro Controller 2 */
    uint32_t pressed[4];
} __packed;

struct wireless_ctrl;
/* Called by the adapter for each controller report, before mapping. */
void tc_src_capture(uint32_t port, const struct wireless_ctrl *in);
/* Copy the last capture for a port (zeros when none). */
void tc_src_get(uint32_t port, uint32_t pressed[4]);

#endif /* _TC_CFG_H_ */
