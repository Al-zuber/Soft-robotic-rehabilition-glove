import { Button, Card } from '../../components/ui'
import { installReGrip, usePwa } from '../../services/pwa/pwa'

const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const android = /Android/.test(navigator.userAgent)
const offlineCopy = {
  ready: 'Ready for offline use on this device.',
  preparing: 'Preparing offline access. Keep ReGrip open while connected.',
  unavailable: 'Offline access is unavailable. Reopen ReGrip while connected to try again.',
  unsupported: 'Offline access requires a supported browser and a secure connection.',
  development: 'Offline access is available in the production build.',
}

export function InstallCard() {
  const { installed, canInstall, offline } = usePwa()
  return <Card className="settings-card">
    <h2>{installed ? 'Offline access' : 'Install ReGrip'}</h2>
    {!installed && (appleMobile ? <p>In Safari, open Share and choose Add to Home Screen.</p>
      : canInstall ? <div className="actions"><Button onClick={() => void installReGrip()}>Install ReGrip</Button></div>
      : android ? <p>In Chrome, open the menu and choose Install app or Add to Home screen.</p>
      : <p>Use your browser’s install option if it is available.</p>)}
    <p role="status">{offlineCopy[offline]}</p>
  </Card>
}
