/*
 * Copyright (c) 2019-2024, Jacques Gagnon
 * SPDX-License-Identifier: Apache-2.0
 */

#include <stdio.h>
#include <string.h>
#include <esp32/rom/crc.h>
#include <esp_timer.h>
#include "adapter/adapter.h"
#include "adapter/config.h"
#include "adapter/tc_cfg.h"
#include "bluetooth/host.h"
#include "ps.h"

static void bt_hid_cmd_ps5_set_conf(struct bt_dev *device, void *report);

static void bt_hid_cmd_ps4_set_conf(struct bt_dev *device, void *report) {
    struct bt_hidp_ps4_set_conf *set_conf = (struct bt_hidp_ps4_set_conf *)bt_hci_pkt_tmp.hidp_data;

    bt_hci_pkt_tmp.hidp_hdr.hdr = BT_HIDP_DATA_OUT;
    bt_hci_pkt_tmp.hidp_hdr.protocol = BT_HIDP_PS4_SET_CONF;

    memcpy((void *)set_conf, report, sizeof(*set_conf));

    set_conf->crc = crc32_le((uint32_t)~0xFFFFFFFF, (void *)&bt_hci_pkt_tmp.hidp_hdr,
        sizeof(bt_hci_pkt_tmp.hidp_hdr) + sizeof(*set_conf) - sizeof(set_conf->crc));

    bt_hid_cmd(device->acl_handle, device->intr_chan.dcid, BT_HIDP_DATA_OUT, BT_HIDP_PS4_SET_CONF, sizeof(*set_conf));
}

/* Fill one trigger's 11 effect bytes (mode + 10 params) of the 0x31 report.
 * perc: click point as a percentage of travel, or -1 for no effect.
 */
static void bt_hid_ps5_trigger_effect(uint8_t *eff, int32_t perc) {
    memset(eff, 0x00, 11);

    if (perc < 0) {
        return; /* Mode 0x00: no effect */
    }
    if (perc > 100) {
        perc = 100;
    }

    if (tc_cfg.trig_profile == TC_TRIG_PROFILE_SNAP) {
        /* "Weapon" effect: resistance from start zone to end zone, then it
         * gives way, like the GameCube trigger's click into the digital button.
         * Zones are 0-9 across the trigger's travel; start 2-7, end start+1-8.
         */
        int32_t end_zone = (perc * 9 + 50) / 100;
        if (end_zone < 3) {
            end_zone = 3;
        }
        if (end_zone > 8) {
            end_zone = 8;
        }
        int32_t start_zone = end_zone - 2;
        if (start_zone < 2) {
            start_zone = 2;
        }
        uint16_t zones = (1 << start_zone) | (1 << end_zone);

        eff[0] = 0x25;
        eff[1] = zones & 0xFF;
        eff[2] = zones >> 8;
        eff[3] = tc_cfg.trig_strength - 1;
    }
    else {
        /* Upstream's section resistance curve, with the force scaled by strength
         * (strength 8 is exactly upstream's 0xFF).
         */
        uint8_t value = (perc * 255) / 100;
        uint8_t start = (uint8_t)(0x94 * (value / 255.0));
        uint8_t force = (uint8_t)((0xb4 - start) * (value / 255.0) + start);

        eff[0] = 0x02;
        eff[1] = start;
        eff[2] = force;
        eff[3] = (uint8_t)((0xFF * tc_cfg.trig_strength) / TC_TRIG_STRENGTH_MAX);
    }
}

static int32_t bt_hid_ps5_trigger_click_enabled(struct bt_dev *device) {
    switch (tc_cfg.trig_click_mode) {
        case TC_TRIG_CLICK_ALWAYS:
            return 1;
        case TC_TRIG_CLICK_OFF:
            return 0;
        default:
            return config.out_cfg[device->ids.out_idx].acc_mode == ACC_RUMBLE
                || config.out_cfg[device->ids.out_idx].acc_mode == ACC_BOTH;
    }
}

