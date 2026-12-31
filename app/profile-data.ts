import { codeRegistry, linkedInCoverImage, openGraphImage } from './site-data';

type LatencyPreviewRun = Readonly<{
  afterMs: number;
  beforeMs: number;
  kind: 'latency';
  label: string;
}>;

type PreviewImageSource =
  | string
  | Readonly<{
      dark: string;
      light: string;
    }>;

type PreviewImage = Readonly<{
  alt: string;
  height: number;
  maxWidthRem: number;
  src: PreviewImageSource;
  width: number;
}>;

type ImagePreviewRun = PreviewImage &
  Readonly<{
    kind: 'image';
    label: string;
  }>;

type ListPreviewItem = Readonly<{
  href: string;
  meta: string;
  note?: string;
  title: string;
}>;

type ListPreviewGroup = Readonly<{
  items: readonly ListPreviewItem[];
  label: string;
}>;

type ListPreviewRun = Readonly<{
  groups: readonly ListPreviewGroup[];
  kind: 'list';
  label: string;
}>;

type PreviewRun = ImagePreviewRun | LatencyPreviewRun | ListPreviewRun;

type TextRun =
  | string
  | Readonly<{ code: string }>
  | Readonly<{ emphasis: string }>
  | Readonly<{ href: string; label: string }>
  | PreviewRun;

type RichText = readonly TextRun[];

type ConnectKind = 'email' | 'github' | 'instagram' | 'linkedin' | 'telegram' | 'x';

type SkillWeight = 1 | 2 | 3 | 4;

type SkillItem = Readonly<{
  name: string;
  weight: SkillWeight;
}>;

type SkillGroup = Readonly<{
  items: readonly SkillItem[];
  label: string;
}>;

type ProjectLink = Readonly<{
  href: string;
  label: string;
}>;

type FeaturedProject = Readonly<{
  description: readonly (RichText | string)[];
  links: readonly ProjectLink[];
  name: string;
  preview?: PreviewImage;
  role: string;
  theme?: 'garrote';
}>;

type CompactProject = Readonly<{
  description: string;
  links: readonly ProjectLink[];
  name: string;
  preview?: PreviewImage;
}>;

type ProjectGroup = Readonly<{
  items: readonly CompactProject[];
  label: string;
}>;

const homeSections = {
  about: { id: 'about', title: 'about' },
  connect: { id: 'connect', title: 'connect' },
  interests: { id: 'interests', title: 'interests' },
  projects: { id: 'projects', title: 'projects' },
  skills: { id: 'skills', title: 'skills' },
  volunteer: { id: 'volunteer', title: 'volunteer' },
  work: { id: 'work', title: 'work' },
  writing: { id: 'writing-and-speaking', title: 'writing & speaking' },
} as const;

const homeNavigationItems = [
  homeSections.about,
  homeSections.work,
  homeSections.volunteer,
  homeSections.skills,
  homeSections.projects,
  homeSections.writing,
  homeSections.interests,
  homeSections.connect,
] as const;

const about = [
  'I’m a backend-heavy engineer with 9+ years of experience. I build services, product interfaces, and developer tools in Go, Java, Kotlin, and TypeScript.',
  'I like talking to users while we’re figuring out what to build. After launch, I stick around to see how people use the product and fix what gets in their way.',
] as const;

const work = [
  {
    description: [
      'I helped roll out the Go backend for motor insurance and co-owned the QIC Travel backend launch. I built observability tools for 25 services and traced cases where someone paid but didn’t get their documents.',
    ] satisfies RichText,
    period: 'since 2025',
    role: 'senior backend engineer',
    site: { href: 'https://qic.digital', label: 'qic.digital' },
    title: 'QIC digital hub',
  },
  {
    description: [
      'I built and ran Java and Kotlin services for a cloud contact-center CRM, with on-call shifts. For 18 months I was tech lead on a 5-engineer team. Tuning queries took a busy API’s latency from about ',
      {
        afterMs: 150,
        beforeMs: 800,
        kind: 'latency',
        label: '800 ms to 150 ms',
      },
      '.',
    ] satisfies RichText,
    period: '2021–2025',
    role: 'senior Java developer',
    site: { href: 'https://diabolocom.com', label: 'diabolocom.com' },
    title: 'Diabolocom',
  },
  {
    description: [
      'I built content filters and analytics for a ',
      {
        href: 'https://7bits.it/portfolio/saas-security-solution',
        label: 'multi-tenant cybersecurity SaaS',
      },
      ' and for a while planned releases with the US client as the only developer. Outside client work, I taught Spring and React to 20–30 students.',
    ] satisfies RichText,
    period: '2017–2021',
    role: 'full-stack software engineer',
    site: { href: 'https://7bits.it', label: '7bits.it' },
    title: '7bits',
  },
] as const;

