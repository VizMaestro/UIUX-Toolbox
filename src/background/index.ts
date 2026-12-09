interface PixelInspectorTarget {
  tabId: number
  origin: string
}

chrome.action.onClicked.addListener((tab) => {
  if (tab.id === undefined || tab.windowId === undefined || !tab.url) return

  const origin = getInspectableOrigin(tab.url)
  if (!origin) return

  const target: PixelInspectorTarget = { tabId: tab.id, origin }
  void chrome.sidePanel.open({ windowId: tab.windowId })
  void chrome.storage.session.set({ pixelInspectorTarget: target }).then(() =>
    chrome.runtime.sendMessage({ type: 'pixel-inspector:target', target }).catch(() => undefined),
  )
})

chrome.tabs.onActivated.addListener(({ tabId }) => {
  void stopInspectionAfterTabSwitch(tabId)
})

chrome.runtime.onInstalled.addListener(() => {
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false })
})

function getInspectableOrigin(url: string): string | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : null
  } catch {
    return null
  }
}

interface ActiveInspection extends PixelInspectorTarget {}

async function stopInspectionAfterTabSwitch(activeTabId: number): Promise<void> {
  const { pixelInspectorActive } = await chrome.storage.session.get('pixelInspectorActive') as {
    pixelInspectorActive?: ActiveInspection
  }
  if (!pixelInspectorActive || pixelInspectorActive.tabId === activeTabId) return

  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: pixelInspectorActive.tabId },
      func: stopElementPicker,
      args: ['tab-switched'],
    })
    if (!result?.result) await chrome.runtime.sendMessage({
      type: 'pixel-inspector:stopped',
      tabId: pixelInspectorActive.tabId,
      reason: 'tab-switched',
    }).catch(() => undefined)
  } catch {
    // The inspected tab may have closed or navigated before the picker could be stopped.
    await chrome.runtime.sendMessage({
      type: 'pixel-inspector:stopped',
      tabId: pixelInspectorActive.tabId,
      reason: 'tab-switched',
    }).catch(() => undefined)
  }

  await chrome.storage.session.remove('pixelInspectorActive')
}

function stopElementPicker(reason: 'tab-switched'): boolean {
  const overlay = document.getElementById('uiux-toolbox-pixel-inspector-overlay')
  if (!overlay) return false
  document.dispatchEvent(new CustomEvent('uiux-toolbox:stop-picker', { detail: reason }))
  return true
}
