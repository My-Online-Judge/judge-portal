import axiosClient from '@/api/axiosClient'
import type { AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types/common'
import { API_ROUTES } from '@/constants/apiPath'
import type { Language, UpdateLanguagePayload } from '@/types/language'

class LanguageService {

    getLanguages(signal?: AbortSignal): Promise<AxiosResponse<ApiResponse<Language[]>>> {
        return axiosClient.get<ApiResponse<Language[]>>(API_ROUTES.LANGUAGES.ROOT, { signal })
    }

    // Disabled ones included (language:update).
    getAllLanguages(signal?: AbortSignal): Promise<AxiosResponse<ApiResponse<Language[]>>> {
        return axiosClient.get<ApiResponse<Language[]>>(API_ROUTES.LANGUAGES.ALL, { signal })
    }

    update(id: string, payload: UpdateLanguagePayload): Promise<AxiosResponse<ApiResponse<Language>>> {
        return axiosClient.put<ApiResponse<Language>>(API_ROUTES.LANGUAGES.DETAIL(id), payload)
    }
}

export default new LanguageService()
