const MAX_WIDTH_CLASSES = {
  wide: 'max-w-[1200px]',
  narrow: 'max-w-[800px]',
}

const SPACING_CLASSES = {
  default: 'py-8',
  hero: 'pt-14 pb-10 sm:pt-20',
}

export default function PageContainer({ children, size = 'wide', spacing = 'default' }) {
  return (
    <main className={`mx-auto px-4 sm:px-8 ${MAX_WIDTH_CLASSES[size]} ${SPACING_CLASSES[spacing]}`}>
      {children}
    </main>
  )
}
