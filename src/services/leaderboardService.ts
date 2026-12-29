import axiosClient from '@/api/axiosClient'
import type { AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types/common'
import type { LeaderboardRow } from '@/types/leaderboard'
import { API_ROUTES } from '@/constants/apiPath'

class LeaderboardService {
    // Public: users by problems solved, at most a minute old.
    list(signal: AbortSignal, params: { page: number; size: number }): Promise<AxiosResponse<ApiResponse<LeaderboardRow[]>>> {
        return axiosClient.get(API_ROUTES.LEADERBOARD.ROOT, { signal, params })
    }
}

export default new LeaderboardService()