const volunteer = [
  {
    description: [
      [
        'I lead engineering for a nonprofit platform that helps people facing serious health challenges find support. It has about 117K unique users a month, and I own its Django backend and deployments.',
      ],
      [
        'I built calendar and location search in Next.js and cut a key API’s p99 latency from about ',
        {
          afterMs: 500,
          beforeMs: 15_000,
          kind: 'latency',
          label: '15 seconds to 500 ms',
        },
        '. I work directly with users and non-technical volunteers, and I help new contributors get started.',
      ],
    ] as const satisfies readonly RichText[],
    period: 'since 2024',
    role: 'volunteer lead software engineer',
    title: 'nonprofit information platform',
  },
] as const;

const writing = [
  {
    description:
      'How a shared Go platform library, a service template, and a dependency policy reduce cross-service divergence during a backend migration.',
    details: [
      {
        href: 'https://medium.com/qicdigitalhub/technical-debt-isnt-just-legacy-how-we-re-reducing-divergence-across-go-services-6225e55b15c1',
        label: 'medium en',
      },
      {
        href: 'https://habr.com/ru/articles/1056628',
        label: 'habr ru',
      },
    ],
    kind: 'article',
    title: 'How we’re reducing divergence across Go services',
  },
  {
    description:
      'A talk about the cybersecurity system I worked on at 7bits, covering architecture, scaling, and failure handling.',
    details: [
      {
        href: 'https://www.youtube.com/watch?v=Xkidzosg02E',
        label: 'youtube ru',
      },
    ],
    kind: 'talk',
    title: 'Designing a Real-World High-Scale Content Filtering System',
  },
] as const;

const skills = [
  {
    items: [
      { name: 'Go', weight: 4 },
      { name: 'Java/Kotlin', weight: 4 },
      { name: 'Spring', weight: 3 },
      { name: 'Python', weight: 3 },
      { name: 'Node.js', weight: 3 },
      { name: 'Django', weight: 2 },
      { name: 'gRPC/Protobuf', weight: 1 },
      { name: 'OpenAPI', weight: 1 },
    ],
    label: 'backend',
  },
  {
    items: [
      { name: 'TypeScript', weight: 4 },
      { name: 'React', weight: 3 },
      { name: 'Next.js', weight: 2 },
      { name: 'Tailwind CSS', weight: 2 },
    ],
    label: 'frontend',
  },
  {
    items: [
      { name: 'PostgreSQL', weight: 3 },
      { name: 'Redis', weight: 2 },
      { name: 'PostGIS', weight: 1 },
      { name: 'ClickHouse', weight: 1 },
      { name: 'Elasticsearch', weight: 1 },
    ],
    label: 'databases',
  },
  {
    items: [
      { name: 'Kafka', weight: 3 },
      { name: 'RabbitMQ', weight: 2 },
    ],
    label: 'messaging',
  },
  {
    items: [
      { name: 'Docker', weight: 3 },
      { name: 'Kubernetes', weight: 3 },
      { name: 'OpenTelemetry', weight: 2 },
      { name: 'Prometheus', weight: 2 },
      { name: 'Grafana', weight: 2 },
      { name: 'Ansible', weight: 1 },
      { name: 'Cloudflare', weight: 1 },
      { name: 'AWS', weight: 1 },
      { name: 'GCP', weight: 1 },
      { name: 'Azure', weight: 1 },
    ],
    label: 'infra',
  },
  {
    items: [
      { name: 'GitLab CI', weight: 1 },
      { name: 'GitHub Actions', weight: 1 },
      { name: 'Testcontainers', weight: 1 },
      { name: 'Playwright', weight: 1 },
    ],
    label: 'CI & testing',
  },
] as const satisfies readonly SkillGroup[];

