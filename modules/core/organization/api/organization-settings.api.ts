import { apiGet, apiPut, apiDelete } from '@/core/api/request'

import type {
  OrganizationSettingsResult,
  OrganizationSettingSavePayload,
  OrganizationSettingDeletePayload,
} from '../types/organization-settings.types'

const BASE_URL = '/core/organization-settings'

export const organizationSettingsApi = {
  index(type?: string): Promise<OrganizationSettingsResult> {
    return apiGet<OrganizationSettingsResult>(BASE_URL, {
      params: type ? { type } : undefined,
    })
  },

  save(payload: OrganizationSettingSavePayload): Promise<{ id: number }> {
    return apiPut<{ id: number }>(`${BASE_URL}/save`, payload)
  },

  deleteSetting(payload: OrganizationSettingDeletePayload): Promise<null> {
    return apiDelete<null>(`${BASE_URL}/delete-setting`, {
      data: payload,
    })
  },
}
