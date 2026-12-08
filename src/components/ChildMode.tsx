import { es } from '../i18n/es'
import { useAppStore } from '../stores/app'
import Avatar from './Avatar'

export default function ChildMode() {
  const settings = useAppStore((state) => state.settings)
  const children = useAppStore((state) => state.children)
  const child =
    children.find((profile) => profile.id === settings?.lastChildId) ??
    children[0]

  return (
    <section className="rounded-card bg-white p-6 text-center shadow-cartoon sm:p-10">
      {child ? (
        <Avatar
          avatarId={child.avatarId}
          className="mx-auto size-32 animate-float"
        />
      ) : (
        <div className="mx-auto flex size-28 items-center justify-center rounded-blob bg-sun/60">
          <svg
            viewBox="0 0 64 64"
            className="size-16 animate-float"
            aria-hidden="true"
          >
            <path
              d="M32 4l7.4 17.3L58 24 44 36.4 47.6 56 32 45.6 16.4 56l3.6-19.6L6 24l18.6-2.7z"
              fill="#FFD84D"
              stroke="#E8A400"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      <h2 className="mt-5 text-3xl font-black text-grape">
        {child ? es.childHello(child.name) : es.childTitle}
      </h2>
      <p className="mt-2 font-semibold text-ink/70">{es.childIntro}</p>
      <p className="mt-4 inline-block rounded-pill bg-mint/20 px-4 py-2 font-extrabold text-mint">
        {es.childSoon}
      </p>
    </section>
  )
}
