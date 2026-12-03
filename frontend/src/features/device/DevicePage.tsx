import { Cpu, Radio } from 'lucide-react'
import { ButtonLink, Card, PageHeading, StatusBadge } from '../../components/ui'

export function DevicePage() {
  return (
    <div className="page-stack">
      <PageHeading title="Device setup">Choose how the companion app works with the glove prototype.</PageHeading>
      <Card className="mode-card mode-card--selected">
        <span className="icon-tile"><Radio size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <div className="card-line"><h2>Simulation</h2><StatusBadge>Selected</StatusBadge></div>
          <p>Run a timed exercise in this browser. All repetitions and events come from the simulator.</p>
        </div>
      </Card>
      <Card className="mode-card">
        <span className="icon-tile icon-tile--neutral"><Cpu size={21} aria-hidden="true" /></span>
        <div className="mode-copy">
          <div className="card-line"><h2>Hardware</h2><StatusBadge tone="neutral">Unavailable</StatusBadge></div>
          <p>Hardware mode requires firmware confirmation and an iPhone-to-ESP32 Wi-Fi test.</p>
        </div>
      </Card>
      <div className="actions"><ButtonLink to="/exercise">Set up exercise</ButtonLink></div>
    </div>
  )
}
