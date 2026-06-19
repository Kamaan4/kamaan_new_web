import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';
import { worksDetailPath } from '@/lib/slugify';

type WorksPlaygroundCardProps = {
  slug: string;
  title: string;
  categories?: string;
  mediaType: string;
  mediaUrl: string;
  type: string;
};

export function WorksPlaygroundCard({
  slug,
  title,
  categories,
  mediaType,
  mediaUrl,
  type,
}: WorksPlaygroundCardProps) {
  return (
    <PlaygroundHoverCard
      to={worksDetailPath(slug)}
      title={title}
      categories={categories}
      mediaType={mediaType}
      mediaUrl={mediaUrl}
      data-type={type}
    />
  );
}
