import { Link } from "./link";
import { PageTitle } from "./page-title";

const homeLink = (
  <Link className="mono-meta self-start" href="/" variant="quiet">
    <span aria-hidden="true" className="inline-block -rotate-90">
      ↑
    </span>{" "}
    home
  </Link>
);

const PageHeader = ({
  children,
  leading = homeLink,
  title,
}: Readonly<{
  children: React.ReactNode;
  leading?: React.ReactNode;
  title: string;
}>) => (
  <header className="flex flex-col gap-3 pb-10">
    {leading}
    <PageTitle>{title}</PageTitle>
    {children}
  </header>
);

export { PageHeader };