const featuredProjects: readonly FeaturedProject[] = [
  {
    description: [
      'My wife and I are building a bilingual creator platform for video, subscriptions, paid access, discovery, community, and moderation. We haven’t launched yet.',
      'I’m the only engineer. I handle the domain model and architecture, and I build, test, and run the whole stack. She leads product vision, design, and user flows, and we make product decisions together.',
    ],
    links: [
      {
        href: 'https://voomy.tv/product',
        label: 'website',
      },
    ],
    name: 'voomy',
    preview: {
      alt: 'voomy creator platform card',
      height: 630,
      maxWidthRem: 36,
      src: 'https://voomy.tv/opengraph-image?locale=en',
      width: 1200,
    },
    role: 'independent product',
  },
  {
    description: [
      [
        'A process and port killer written in Blood. It finds TCP and UDP port owners through ',
        { code: 'libproc' },
        ' on macOS and ',
        { code: '/proc' },
        ' on Linux without launching ',
        { code: 'lsof' },
        '. By default, it escalates from ',
        { code: 'SIGINT' },
        ' to ',
        { code: 'SIGTERM' },
        ' to ',
        { code: 'SIGKILL' },
        '. It protects its own ancestors, can stop process trees, and offers a JSON mode for scripts and coding agents.',
      ],
    ],
    links: [
      {
        href: 'https://garrote.hu553in.dev',
        label: 'website',
      },
      {
        href: 'https://github.com/hu553in/garrote',
        label: 'github',
      },
    ],
    name: 'Garrote',
    role: 'CLI tool',
    theme: 'garrote',
  },
  {
    description: [
      'A web app for managing Keycloak invitations with expiry dates, usage limits, and predefined roles. It’s used in production for an admin panel with dozens of users.',
    ],
    links: [
      {
        href: 'https://github.com/hu553in/invites-keycloak',
        label: 'github',
      },
    ],
    name: 'Invites for Keycloak',
    role: 'web app',
  },
  {
    description: [
      'A Java plugin on a live instance used by dozens of people. Public links to single pages can require a password and stop working if the creator loses access.',
    ],
    links: [
      {
        href: 'https://github.com/hu553in/confluence-share',
        label: 'github',
      },
    ],
    name: 'Confluence Share',
    role: 'Data Center plugin',
  },
  {
    description: [
      'A macOS menu bar alarm written in Rust. Three minutes after I press Stop, it asks “Are you awake?” If I don’t answer within 90 seconds, it rings again.',
    ],
    links: [
      {
        href: 'https://github.com/hu553in/no-sleep',
        label: 'github',
      },
    ],
    name: 'NoSleep',
    role: 'macOS app',
  },
  {
    description: [
      'A macOS menu bar app written in Rust that streams live usage limits from a local T3 Code server without separate provider credentials or setup.',
    ],
    links: [
      {
        href: 'https://github.com/hu553in/t3-usage',
        label: 'github',
      },
    ],
    name: 'T3Usage',
    preview: {
      alt: 'T3Usage macOS menu bar popover',
      height: 786,
      maxWidthRem: 36,
      src: 'https://raw.githubusercontent.com/hu553in/t3-usage/main/assets/screenshots/popover.svg',
      width: 1158,
    },
    role: 'macOS app',
  },
];

