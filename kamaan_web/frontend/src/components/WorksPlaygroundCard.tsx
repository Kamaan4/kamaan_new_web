import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';
import { worksDetailPath } from '@/lib/slugify';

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
      to={worksDetailPath(slug)}
      title={title}
      categories={categories}
      mediaType={mediaType}
      mediaUrl={mediaUrl}
      data-industry={industry}
    />
  );
}
