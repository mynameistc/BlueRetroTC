/*
 * Copyright (c) 2026, BlueRetroTC contributors
 * SPDX-License-Identifier: Apache-2.0
 */

#include <stdio.h>
#include <string.h>
#include "nvs.h"
#include "tc_cfg.h"
#include "adapter.h"

#define TC_NVS_NAMESPACE "tc"
#define TC_NVS_KEY "cfg"

struct tc_cfg tc_cfg;

static void tc_cfg_default(struct tc_cfg *cfg) {
    memset(cfg, 0, sizeof(*cfg));
    cfg->magic[0] = TC_CFG_MAGIC0;
    cfg->magic[1] = TC_CFG_MAGIC1;
    cfg->version = TC_CFG_VERSION;
    cfg->trig_click_mode = TC_TRIG_CLICK_FOLLOW_RUMBLE;
    cfg->trig_profile = TC_TRIG_PROFILE_CLASSIC;
    cfg->trig_strength = TC_TRIG_STRENGTH_MAX;
    cfg->trig_pos_l = TC_TRIG_POS_FROM_MAPPING;
    cfg->trig_pos_r = TC_TRIG_POS_FROM_MAPPING;
}

static int32_t tc_cfg_valid(const struct tc_cfg *cfg) {
    return cfg->magic[0] == TC_CFG_MAGIC0
        && cfg->magic[1] == TC_CFG_MAGIC1
        && cfg->version == TC_CFG_VERSION
        && cfg->trig_click_mode < TC_TRIG_CLICK_MAX
        && cfg->trig_profile < TC_TRIG_PROFILE_MAX
        && cfg->trig_strength >= TC_TRIG_STRENGTH_MIN
        && cfg->trig_strength <= TC_TRIG_STRENGTH_MAX
        && cfg->trig_pos_l <= TC_TRIG_POS_MAX
        && cfg->trig_pos_r <= TC_TRIG_POS_MAX;
}

void tc_cfg_init(void) {
    struct tc_cfg tmp;
    size_t size = sizeof(tmp);
    nvs_handle_t nvs;

    tc_cfg_default(&tc_cfg);

    if (nvs_open(TC_NVS_NAMESPACE, NVS_READONLY, &nvs) != ESP_OK) {
        printf("# %s: no stored TC config, using defaults\n", __FUNCTION__);
        return;
    }
    if (nvs_get_blob(nvs, TC_NVS_KEY, &tmp, &size) == ESP_OK
            && size == sizeof(tmp) && tc_cfg_valid(&tmp)) {
        memcpy(&tc_cfg, &tmp, sizeof(tc_cfg));
    }
    else {
        printf("# %s: stored TC config invalid, using defaults\n", __FUNCTION__);
    }
    nvs_close(nvs);

    printf("# %s: click_mode %d profile %d strength %d pos_l %d pos_r %d\n", __FUNCTION__,
        tc_cfg.trig_click_mode, tc_cfg.trig_profile, tc_cfg.trig_strength,
        tc_cfg.trig_pos_l, tc_cfg.trig_pos_r);
}

int32_t tc_cfg_set(const uint8_t *data, uint32_t len) {
    struct tc_cfg tmp;
    nvs_handle_t nvs;
    int32_t ret = -1;

    if (len != sizeof(tmp)) {
        printf("# %s: bad length %ld\n", __FUNCTION__, len);
        return -1;
    }
    memcpy(&tmp, data, sizeof(tmp));
    if (!tc_cfg_valid(&tmp)) {
        printf("# %s: rejected invalid config\n", __FUNCTION__);
        return -1;
    }

    memcpy(&tc_cfg, &tmp, sizeof(tc_cfg));

    if (nvs_open(TC_NVS_NAMESPACE, NVS_READWRITE, &nvs) == ESP_OK) {
        if (nvs_set_blob(nvs, TC_NVS_KEY, &tc_cfg, sizeof(tc_cfg)) == ESP_OK
                && nvs_commit(nvs) == ESP_OK) {
            ret = 0;
        }
        nvs_close(nvs);
    }
    if (ret) {
        printf("# %s: NVS write failed, setting kept until reboot\n", __FUNCTION__);
    }
    return ret;
}

/* ---- BlueRetroTC: controller-side buttons for the mapping page ---- */
static uint32_t tc_src_pressed[WIRED_MAX_DEV][4];

void tc_src_capture(uint32_t port, const struct wireless_ctrl *in) {
    uint32_t p[4];

    if (port >= WIRED_MAX_DEV || in == NULL) {
        return;
    }
    for (uint32_t i = 0; i < 4; i++) {
        p[i] = (uint32_t)in->btns[i].value;
    }
    /* Stick directions: PAD_LX_LEFT .. PAD_RY_UP, two per axis */
    for (uint32_t b = PAD_LX_LEFT; b <= PAD_RY_UP; b++) {
        const struct ctrl_axis *axis = &in->axes[b / 2];
        if (axis->meta == NULL) {
            continue;
        }
        int32_t v = btn_sign(axis->meta->polarity, b) * axis->value;
        int32_t reach = (v >= 0) ? axis->meta->abs_max : axis->meta->abs_min;
        if (reach > 0 && v > reach / 2) {
            p[0] |= BIT(b);
        }
    }
    /* Analog triggers */
    const uint8_t trig_btn[2] = {PAD_LM, PAD_RM};
    for (uint32_t t = 0; t < 2; t++) {
        const struct ctrl_axis *axis = &in->axes[TRIG_L + t];
        if (axis->meta && axis->meta->abs_max > 0 && axis->value > axis->meta->abs_max / 2) {
            p[0] |= BIT(trig_btn[t]);
        }
    }
    memcpy(tc_src_pressed[port], p, sizeof(p));
}

void tc_src_get(uint32_t port, uint32_t pressed[4]) {
    if (port >= WIRED_MAX_DEV) {
        memset(pressed, 0, sizeof(uint32_t) * 4);
        return;
    }
    memcpy(pressed, tc_src_pressed[port], sizeof(uint32_t) * 4);
}
