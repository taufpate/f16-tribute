import { Films } from '@/views/Pages';
import { meta } from '@/views/meta';
export const metadata = meta('videos', 'en');
export default function Page() { return <Films lang="en" />; }
