import React from 'react';
import CustomListDetailClient from '@/components/CustomListDetailClient';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function CustomListDetailPage({ params }: PageProps) {
  const { id } = await params;
  return <CustomListDetailClient listId={id} />;
}
