import type { Metadata } from 'next'

import { MagazineView } from '@/components/site/MagazineView'

// Refreshed hourly; publishing or editing in the admin refreshes at once.
export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Magazine',
  description: 'Read the Giantability magazine online, and browse every past issue.',
}

export default function MagazinePage() {
  return <MagazineView issue={null} />
}
