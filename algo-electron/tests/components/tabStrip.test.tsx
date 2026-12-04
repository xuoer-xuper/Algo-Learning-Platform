// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { TabStripTabInfo } from '../../src/components/tabApi'

const tabApi = vi.hoisted(() => ({
  closeBrowserTab: vi.fn(),
  createBrowserTab: vi.fn(),
  finishBrowserTabDrag: vi.fn(),
  getBrowserTabList: vi.fn(),
  moveBrowserTabToNewWindow: vi.fn(),
  subscribeTabListChanged: vi.fn(),
  switchBrowserTab: vi.fn(),
  unsubscribe: vi.fn(),
  listener: null as ((tabs: TabStripTabInfo[]) => void) | null,
}))

vi.mock('../../src/components/tabApi', () => tabApi)

import { TabStrip } from '../../src/components/TabStrip'

const initialTab: TabStripTabInfo = {
  id: 'tab-1',
  kind: 'web',
  url: 'https://example.com',
  title: 'Example',
  favicon: null,
  isLoading: false,
  isCrashed: false,
  isUnresponsive: false,
  isUnresponsiveNoticeDismissed: false,
  isActive: true,
}

function tab(id: string, title: string, isActive = false): TabStripTabInfo {
  return { ...initialTab, id, title, url: `https://example.com/${id}`, isActive }
}

function renderScrollableTabs() {
  const tabs = ['First', 'Second', 'Third', 'Fourth', 'Fifth'].map((title, index) =>
    tab(`tab-${index + 1}`, title, index === 0),
  )
  tabApi.getBrowserTabList.mockResolvedValue(tabs)
  tabApi.subscribeTabListChanged.mockImplementation(
    (callback: (tabs: TabStripTabInfo[]) => void) => {
      tabApi.listener = callback
      callback(tabs)
      return tabApi.unsubscribe
    },
  )
  const view = render(<TabStrip />)
  const strip = screen.getByRole('tablist')
  Object.defineProperties(strip, {
    scrollWidth: { configurable: true, value: 500 },
    clientWidth: { configurable: true, value: 200 },
    scrollLeft: { configurable: true, value: 0, writable: true },
  })
  vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 32))
  view.container.querySelectorAll<HTMLElement>('[data-tab-id]').forEach((item, index) => {
    vi.spyOn(item, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(index * 100 - strip.scrollLeft, 0, 100, 32),
    )
  })
  const first = screen.getByRole('tab', { name: 'First' })
  let capturedPointer: number | null = null
  const loseCapture = (pointerId: number) => {
    if (capturedPointer === pointerId) capturedPointer = null
    fireEvent.lostPointerCapture(first, { pointerId })
  }
  const releaseCapture = vi.fn((pointerId: number) => {
    // Exercise a synchronous loss notification while the release handler is running.
    if (capturedPointer === pointerId) loseCapture(pointerId)
  })
  Object.defineProperties(first, {
    setPointerCapture: {
      value: (pointerId: number) => {
        capturedPointer = pointerId
      },
    },
    hasPointerCapture: { value: (pointerId: number) => capturedPointer === pointerId },
    releasePointerCapture: { value: releaseCapture },
  })
  const down = () =>
    fireEvent.pointerDown(first, {
      pointerId: 7,
      button: 0,
      buttons: 1,
      isPrimary: true,
      clientX: 20,
      clientY: 20,
    })
  const moveToEdge = () =>
    fireEvent.pointerMove(first, {
      pointerId: 7,
      buttons: 1,
      isPrimary: true,
      clientX: 197,
      clientY: 20,
    })
  return { ...view, strip, first, down, moveToEdge, loseCapture, releaseCapture }
}

