import axiosClient from '@/api/axiosClient'
import type { AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types/common'
import type { Problem } from '@/types/problem'
import type {
    ContestDetail, ContestList, ContestMessages, ContestPayload, ContestSummary, EnrollmentRow, EnrollmentState, InviteResult,
    Scoreboard, VirtualRun,
} from '@/types/contest'
import { API_ROUTES } from '@/constants/apiPath'

// The signal comes first so that useFetch can call these directly.
class ContestService {
    // Public: published contests by phase (drafts too for contest editors), with the server's clock.
    list(signal?: AbortSignal): Promise<AxiosResponse<ApiResponse<ContestList>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.ROOT, { signal })
    }

    // contest:create, update or delete: every contest, drafts included, newest start first. Needs a valid access token.
    listAll(
        signal: AbortSignal,
        params: { page?: number; size?: number; q?: string },
    ): Promise<AxiosResponse<ApiResponse<ContestSummary[]>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.ALL, { signal, params })
    }

    // Public: a draft is a 404 for anyone but contest editors. myProgress needs a valid access cookie.
    get(signal: AbortSignal, slug: string): Promise<AxiosResponse<ApiResponse<ContestDetail>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.DETAIL(slug), { signal })
    }

    // Signed in only: a 404 before the start, unless the caller edits contests and problems.
    getProblem(signal: AbortSignal, slug: string, label: string): Promise<AxiosResponse<ApiResponse<Problem>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.PROBLEM(slug, label), { signal })
    }

    // Public: labels and rows by rank; before the start the labels come with no rows.
    scoreboard(signal: AbortSignal, slug: string): Promise<AxiosResponse<ApiResponse<Scoreboard>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.SCOREBOARD(slug), { signal })
    }

    // Signed in: starts a virtual contest of a finished contest, or answers the one still going.
    startVirtual(slug: string): Promise<AxiosResponse<ApiResponse<VirtualRun>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.VIRTUAL(slug))
    }

    // Signed in: the board as it stood this far into the contest, with the caller's virtual contest on it.
    virtualScoreboard(signal: AbortSignal, slug: string): Promise<AxiosResponse<ApiResponse<Scoreboard>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.VIRTUAL_SCOREBOARD(slug), { signal })
    }

    // contest:update: shows contestants the real scores, for good. A contest that has not ended is a 409.
    unfreeze(slug: string): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.UNFREEZE(slug))
    }

    // Registration (contest enrollment design §4.3): register / withdraw the signed-in user; both idempotent. A
    // PASSWORD contest takes its password: a wrong one is a 403, too many wrong ones a 429.
    enroll(slug: string, password?: string): Promise<AxiosResponse<ApiResponse<EnrollmentState>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.ENROLL(slug), password === undefined ? undefined : { password })
    }

    withdraw(slug: string): Promise<AxiosResponse<ApiResponse<EnrollmentState>>> {
        return axiosClient.delete(API_ROUTES.CONTESTS.ENROLL(slug))
    }

    // The registered users, newest first (contest:update); q matches a username or name.
    participants(
        signal: AbortSignal,
        slug: string,
        params: { page: number; size: number; q?: string },
    ): Promise<AxiosResponse<ApiResponse<EnrollmentRow[]>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.ENROLLMENTS(slug), { signal, params })
    }

    // contest:update: registers up to 100 users at once; one unknown username is a 400 and adds nobody.
    invite(slug: string, usernames: string[]): Promise<AxiosResponse<ApiResponse<InviteResult>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.ENROLLMENTS(slug), { usernames })
    }

    removeParticipant(slug: string, userId: string): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.delete(API_ROUTES.CONTESTS.ENROLLMENT(slug, userId))
    }

    // Announcements for everyone who may enter the contest; questions as far as the caller may read them.
    messages(signal: AbortSignal, slug: string): Promise<AxiosResponse<ApiResponse<ContestMessages>>> {
        return axiosClient.get(API_ROUTES.CONTESTS.MESSAGES(slug), { signal })
    }

    ask(slug: string, body: string, problemLabel: string | null): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.QUESTIONS(slug), { body, problemLabel })
    }

    // contest:update: the three below.
    announce(slug: string, body: string): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.ANNOUNCEMENTS(slug), { body })
    }

    removeAnnouncement(slug: string, id: string): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.delete(API_ROUTES.CONTESTS.ANNOUNCEMENT(slug, id))
    }

    answer(slug: string, id: string, answer: string, published: boolean): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.put(API_ROUTES.CONTESTS.ANSWER(slug, id), { answer, published })
    }

    // contest:create. A taken slug is a 409.
    create(payload: ContestPayload): Promise<AxiosResponse<ApiResponse<ContestDetail>>> {
        return axiosClient.post(API_ROUTES.CONTESTS.ROOT, payload)
    }

    // contest:update. Once a published contest has started, a change of its start or problems is a 409.
    update(slug: string, payload: ContestPayload): Promise<AxiosResponse<ApiResponse<ContestDetail>>> {
        return axiosClient.put(API_ROUTES.CONTESTS.DETAIL(slug), payload)
    }

    // contest:delete. A published contest that has started is a 409.
    remove(slug: string): Promise<AxiosResponse<ApiResponse<void>>> {
        return axiosClient.delete(API_ROUTES.CONTESTS.DETAIL(slug))
    }
}

export default new ContestService()
