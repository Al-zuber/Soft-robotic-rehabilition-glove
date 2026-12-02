import { BrowserRouter, Route, Routes } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { ButtonLink, EmptyState } from '../components/ui'
import { AuthPage } from '../features/auth/AuthPage'
import { HomePage } from '../features/dashboard/HomePage'
import { DevicePage } from '../features/device/DevicePage'
import { ExercisePage } from '../features/exercises/ExercisePage'
import { HistoryPage, ProgressPage, SessionDetailPage } from '../features/history/HistoryPages'
import { SessionPreviewPage, SummaryPreviewPage } from '../features/sessions/SessionPreviewPages'
import { SettingsPage } from '../features/settings/SettingsPage'

function NotFoundPage() {
  return (
    <EmptyState title="Page not found" heading="h1" description="Return home to continue exploring the glove companion.">
      <ButtonLink to="/">Go home</ButtonLink>
    </EmptyState>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="device" element={<DevicePage />} />
          <Route path="exercise" element={<ExercisePage />} />
          <Route path="exercise/preview" element={<SessionPreviewPage />} />
          <Route path="exercise/summary" element={<SummaryPreviewPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="history/progress" element={<ProgressPage />} />
          <Route path="history/:sessionId" element={<SessionDetailPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="settings/signup" element={<AuthPage key="signup" mode="signup" />} />
          <Route path="settings/reset" element={<AuthPage key="reset" mode="reset" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
