import { watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

function warnBeforeUnload(event: BeforeUnloadEvent): void {
  event.preventDefault()
  // Older Chromium releases require a truthy return value to open the prompt.
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  event.returnValue = true
}

export function useDraftNavigationGuard(isDirty: () => boolean, isWriting: () => boolean, message: () => string): void {
  watch(
    () => isDirty() || isWriting(),
    (shouldWarn, _, onCleanup) => {
      if (!shouldWarn) return
      globalThis.addEventListener('beforeunload', warnBeforeUnload)
      onCleanup(() => {
        globalThis.removeEventListener('beforeunload', warnBeforeUnload)
      })
    },
    { immediate: true, flush: 'sync' }
  )

  onBeforeRouteLeave(() => !isWriting() && (!isDirty() || globalThis.confirm(message())))
}