static void bt_hid_cmd_ps5_trigger_init(struct bt_dev *device) {
    int32_t perc_threshold_l = -1;
    int32_t perc_threshold_r = -1;
    int32_t dev = device->ids.id;
    uint32_t map_cnt_l = 0;
    uint32_t map_cnt_r = 0;

    if (wired_adapter.system_id == WIRED_AUTO) {
        /* Can't configure feature if target system is unknown */
        return;
    }

    printf("# %s\n", __FUNCTION__);

    /* Make sure meta desc is init */
    adapter_meta_init();

    /* Go through the list of mappings, looking for PAD_RM and PAD_LM */
    for (uint32_t i = 0; i < config.in_cfg[dev].map_size; i++) {
        if (config.in_cfg[dev].map_cfg[i].dst_btn < BR_COMBO_BASE_1) {
            uint8_t is_axis = btn_is_axis(config.in_cfg[dev].map_cfg[i].dst_id, config.in_cfg[dev].map_cfg[i].dst_btn);
            if (config.in_cfg[dev].map_cfg[i].src_btn == PAD_RM) {
                map_cnt_r++;
                if (is_axis) {
                    continue;
                }
                if (config.in_cfg[dev].map_cfg[i].perc_threshold > perc_threshold_r) {
                    perc_threshold_r = config.in_cfg[dev].map_cfg[i].perc_threshold;
                }
            }
            else if (config.in_cfg[dev].map_cfg[i].src_btn == PAD_LM) {
                map_cnt_l++;
                if (is_axis) {
                    continue;
                }
                if (config.in_cfg[dev].map_cfg[i].perc_threshold > perc_threshold_l) {
                    perc_threshold_l = config.in_cfg[dev].map_cfg[i].perc_threshold;
                }
            }
        }
    }
    /* If only one mapping exist do not set resistance */
    if (map_cnt_r < 2) {
        perc_threshold_r = -1;
    }
    if (map_cnt_l < 2) {
        perc_threshold_l = -1;
    }

    /* BlueRetroTC: a fixed click point overrides the mapping */
    if (tc_cfg.trig_pos_r != TC_TRIG_POS_FROM_MAPPING) {
        perc_threshold_r = tc_cfg.trig_pos_r;
    }
    if (tc_cfg.trig_pos_l != TC_TRIG_POS_FROM_MAPPING) {
        perc_threshold_l = tc_cfg.trig_pos_l;
    }

    /* BlueRetroTC: click turned off clears both effects */
    if (!bt_hid_ps5_trigger_click_enabled(device)) {
        perc_threshold_r = -1;
        perc_threshold_l = -1;
    }

    struct bt_hidp_ps5_set_conf ps5_set_conf = {
        .conf0 = 0x02,
        .cmd = 0x0c,
    };

    bt_hid_ps5_trigger_effect(&ps5_set_conf.r2_trigger_motor_mode, perc_threshold_r);
    bt_hid_ps5_trigger_effect(&ps5_set_conf.l2_trigger_motor_mode, perc_threshold_l);

    printf("# %s: profile %d strength %d R %ld L %ld\n", __FUNCTION__,
        tc_cfg.trig_profile, tc_cfg.trig_strength, perc_threshold_r, perc_threshold_l);

    bt_hid_cmd_ps5_set_conf(device, (void *)&ps5_set_conf);
}

/* BlueRetroTC: re-apply the trigger click to every DualSense that is up */
void bt_hid_ps5_trigger_refresh_all(void) {
    for (uint32_t i = 0; i < BT_MAX_DEV; i++) {
        struct bt_dev *device = NULL;

        bt_host_get_dev_from_id(i, &device);
        if (device
                && atomic_test_bit(&device->flags, BT_DEV_HID_INIT_DONE)
                && device->ids.type == BT_PS
                && device->ids.subtype == BT_PS5_DS
                && device->ids.report_type == BT_HIDP_PS5_STATUS) {
            bt_hid_cmd_ps5_trigger_init(device);
        }
    }
}