const projectGroups: readonly ProjectGroup[] = [
  {
    items: [
      {
        description: 'CI workflows, custom GitHub Actions, and repository maintenance scripts.',
        links: [
          {
            href: 'https://github.com/hu553in/repo-ops',
            label: 'github',
          },
        ],
        name: 'Repo ops',
      },
      {
        description: 'UI components from this site, ready to install with the shadcn CLI.',
        links: [
          {
            href: codeRegistry.href,
            label: 'page',
          },
          {
            href: codeRegistry.githubHref,
            label: 'github',
          },
        ],
        name: codeRegistry.title,
      },
      {
        description: 'Reusable agent skills, including one for code review with multiple models.',
        links: [
          {
            href: 'https://skills.sh/hu553in/skills',
            label: 'website',
          },
          {
            href: 'https://github.com/hu553in/skills',
            label: 'github',
          },
        ],
        name: 'Skills',
      },
      {
        description:
          'GitHub Action generating Neofetch-style SVG cards with daily ASCII art and stats.',
        links: [
          {
            href: 'https://github.com/marketplace/actions/ascii-profile-card',
            label: 'page',
          },
          {
            href: 'https://github.com/hu553in/ascii-profile-card',
            label: 'github',
          },
        ],
        name: 'ASCII profile card',
        preview: {
          alt: 'ASCII profile card',
          height: 672,
          maxWidthRem: 37,
          src: {
            dark: 'https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/dark_mode.svg',
            light:
              'https://raw.githubusercontent.com/hu553in/hu553in/ascii-profile-card-output/light_mode.svg',
          },
          width: 1195,
        },
      },
      {
        description: 'Playwright and Crawlee CLI for mirroring single-page apps as static files.',
        links: [
          {
            href: 'https://github.com/hu553in/spa-crawler',
            label: 'github',
          },
        ],
        name: 'SPA crawler',
      },
    ],
    label: 'developer tools',
  },
  {
    items: [
      {
        description: 'Daily Go bot for RSS, Atom, and JSON feed digests and channel summaries.',
        links: [
          {
            href: 'https://t.me/hu553in_telekilogram_bot',
            label: 'telegram',
          },
          {
            href: 'https://github.com/hu553in/telekilogram',
            label: 'github',
          },
        ],
        name: 'Telekilogram',
      },
      {
        description: 'Schedules, live matches, results, and favorites on Cloudflare.',
        links: [
          {
            href: 'https://t.me/d2_schedule_bot',
            label: 'telegram',
          },
          {
            href: 'https://github.com/hu553in/dota2-schedule-bot',
            label: 'github',
          },
        ],
        name: 'Dota 2 schedule',
      },
    ],
    label: 'bots',
  },
  {
    items: [
      {
        description: 'Use my templates to make your own LinkedIn cover or Open Graph image.',
        links: [
          {
            href: linkedInCoverImage.href,
            label: 'linkedin cover',
          },
          {
            href: openGraphImage.href,
            label: 'open graph',
          },
        ],
        name: 'Social image generators',
      },
      {
        description: 'Interactive museum exhibition site, built in React as a graduation project.',
        links: [
          {
            href: 'https://vrubel-museum-exhibitions.vercel.app',
            label: 'website',
          },
          {
            href: 'https://github.com/hu553in/vrubel-museum-exhibitions',
            label: 'github',
          },
        ],
        name: 'Vrubel Museum exhibitions',
      },
    ],
    label: 'web & design',
  },
];

