import { Button } from '../ui'
import { controller, useSession } from '../../app/sessions'
import { authSnapshot, useAuth } from '../../services/cloud/auth'
import { syncSnapshot, useCloudSync } from '../../services/cloud/sync'
import { hasPendingAppWork, usePendingAppWork } from '../../services/pwa/pendingWork'
import { applyUpdate, usePwa } from '../../services/pwa/pwa'

function updateBlocker(session: ReturnType<typeof controller.snapshot>, pending: boolean, syncing: boolean, authenticating: boolean) {
  if (session.phase === 'starting' || session.phase === 'running') return 'Finish your exercise before updating.'
  if (session.writing || pending || (session.phase === 'ended' && session.error)) return 'Finish the current save or account request before updating.'
  if (authenticating || /^\/settings\/(?:confirm|update-password)\/?$/.test(location.pathname)) return 'Finish the account flow before updating.'
  if (syncing) return 'Wait for cloud sync to finish before updating.'
  return ''
}

export function UpdateNotice() {
  const { update } = usePwa()
  const session = useSession()
  const pending = usePendingAppWork()
  const auth = useAuth()
  const sync = useCloudSync()
  if (!update) return null
  const blocked = updateBlocker(session, pending, sync.running, auth.loading)
  function updateApp() {
    if (!updateBlocker(controller.snapshot(), hasPendingAppWork(), syncSnapshot().running, authSnapshot().loading)) applyUpdate()
  }
  return <div className="notice app-update">
    <p role="status">{blocked || (update === 'waiting' ? 'A ReGrip update is available.' : update === 'activating' ? 'Preparing the update…' : 'The update is ready. Reload to use it.')}</p>
    <Button variant="secondary" onClick={updateApp} disabled={!!blocked || update === 'activating'}>
      {update === 'reload' ? 'Reload ReGrip' : 'Prepare update'}
    </Button>
  </div>
}
