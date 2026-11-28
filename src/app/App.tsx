import { useEffect } from 'react'
import { ROUTES, hrefFor, routeInfo, type RouteId } from './routes'
import { useHashRoute } from './useHashRoute'
import { PlaceholderPage } from './PlaceholderPage'

export function App() {
  const route = useHashRoute()
  const info = routeInfo(route)

  useEffect(() => {
    document.title = route === 'home' ? 'Violin Ear Trainer' : `${info.title} · Violin Ear Trainer`
  }, [route, info.title])

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col md:flex-row">
      <aside className="border-b border-stone-200 px-4 py-4 md:w-60 md:shrink-0 md:border-r md:border-b-0 md:py-6 dark:border-stone-800">
        <a href={hrefFor('home')} className="mb-4 flex items-center gap-2 font-semibold">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span>Violin Ear Trainer</span>
        </a>
        <Nav current={route} />
      </aside>
      <main className="flex-1 px-4 py-6 md:px-8">
        <PlaceholderPage info={info} />
      </main>
    </div>
  )
}

function Nav({ current }: { current: RouteId }) {
  return (
    <nav aria-label="Điều hướng chính">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {ROUTES.map((r) => {
          const active = r.id === current
          return (
            <li key={r.id}>
              <a
                href={hrefFor(r.id)}
                aria-current={active ? 'page' : undefined}
                className={
                  'flex min-h-12 items-center rounded-lg px-3 text-sm transition-colors ' +
                  (active
                    ? 'bg-amber-500/15 font-medium text-amber-800 dark:text-amber-300'
                    : 'text-stone-700 hover:bg-stone-200/60 dark:text-stone-300 dark:hover:bg-stone-800')
                }
              >
                {r.title}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
