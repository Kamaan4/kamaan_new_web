import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';

type WorksPlaygroundCardProps = {
  slug: string;
  title: string;
  categories?: string;
  mediaType: string;
  mediaUrl: string;
  industry: string;
};

export function WorksPlaygroundCard({
  slug,
  title,
  categories,
  mediaType,
  mediaUrl,
  industry,
}: WorksPlaygroundCardProps) {
  return (
    <PlaygroundHoverCard
      to={`/case-study/${encodeURIComponent(slug)}`}
      title={title}
      categories={categories}
      mediaType={mediaType}
      mediaUrl={mediaUrl}
      data-industry={industry}
    />
  );
}
