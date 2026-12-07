import { es } from '../i18n/es'

export default function ChildMode() {
  return (
    <section className="rounded-card bg-white p-6 text-center shadow-cartoon sm:p-10">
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

      <h2 className="mt-5 text-3xl font-black text-grape">{es.childTitle}</h2>
      <p className="mt-2 font-semibold text-ink/70">{es.childIntro}</p>
      <p className="mt-4 inline-block rounded-pill bg-mint/20 px-4 py-2 font-extrabold text-mint">
        {es.childSoon}
      </p>
    </section>
  )
}
