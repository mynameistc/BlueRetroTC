/*
 * Copyright (c) 2026, BlueRetroTC contributors
 * SPDX-License-Identifier: Apache-2.0
 */

#include <stdio.h>
#include <string.h>
#include "nvs.h"
#include "tc_cfg.h"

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
