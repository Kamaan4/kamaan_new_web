import { PlaygroundHoverCard } from '@/components/PlaygroundHoverCard';
import { worksDetailPath } from '@/lib/slugify';
import { worksTypesToCsv, type WorksTypeValue } from '@/lib/worksTypes';

type WorksPlaygroundCardProps = {
  slug: string;
  title: string;
  categories?: string;
  mediaType: string;
  mediaUrl: string;
  types: WorksTypeValue[];
};

export function WorksPlaygroundCard({
  slug,
  title,
  categories,
  mediaType,
  mediaUrl,
  types,
}: WorksPlaygroundCardProps) {
  return (
    <PlaygroundHoverCard
      to={worksDetailPath(slug)}
      title={title}
      categories={categories}
      mediaType={mediaType}
      mediaUrl={mediaUrl}
      data-type={worksTypesToCsv(types)}
    />
  );
}
