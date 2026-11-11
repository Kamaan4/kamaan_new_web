import { Link } from 'react-router-dom';
import { useLocale } from '@/lib/locale';

const LOGO_SRC = '/media/logo.png';

type SiteLogoLinkProps = {
  className?: string;
  imgClassName?: string;
  onClick?: () => void;
};

/** Header/footer brand mark — same asset as `SiteNav`. On the German site it goes to the German home page. */
export function SiteLogoLink({
  className = 'nav-logo',
  imgClassName = 'nav-logo-img',
  onClick,
}: SiteLogoLinkProps) {
  const de = useLocale() === 'de';
  return (
    <Link to={de ? '/de' : '/'} className={className} onClick={onClick} aria-label={de ? 'Kamaan Startseite' : 'Kamaan home'}>
      <img src={LOGO_SRC} alt="" className={imgClassName} width={150} height={40} />
    </Link>
  );
}
