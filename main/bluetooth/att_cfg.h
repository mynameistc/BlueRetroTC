/*
 * Copyright (c) 2019-2022, Jacques Gagnon
 * SPDX-License-Identifier: Apache-2.0
 */

#ifndef _BT_ATT_CFG_H_
#define _BT_ATT_CFG_H_

void bt_att_cfg_hdlr(struct bt_dev *device, struct bt_hci_pkt *bt_hci_acl_pkt, uint32_t len);
void bt_att_cfg_rssi_complete(uint16_t handle, uint8_t status, int8_t rssi);

#endif /* _BT_ATT_CFG_H_ */