static void bt_hid_ps5_init_callback(void *arg) {
    struct bt_dev *device = (struct bt_dev *)arg;

    if (device->ids.report_type != BT_HIDP_PS4_STATUS) {
        struct bt_data *bt_data = &bt_adapter.data[device->ids.id];
        struct bt_hidp_ps5_set_conf *set_conf = (struct bt_hidp_ps5_set_conf *)bt_data->base.output;

        /* Init output data for Rumble/LED feedback */
        memset(set_conf, 0x00, sizeof(*set_conf));
        set_conf->conf0 = 0x02;
        set_conf->cmd = 0x02;
        set_conf->conf1 = 0x04;
        set_conf->use_accurate_rumble = 0x04;
        set_conf->leds = hw_config.ps_ctrl_colors[device->ids.out_idx];

        struct bt_hidp_ps5_set_conf ps5_clear_led = {
            .conf0 = 0x02,
            .conf1 = 0x08,
        };
        struct bt_hidp_ps5_set_conf ps5_set_led = {
            .conf0 = 0x02,
            .conf1 = 0x04,
        };
        ps5_set_led.leds = hw_config.ps_ctrl_colors[device->ids.out_idx];
        printf("# %s\n", __FUNCTION__);

        bt_hid_cmd_ps5_set_conf(device, (void *)&ps5_clear_led);
        bt_hid_cmd_ps5_set_conf(device, (void *)&ps5_set_led);

        /* Set trigger "click" haptic effect (BlueRetroTC: see tc_cfg) */
        if (bt_hid_ps5_trigger_click_enabled(device)) {
            bt_hid_cmd_ps5_trigger_init(device);
        }
    }

    esp_timer_delete(device->timer_hdl);
    device->timer_hdl = NULL;

    atomic_set_bit(&device->flags, BT_DEV_HID_INIT_DONE);
    printf("# PS init done\n");
}

static void bt_hid_cmd_ps5_set_conf(struct bt_dev *device, void *report) {
    struct bt_hidp_ps5_set_conf *set_conf = (struct bt_hidp_ps5_set_conf *)bt_hci_pkt_tmp.hidp_data;

    bt_hci_pkt_tmp.hidp_hdr.hdr = BT_HIDP_DATA_OUT;
    bt_hci_pkt_tmp.hidp_hdr.protocol = BT_HIDP_PS5_SET_CONF;

    memcpy((void *)set_conf, report, sizeof(*set_conf));

    set_conf->crc = crc32_le((uint32_t)~0xFFFFFFFF, (void *)&bt_hci_pkt_tmp.hidp_hdr,
        sizeof(bt_hci_pkt_tmp.hidp_hdr) + sizeof(*set_conf) - sizeof(set_conf->crc));

    bt_hid_cmd(device->acl_handle, device->intr_chan.dcid, BT_HIDP_DATA_OUT, BT_HIDP_PS5_SET_CONF, sizeof(*set_conf));
}

void bt_hid_cmd_ps_set_conf(struct bt_dev *device, void *report) {
    switch (device->ids.subtype) {
        case BT_PS5_DS:
            bt_hid_cmd_ps5_set_conf(device, report);
            break;
        default:
            bt_hid_cmd_ps4_set_conf(device, report);
            break;
    }
}

