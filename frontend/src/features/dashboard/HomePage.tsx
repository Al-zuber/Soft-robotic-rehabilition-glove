import { ChevronRight, Hand, History, Radio, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink, Card, EmptyState, StatusBadge } from '../../components/ui'

export function HomePage() {
  return (
    <div className="home-stack">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-art" aria-hidden="true">
          <div className="hero-ring hero-ring--outer" />
          <div className="hero-ring hero-ring--inner" />
          <div className="hero-hand"><Hand strokeWidth={1.1} /></div>
        </div>
        <div className="hero-content">
          <StatusBadge><span className="status-dot" />Simulation preview</StatusBadge>
          <h1 id="home-title">Glove Companion</h1>
          <p>Welcome to Team 5’s soft robotic glove prototype. Explore an exercise for the thumb, index, and middle fingers.</p>
          <ButtonLink to="/exercise" className="hero-action">
            <SlidersHorizontal size={18} aria-hidden="true" /> Set up exercise
          </ButtonLink>
        </div>
      </section>

      <div className="home-grid">
        <section aria-labelledby="device-heading">
          <h2 className="section-heading" id="device-heading">Device status</h2>
          <Card className="device-card">
            <div className="card-line">
              <span className="icon-tile"><Radio size={21} aria-hidden="true" /></span>
              <StatusBadge>Preview selected</StatusBadge>
            </div>
            <h3>Simulation</h3>
            <p>Explore the interface before the glove is connected.</p>
            <Link to="/device" className="text-link">Device setup <ChevronRight size={17} aria-hidden="true" /></Link>
          </Card>
        </section>

        <section aria-labelledby="recent-heading">
          <h2 className="section-heading" id="recent-heading">Recent sessions</h2>
          <Card className="recent-card">
            <EmptyState heading="h3" icon={<History size={20} />} title="No sessions yet" description="Session records will appear here after local recording is added.">
              <Link to="/history" className="text-link">View history <ChevronRight size={17} aria-hidden="true" /></Link>
            </EmptyState>
          </Card>
        </section>
      </div>
    </div>
  )
}
