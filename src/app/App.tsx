import { useEffect } from 'react'
import { HomePage } from '../features/home/HomePage'
import { AssessPage } from '../features/assess/AssessPage'
import { DiscrimPage } from '../features/discrim/DiscrimPage'
import { IntonPage } from '../features/inton/IntonPage'
import { AudioLabPage } from '../features/lab/AudioLabPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { TunerPage } from '../features/tuner/TunerPage'
import { PlayPage } from '../features/play/PlayPage'
import { IdentPage } from '../features/ident/IdentPage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { useSettings } from './settingsStore'
import { Backdrop } from '../ui/Backdrop'
import { Brand, NavDock, NavRail } from './Nav'
import { BreakReminder, SessionBar } from './SessionBar'
import { PlaceholderPage } from './PlaceholderPage'
import { routeInfo, type RouteId } from './routes'
import { useHashRoute } from './useHashRoute'

function Page({ route }: { route: RouteId }) {
  switch (route) {
    case 'home':
      return <HomePage />
    case 'dev':
      return <AudioLabPage />
    case 'settings':
      return <SettingsPage />
    case 'assess':
      return <AssessPage />
    case 'discrim':
      return <DiscrimPage />
    case 'inton':
      return <IntonPage />
    case 'tuner':
      return <TunerPage />
    case 'play':
      return <PlayPage />
    case 'ident':
      return <IdentPage />
    case 'progress':
      return <ProgressPage />
    default:
      return <PlaceholderPage info={routeInfo(route)} />
  }
}

export function App() {
  const route = useHashRoute()
  const info = routeInfo(route)
  const loadSettings = useSettings((s) => s.load)

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  useEffect(() => {
    document.title = route === 'home' ? 'Violin Ear Trainer' : `${info.title} – Violin Ear Trainer`
    window.scrollTo({ top: 0 })
  }, [route, info.title])

  return (
    <>
      <Backdrop />
      <NavRail current={route} />
      <div className="min-h-dvh lg:pl-[288px]">
        <header className="px-4 pt-4 lg:hidden">
          <Brand />
        </header>
        <main className="mx-auto max-w-[880px] px-4 pt-6 pb-32 sm:px-6 lg:px-10 lg:pt-14 lg:pb-16">
          <SessionBar />
          <BreakReminder />
          <Page route={route} />
        </main>
      </div>
      <NavDock current={route} />
    </>
  )
}
