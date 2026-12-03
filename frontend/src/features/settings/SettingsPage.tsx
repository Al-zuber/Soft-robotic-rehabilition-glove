import { Cloud, Hand, Radio, UserRound } from 'lucide-react'
import { ButtonLink, Card, PageHeading, StatusBadge } from '../../components/ui'

export function SettingsPage() {
  return (
    <div className="page-stack">
      <PageHeading title="Settings">Prototype information and account previews.</PageHeading>
      <Card className="mode-card">
        <span className="icon-tile"><Hand size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <h2>About the prototype</h2>
          <p>Team 5’s hand-model project covers the thumb, index, and middle fingers.</p>
        </div>
      </Card>
      <Card className="mode-card">
        <span className="icon-tile"><Radio size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <div className="card-line"><h2>Device mode</h2><StatusBadge>Simulation</StatusBadge></div>
          <p>Run simulated exercises and review local session records.</p>
        </div>
      </Card>
      <div className="settings-grid">
        <Card className="settings-card">
          <div className="card-line"><span className="icon-tile"><UserRound size={21} aria-hidden="true" /></span><StatusBadge tone="neutral">Planned</StatusBadge></div>
          <h2>Account</h2>
          <p>Preview the account forms. Account requests will be available after Supabase integration.</p>
          <div className="actions"><ButtonLink to="/settings/login" variant="secondary">Preview account forms</ButtonLink></div>
        </Card>
        <Card className="settings-card">
          <div className="card-line"><span className="icon-tile"><Cloud size={21} aria-hidden="true" /></span><StatusBadge tone="neutral">Planned</StatusBadge></div>
          <h2>Cloud sync</h2>
          <p>Session records are stored in this browser. Account sync comes in a later phase.</p>
        </Card>
      </div>
    </div>
  )
}