beforeEach(() => {
  tabApi.listener = null
  tabApi.getBrowserTabList.mockResolvedValue([initialTab])
  tabApi.finishBrowserTabDrag.mockResolvedValue(true)
  tabApi.moveBrowserTabToNewWindow.mockResolvedValue(true)
  tabApi.subscribeTabListChanged.mockImplementation(
    (callback: (tabs: TabStripTabInfo[]) => void) => {
      tabApi.listener = callback
      callback([initialTab])
      return tabApi.unsubscribe
    },
  )
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn(() => ({ matches: false })),
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('TabStrip', () => {
  it('reports active-tab health changes even when the active id stays the same', () => {
    const onActiveTabChange = vi.fn()
    render(<TabStrip onActiveTabChange={onActiveTabChange} />)

    act(() => {
      tabApi.listener?.([{ ...initialTab, isUnresponsive: true }])
    })

    expect(onActiveTabChange).toHaveBeenLastCalledWith({
      ...initialTab,
      isUnresponsive: true,
    })
  })

  it('subscribes before requesting the current restored tab list', async () => {
    tabApi.subscribeTabListChanged.mockImplementation(
      (callback: (tabs: TabStripTabInfo[]) => void) => {
        tabApi.listener = callback
        return tabApi.unsubscribe
      },
    )

    render(<TabStrip />)

    expect(tabApi.subscribeTabListChanged).toHaveBeenCalledOnce()
    expect(tabApi.getBrowserTabList).toHaveBeenCalledOnce()
    expect(tabApi.subscribeTabListChanged.mock.invocationCallOrder[0]).toBeLessThan(
      tabApi.getBrowserTabList.mock.invocationCallOrder[0],
    )
    expect(await screen.findByRole('tab', { name: 'Example' })).not.toBeNull()
  })

  it('does not let a late initial list overwrite a newer list-changed event', async () => {
    let resolveInitial: ((tabs: TabStripTabInfo[]) => void) | undefined
    tabApi.getBrowserTabList.mockReturnValue(
      new Promise((resolve) => {
        resolveInitial = resolve
      }),
    )
    tabApi.subscribeTabListChanged.mockImplementation(
      (callback: (tabs: TabStripTabInfo[]) => void) => {
        tabApi.listener = callback
        return tabApi.unsubscribe
      },
    )
    render(<TabStrip />)

    act(() => {
      tabApi.listener?.([{ ...initialTab, id: 'tab-2', title: 'Newer' }])
    })
    expect(screen.getByRole('tab', { name: 'Newer' })).not.toBeNull()

    await act(async () => {
      resolveInitial?.([initialTab])
      await Promise.resolve()
    })

    expect(screen.getByRole('tab', { name: 'Newer' })).not.toBeNull()
    expect(screen.queryByRole('tab', { name: 'Example' })).toBeNull()
  })

  it('unsubscribes and ignores the initial list after unmount', async () => {
    let resolveInitial: ((tabs: TabStripTabInfo[]) => void) | undefined
    const onTabUrlChange = vi.fn()
    tabApi.getBrowserTabList.mockReturnValue(
      new Promise((resolve) => {
        resolveInitial = resolve
      }),
    )
    tabApi.subscribeTabListChanged.mockImplementation(
      (callback: (tabs: TabStripTabInfo[]) => void) => {
        tabApi.listener = callback
        return tabApi.unsubscribe
      },
    )
    const { unmount } = render(<TabStrip onTabUrlChange={onTabUrlChange} />)

    unmount()
    await act(async () => {
      resolveInitial?.([initialTab])
      await Promise.resolve()
    })

    expect(tabApi.unsubscribe).toHaveBeenCalledOnce()
    expect(onTabUrlChange).not.toHaveBeenCalled()
  })

  it('renders loading, favicon and internal-page icon states', () => {
    const { container } = render(<TabStrip />)

    act(() => {
      tabApi.listener?.([{ ...initialTab, isLoading: true }])
    })
    expect(screen.getByLabelText('正在加载')).not.toBeNull()

    act(() => {
      tabApi.listener?.([{ ...initialTab, title: '', isLoading: true }])
    })
    expect(screen.getByRole('tab').getAttribute('aria-label')).toBe('正在加载')

    act(() => {
      tabApi.listener?.([{ ...initialTab, favicon: 'https://example.com/favicon.ico' }])
    })
    const favicon = container.querySelector<HTMLImageElement>('.tab-item-favicon')
    expect(favicon?.src).toBe('https://example.com/favicon.ico')
    // 必须不带 referrerPolicy：AcWing 图标 CDN 做空 Referer 防盗链（无 Referer 一律
    // 403），显式 no-referrer 会让它的图标永远 403；默认策略
    // （strict-origin-when-cross-origin）让跨源请求携带 Referer。
    expect(favicon?.hasAttribute('referrerpolicy')).toBe(false)

    act(() => {
      tabApi.listener?.([
        {
          ...initialTab,
          kind: 'internal',
          page: { type: 'home' },
          url: 'algo://home',
          favicon: null,
        },
      ])
    })
    expect(container.querySelector('[data-icon="home"]')).not.toBeNull()
  })

  it('falls back to the globe on favicon load failure and retries optimistically on a new url', () => {
    const { container } = render(<TabStrip />)

    act(() => {
      tabApi.listener?.([{ ...initialTab, favicon: 'https://example.com/favicon.ico' }])
    })
    // 乐观渲染：img 先挂载，加载结果未知前不显示 globe。
    const favicon = container.querySelector<HTMLImageElement>('.tab-item-favicon')
    if (!favicon) throw new Error('favicon img missing')
    expect(container.querySelector('[data-icon="globe"]')).toBeNull()

    // 兜底机制是原生 error 监听（React onError 会丢首错），jsdom 的 img 不会
    // 自发加载，用 fireEvent.error 驱动真实监听路径：失败 → globe，不再有空白槽。
    fireEvent.error(favicon)
    expect(container.querySelector('.tab-item-favicon')).toBeNull()
    expect(container.querySelector('[data-icon="globe"]')).not.toBeNull()

    // 失败记录只绑定旧地址：favicon 换新 URL 时 img 乐观重挂重试。
    act(() => {
      tabApi.listener?.([{ ...initialTab, favicon: 'https://example.com/favicon-v2.ico' }])
    })
    expect(container.querySelector<HTMLImageElement>('.tab-item-favicon')?.src).toBe(
      'https://example.com/favicon-v2.ico',
    )
    expect(container.querySelector('[data-icon="globe"]')).toBeNull()
  })

  it('closes a non-last tab with the middle mouse button after the close animation', () => {
    vi.useFakeTimers()
    render(<TabStrip />)
    act(() => {
      tabApi.listener?.([initialTab, tab('tab-2', 'Second'), tab('tab-3', 'Third')])
    })
    const tabElement = screen.getByRole('tab', { name: 'Second' })

    fireEvent(tabElement, new MouseEvent('auxclick', { bubbles: true, button: 1 }))
    expect(tabApi.closeBrowserTab).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(140)
    })
    expect(tabApi.closeBrowserTab).toHaveBeenCalledWith('tab-2')
  })

  it('does not close a tab for other auxiliary buttons', () => {
    render(<TabStrip />)
    fireEvent(
      screen.getByRole('tab', { name: 'Example' }),
      new MouseEvent('auxclick', { bubbles: true, button: 2 }),
    )
    expect(tabApi.closeBrowserTab).not.toHaveBeenCalled()
  })

  it('reorders with a pointer drag and suppresses the click released after dragging', () => {
    const tabs = [tab('tab-1', 'First', true), tab('tab-2', 'Second'), tab('tab-3', 'Third')]
    tabApi.subscribeTabListChanged.mockImplementation(
      (callback: (tabs: TabStripTabInfo[]) => void) => {
        tabApi.listener = callback
        callback(tabs)
        return tabApi.unsubscribe
      },
    )
    const { container } = render(<TabStrip />)
    const items = Array.from(container.querySelectorAll<HTMLElement>('[data-tab-id]'))
    items.forEach((item, index) => {
      vi.spyOn(item, 'getBoundingClientRect').mockReturnValue({
        x: index * 100,
        y: 0,
        left: index * 100,
        right: index * 100 + 100,
        top: 0,
        bottom: 32,
        width: 100,
        height: 32,
        toJSON: () => ({}),
      })
    })
    const first = screen.getByRole('tab', { name: 'First' })

    fireEvent.pointerDown(first, { button: 0, pointerId: 7, clientX: 20, isPrimary: true })
    fireEvent.pointerMove(first, { pointerId: 7, clientX: 350, isPrimary: true })
    fireEvent.pointerUp(first, { pointerId: 7, clientX: 350, isPrimary: true })
    fireEvent.click(first)

    expect(tabApi.finishBrowserTabDrag).toHaveBeenCalledWith('tab-1', 2, 0, 0)
    expect(tabApi.switchBrowserTab).not.toHaveBeenCalled()
  })

  it('keeps a normal pointer click below the drag threshold as tab activation', () => {
    render(<TabStrip />)
    const current = screen.getByRole('tab', { name: 'Example' })
    fireEvent.pointerDown(current, { button: 0, pointerId: 2, clientX: 20, isPrimary: true })
    fireEvent.pointerMove(current, { pointerId: 2, clientX: 23, isPrimary: true })
    fireEvent.pointerUp(current, { pointerId: 2, clientX: 23, isPrimary: true })
    fireEvent.click(current)
    expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()
    expect(tabApi.switchBrowserTab).toHaveBeenCalledWith('tab-1')
  })

  it.each(['lost capture', 'pointer cancellation'])(
    'cancels a drag and edge scrolling after %s without committing or activating the tab',
    (interruption) => {
      vi.useFakeTimers()
      const { container, strip, first, down, moveToEdge, loseCapture, releaseCapture } =
        renderScrollableTabs()
      down()
      moveToEdge()
      act(() => {
        vi.advanceTimersToNextFrame()
      })
      expect(strip.scrollLeft).toBeGreaterThan(0)
      expect(container.querySelector('.tab-item-dragging')).not.toBeNull()
      expect(container.querySelector('.tab-drop-indicator')).not.toBeNull()

      if (interruption === 'lost capture') loseCapture(7)
      else fireEvent.pointerCancel(first, { pointerId: 7 })

      expect(container.querySelector('.tab-item-dragging')).toBeNull()
      expect(container.querySelector('.tab-drop-indicator')).toBeNull()
      expect(first.parentElement?.style.transform).toBe('')
      expect(releaseCapture).toHaveBeenCalledTimes(interruption === 'lost capture' ? 0 : 1)
      const stoppedAt = strip.scrollLeft
      // The actual failure released over an outer DIV, after the source lost capture.
      fireEvent.pointerUp(strip, { pointerId: 7, clientX: 197, screenX: 900, screenY: 175 })
      fireEvent.pointerMove(first, { pointerId: 7, clientX: 197 })
      act(() => {
        vi.advanceTimersByTime(320)
      })
      expect(strip.scrollLeft).toBe(stoppedAt)
      expect(container.querySelector('.tab-item-dragging')).toBeNull()
      expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()
      fireEvent.click(first)
      expect(tabApi.switchBrowserTab).not.toHaveBeenCalled()
    },
  )

  it.each(['lost capture', 'pointer cancellation'])(
    'allows the next deliberate click and drag when %s produced no release click',
    (interruption) => {
      vi.useFakeTimers()
      const { container, first, down, moveToEdge, loseCapture } = renderScrollableTabs()
      down()
      moveToEdge()
      if (interruption === 'lost capture') loseCapture(7)
      else fireEvent.pointerCancel(first, { pointerId: 7 })

      down()
      fireEvent.pointerUp(first, { pointerId: 7, clientX: 20, clientY: 20 })
      fireEvent.click(first)
      expect(tabApi.switchBrowserTab).toHaveBeenCalledExactlyOnceWith('tab-1')
      expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()

      down()
      moveToEdge()
      fireEvent.pointerUp(first, { pointerId: 7, screenX: 919, screenY: 175 })
      expect(tabApi.finishBrowserTabDrag).toHaveBeenCalledExactlyOnceWith('tab-1', 1, 919, 175)
      expect(container.querySelector('.tab-item-dragging')).toBeNull()
      fireEvent.click(first)
      expect(tabApi.switchBrowserTab).toHaveBeenCalledTimes(1)
    },
  )

  it('clears a pending gesture on capture loss without suppressing a below-threshold click', () => {
    vi.useFakeTimers()
    const { container, first, down, moveToEdge, loseCapture } = renderScrollableTabs()
    down()
    fireEvent.pointerMove(first, { pointerId: 7, clientX: 23, clientY: 20 })
    loseCapture(7)
    moveToEdge()
    fireEvent.pointerUp(first, { pointerId: 7 })
    fireEvent.click(first)

    expect(container.querySelector('.tab-item-dragging')).toBeNull()
    expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()
    expect(tabApi.switchBrowserTab).toHaveBeenCalledExactlyOnceWith('tab-1')
  })

  it('ignores other pointers and commits once when release synchronously reports capture loss', () => {
    vi.useFakeTimers()
    const { container, strip, first, down, moveToEdge, loseCapture, releaseCapture } =
      renderScrollableTabs()
    down()
    moveToEdge()
    loseCapture(8)
    fireEvent.pointerCancel(first, { pointerId: 8 })
    fireEvent.pointerUp(first, { pointerId: 8 })
    expect(container.querySelector('.tab-item-dragging')).not.toBeNull()
    expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(320)
    })
    expect(strip.scrollLeft).toBeGreaterThan(200)

    fireEvent.pointerUp(first, { pointerId: 7, screenX: 919, screenY: 175 })
    loseCapture(7)
    fireEvent.pointerUp(first, { pointerId: 7 })
    expect(releaseCapture).toHaveBeenCalledExactlyOnceWith(7)
    expect(tabApi.finishBrowserTabDrag).toHaveBeenCalledExactlyOnceWith('tab-1', 4, 919, 175)
    expect(container.querySelector('.tab-item-dragging')).toBeNull()
    const stoppedAt = strip.scrollLeft
    act(() => {
      vi.advanceTimersByTime(320)
    })
    expect(strip.scrollLeft).toBe(stoppedAt)
    fireEvent.click(first)
    expect(tabApi.switchBrowserTab).not.toHaveBeenCalled()
  })

  it('stops pending drag scrolling on unmount without committing', () => {
    vi.useFakeTimers()
    const { strip, down, moveToEdge, unmount } = renderScrollableTabs()
    down()
    moveToEdge()
    act(() => {
      vi.advanceTimersToNextFrame()
    })
    expect(strip.scrollLeft).toBeGreaterThan(0)

    unmount()
    const stoppedAt = strip.scrollLeft
    act(() => {
      vi.advanceTimersByTime(320)
    })
    expect(strip.scrollLeft).toBe(stoppedAt)
    expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()
    expect(tabApi.unsubscribe).toHaveBeenCalledOnce()
  })

  it('navigates tabs with arrow, Home and End keys', () => {
    const tabs = [tab('tab-1', 'First', true), tab('tab-2', 'Second'), tab('tab-3', 'Third')]
    tabApi.subscribeTabListChanged.mockImplementation(
      (callback: (tabs: TabStripTabInfo[]) => void) => {
        tabApi.listener = callback
        callback(tabs)
        return tabApi.unsubscribe
      },
    )
    render(<TabStrip />)
    const first = screen.getByRole('tab', { name: 'First' })
    const second = screen.getByRole('tab', { name: 'Second' })
    const third = screen.getByRole('tab', { name: 'Third' })

    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(tabApi.switchBrowserTab).toHaveBeenLastCalledWith('tab-2')
    expect(document.activeElement).toBe(second)

    fireEvent.keyDown(first, { key: 'ArrowLeft' })
    expect(tabApi.switchBrowserTab).toHaveBeenLastCalledWith('tab-3')
    expect(document.activeElement).toBe(third)

    fireEvent.keyDown(second, { key: 'Home' })
    expect(tabApi.switchBrowserTab).toHaveBeenLastCalledWith('tab-1')
    expect(document.activeElement).toBe(first)

    fireEvent.keyDown(first, { key: 'End' })
    expect(tabApi.switchBrowserTab).toHaveBeenLastCalledWith('tab-3')
    expect(document.activeElement).toBe(third)
  })

  it('converts vertical wheel movement into horizontal tab scrolling', () => {
    const { container } = render(<TabStrip />)
    const strip = container.querySelector<HTMLElement>('.tab-strip-tabs')!
    Object.defineProperties(strip, {
      scrollWidth: { configurable: true, value: 600 },
      clientWidth: { configurable: true, value: 200 },
      scrollLeft: { configurable: true, value: 0, writable: true },
    })

    fireEvent.wheel(strip, { deltaY: 80 })
    expect(strip.scrollLeft).toBe(80)
  })

  it('double click no longer detaches a tab (drag is the only detach gesture)', () => {
    render(<TabStrip />)

    fireEvent.doubleClick(screen.getByRole('tab', { name: 'Example' }))

    expect(tabApi.moveBrowserTabToNewWindow).not.toHaveBeenCalled()
  })

  it('closing the solo tab closes immediately without the collapse animation', () => {
    render(<TabStrip />)

    fireEvent.click(screen.getByRole('button', { name: '关闭 Example' }))

    expect(tabApi.closeBrowserTab).toHaveBeenCalledWith('tab-1')
  })

  it('solo tab drags the window instead of starting a tab drag', () => {
    const { container } = render(<TabStrip />)

    const soloItem = container.querySelector<HTMLElement>('.tab-item')!
    expect(soloItem.classList.contains('tab-item-solo')).toBe(true)

    const tab = screen.getByRole('tab', { name: 'Example' })
    fireEvent.pointerDown(tab, { button: 0, isPrimary: true, pointerId: 1 })
    fireEvent.pointerMove(tab, { clientX: 60, clientY: 10, pointerId: 1 })
    fireEvent.pointerUp(tab, { pointerId: 1 })

    expect(tabApi.finishBrowserTabDrag).not.toHaveBeenCalled()
  })
})
