import { redirect } from 'next/navigation';

export default function ListsRedirectPage() {
  redirect('/library?tab=lists');
}
