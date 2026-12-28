import { Photos } from '@/views/Pages';
import { meta } from '@/views/meta';
export const metadata = meta('gallery', 'en');
export default function Page() { return <Photos lang="en" />; }
