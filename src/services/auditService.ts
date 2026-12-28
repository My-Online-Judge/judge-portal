import axiosClient from '@/api/axiosClient'
import type { AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types/common'
import type { AuditEntry, AuditService } from '@/types/audit'
import { API_ROUTES } from '@/constants/apiPath'

class AuditLogService {
    list(
        signal: AbortSignal,
        service: AuditService,
        params: { page: number; size: number; username?: string },
    ): Promise<AxiosResponse<ApiResponse<AuditEntry[]>>> {
        return axiosClient.get<ApiResponse<AuditEntry[]>>(API_ROUTES.AUDIT.LIST(service), { params, signal })
    }
}

export default new AuditLogService()