const interests = [
  {
    content: ['AI launches watched live, like season finales.'] satisfies RichText,
    id: 'ai',
  },
  {
    content: ['Writing the rules for how AI agents argue over my code.'] satisfies RichText,
    id: 'ai-agents',
  },
  {
    content: [
      'Self-hosting, VPNs, and making hardware do things it wasn’t supposed to.',
    ] satisfies RichText,
    id: 'self-hosting',
  },
  {
    content: [
      'Vibe coding sharp little utilities\u00A0— most die young, and that’s fine.',
    ] satisfies RichText,
    id: 'vibe-coding',
  },
  {
    content: [
      'Product design, especially the tiny details nobody asked me to polish.',
    ] satisfies RichText,
    id: 'product-design',
  },
  {
    content: [
      {
        alt: 'Borya the Welsh Corgi',
        height: 960,
        kind: 'image',
        label: 'Borya the Welsh Corgi',
        maxWidthRem: 15,
        src: '/borya.jpg',
        width: 720,
      },
      ', voomy’s third founder.',
    ] satisfies RichText,
    id: 'borya',
  },
  {
    content: ['An all-black Toyota Yaris and any excuse for a long drive.'] satisfies RichText,
    id: 'yaris',
  },
  {
    content: ['Fashion\u00A0— deeply loved, lazily practiced.'] satisfies RichText,
    id: 'fashion',
  },
  {
    content: [
      'An unreasonable amount of time watching ',
      {
        groups: [
          {
            items: [
              {
                href: 'https://www.themoviedb.org/movie/27205',
                meta: '2010',
                note: '+ most of Nolan',
                title: 'Inception',
              },
              {
                href: 'https://www.themoviedb.org/collection/2344',
                meta: '1999–2021',
                title: 'The Matrix',
              },
              {
                href: 'https://www.themoviedb.org/collection/726871',
                meta: '2021–2026',
                title: 'Dune',
              },
              {
                href: 'https://www.themoviedb.org/collection/1241',
                meta: '2001–2011',
                title: 'Harry Potter',
              },
              {
                href: 'https://www.themoviedb.org/collection/119',
                meta: '2001–2003',
                title: 'The Lord of the Rings',
              },
            ],
            label: 'top movies',
          },
          {
            items: [
              {
                href: 'https://www.themoviedb.org/tv/62560',
                meta: '2015–2019',
                title: 'Mr. Robot',
              },
              {
                href: 'https://www.themoviedb.org/tv/70523',
                meta: '2017–2020',
                title: 'Dark',
              },
              {
                href: 'https://www.themoviedb.org/tv/1396',
                meta: '2008–2013',
                title: 'Breaking Bad',
              },
              {
                href: 'https://www.themoviedb.org/tv/60059',
                meta: '2015–2022',
                title: 'Better Call Saul',
              },
              {
                href: 'https://www.themoviedb.org/tv/66732',
                meta: '2016–2025',
                title: 'Stranger Things',
              },
              {
                href: 'https://www.themoviedb.org/tv/84958',
                meta: '2021–2023',
                note: '+ a lot of Marvel',
                title: 'Loki',
              },
            ],
            label: 'top series',
          },
        ],
        kind: 'list',
        label: 'movies, series',
      },
      ', and obscure Twitch streams\u00A0— ',
      { emphasis: 'with my wife, always' },
      '.',
    ] satisfies RichText,
    id: 'screens',
  },
] as const;

const connectLabels: Readonly<Record<ConnectKind, string>> = {
  email: 'email',
  github: 'GitHub',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  telegram: 'Telegram',
  x: 'X',
};

const connectLinks = [
  {
    href: 'https://github.com/hu553in',
    kind: 'github',
    label: 'hu553in',
  },
  {
    href: 'https://www.linkedin.com/in/ruslan-khasanshin',
    kind: 'linkedin',
    label: 'ruslan-khasanshin',
  },
  {
    href: 'https://t.me/rkhasanshin',
    kind: 'telegram',
    label: 'rkhasanshin',
  },
  {
    href: 'https://www.instagram.com/hu553in___',
    kind: 'instagram',
    label: 'hu553in___',
  },
  {
    href: 'https://x.com/hu553in___',
    kind: 'x',
    label: 'hu553in___',
  },
  {
    href: 'mailto:r.m.khasanshin@gmail.com',
    kind: 'email',
    label: 'r.m.khasanshin@gmail.com',
  },
] as const satisfies readonly Readonly<{
  href: string;
  kind: ConnectKind;
  label: string;
}>[];

export {
  about,
  connectLabels,
  connectLinks,
  featuredProjects,
  homeNavigationItems,
  homeSections,
  interests,
  projectGroups,
  skills,
  volunteer,
  work,
  writing,
};
export type {
  ConnectKind,
  ImagePreviewRun,
  LatencyPreviewRun,
  ListPreviewRun,
  PreviewImageSource,
  PreviewRun,
  RichText,
  SkillGroup,
  TextRun,
};