void bt_hid_ps_init(struct bt_dev *device) {
#ifndef CONFIG_BLUERETRO_TEST_FALLBACK_REPORT
    struct bt_data *bt_data = &bt_adapter.data[device->ids.id];
    struct bt_hidp_ps4_set_conf *set_conf = (struct bt_hidp_ps4_set_conf *)bt_data->base.output;

    /* Init output data for Rumble/LED feedback */
    set_conf->conf0 = 0xc4;
    set_conf->conf1 = 0x03;
    set_conf->leds = hw_config.ps_ctrl_colors[bt_data->base.pids->out_idx];

    switch (device->ids.subtype) {
        case BT_PS5_DS:
            bt_hid_ps5_init_callback((void *)device);
            break;
        default:
        {
            const esp_timer_create_args_t ps5_timer_args = {
                .callback = &bt_hid_ps5_init_callback,
                .arg = (void *)device,
                .name = "ps5_init_timer"
            };
            struct bt_hidp_ps4_set_conf ps4_set_conf = {
                .conf0 = 0xc0,
                .conf1 = 0x07,
            };
            ps4_set_conf.leds = hw_config.ps_ctrl_colors[device->ids.out_idx];

            printf("# %s\n", __FUNCTION__);

            esp_timer_create(&ps5_timer_args, (esp_timer_handle_t *)&device->timer_hdl);
            esp_timer_start_once(device->timer_hdl, 1000000);
            bt_hid_cmd_ps4_set_conf(device, (void *)&ps4_set_conf);
            break;
        }
    }
#endif
}

void bt_hid_ps_hdlr(struct bt_dev *device, struct bt_hci_pkt *bt_hci_acl_pkt, uint32_t len) {
    uint32_t hidp_data_len = len - (BT_HCI_H4_HDR_SIZE + BT_HCI_ACL_HDR_SIZE
                                    + sizeof(struct bt_l2cap_hdr) + sizeof(struct bt_hidp_hdr));

    switch (bt_hci_acl_pkt->sig_hdr.code) {
        case BT_HIDP_DATA_IN:
            switch (bt_hci_acl_pkt->hidp_hdr.protocol) {
                case BT_HIDP_HID_STATUS:
                    if (device->ids.report_type != BT_HIDP_HID_STATUS) {
                        bt_type_update(device->ids.id, BT_PS, BT_SUBTYPE_DEFAULT);
                        device->ids.report_type = BT_HIDP_HID_STATUS;
                    }
                    bt_host_bridge(device, bt_hci_acl_pkt->hidp_hdr.protocol, bt_hci_acl_pkt->hidp_data, hidp_data_len);
                    break;
                case BT_HIDP_PS4_STATUS:
                    if (device->ids.report_type != BT_HIDP_PS4_STATUS) {
                        bt_type_update(device->ids.id, BT_PS, BT_SUBTYPE_DEFAULT);
                        device->ids.report_type = BT_HIDP_PS4_STATUS;
                    }
#ifdef CONFIG_BLUERETRO_ADAPTER_RUMBLE_TEST
                    struct bt_hidp_ps4_set_conf rumble4 = {
                        .conf0 = 0xc4,
                        .conf1 = 0x03,
                    };
                    rumble4.r_rumble = bt_hci_acl_pkt->hidp_data[10];
                    rumble4.l_rumble = bt_hci_acl_pkt->hidp_data[9];
                    bt_hid_cmd_ps4_set_conf(device, &rumble4);
#else
                    bt_host_bridge(device, bt_hci_acl_pkt->hidp_hdr.protocol, bt_hci_acl_pkt->hidp_data, hidp_data_len);
#endif
                    break;
                case BT_HIDP_PS5_STATUS:
                    if (device->ids.report_type != BT_HIDP_PS5_STATUS) {
                        bt_type_update(device->ids.id, BT_PS, BT_PS5_DS);
                        device->ids.report_type = BT_HIDP_PS5_STATUS;
                    }
#ifdef CONFIG_BLUERETRO_ADAPTER_RUMBLE_TEST
                    struct bt_hidp_ps5_set_conf rumble = {
                        .conf0 = 0x02,
                        .cmd = 0x03,
                    };
                    rumble.r_rumble = bt_hci_acl_pkt->hidp_data[6];
                    rumble.l_rumble = bt_hci_acl_pkt->hidp_data[5];
                    bt_hid_cmd_ps5_set_conf(device, &rumble);
#else
                    bt_host_bridge(device, bt_hci_acl_pkt->hidp_hdr.protocol, bt_hci_acl_pkt->hidp_data, hidp_data_len);
#endif
                    break;
            }
            break;
    }
}
