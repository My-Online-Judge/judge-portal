// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import NotFoundPage from '../NotFoundPage.vue'

it.each([['/nope', '/problems'], ['/administrator', '/problems'], ['/admin/nope', '/admin']])('%s offers a way back to %s', async (path, href) => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: NotFoundPage }] })
    await router.push(path)
    const w = mount(NotFoundPage, { global: { plugins: [router] } })
    expect(w.get('h1').text()).toBe('Page not found')
    expect(w.get('a').attributes('href')).toBe(href)
})
