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

extern struct tc_cfg tc_cfg;

void tc_cfg_init(void);
/* Validate and store a new config. Returns 0 on success, -1 if rejected. */
int32_t tc_cfg_set(const uint8_t *data, uint32_t len);

#endif /* _TC_CFG_H_ */
