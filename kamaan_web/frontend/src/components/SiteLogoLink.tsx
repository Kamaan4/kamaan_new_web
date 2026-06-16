import { Link } from 'react-router-dom';

const LOGO_SRC = '/media/logo.png';

type SiteLogoLinkProps = {
  className?: string;
  imgClassName?: string;
  onClick?: () => void;
};

/** Header/footer brand mark — same asset as `SiteNav`. */
export function SiteLogoLink({
  className = 'nav-logo',
  imgClassName = 'nav-logo-img',
  onClick,
}: SiteLogoLinkProps) {
  return (
    <Link to="/" className={className} onClick={onClick} aria-label="Kamaan home">
      <img src={LOGO_SRC} alt="" className={imgClassName} width={150} height={40} />
    </Link>
  );
}
