import { codeRegistry, linkedInCoverImage, openGraphImage } from "./site-data";

type LatencyPreviewRun = Readonly<{
  afterMs: number;
  beforeMs: number;
  kind: "latency";
  label: string;
}>;

type PhotoPreviewRun = Readonly<{
  kind: "photo";
  label: string;
  src: string;
}>;

type PreviewRun = LatencyPreviewRun | PhotoPreviewRun;

type TextRun =
  | string
  | Readonly<{ href: string; label: string }>
  | Readonly<{ emphasis: string }>
  | PreviewRun;

type RichText = readonly TextRun[];

type ConnectKind =
  | "email"
  | "github"
  | "instagram"
  | "linkedin"
  | "telegram"
  | "x";

type SkillWeight = 1 | 2 | 3 | 4;

type SkillItem = Readonly<{
  name: string;
  weight: SkillWeight;
}>;

type SkillGroup = Readonly<{
  items: readonly SkillItem[];
  label: string;
}>;

const homeSections = {
  about: { id: "about", title: "about" },
  connect: { id: "connect", title: "connect" },
  interests: { id: "interests", title: "interests" },
  miscellany: { id: "miscellany", title: "miscellany" },
  projects: { id: "projects", title: "projects" },
  skills: { id: "skills", title: "skills" },
  volunteer: { id: "volunteer", title: "volunteer" },
  work: { id: "work", title: "work" },
  writing: { id: "writing-and-speaking", title: "writing & speaking" },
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
  homeSections.miscellany,
] as const;

const about = [
  "I’m a backend-heavy software engineer with 9+ years of experience. I build services, product interfaces, and developer tools in Go, Java, Kotlin, and TypeScript.",
  "I like talking to users while we’re figuring out what to build. After launch, I stick around to see how people use the product and fix what gets in their way.",
] as const;

const work = [
  {
    description: [
      "I helped roll out the Go backend for motor insurance and co-owned the QIC Travel backend launch. I built observability tools for 25 services and traced cases where someone paid but didn’t get their documents.",
    ] satisfies RichText,
    period: "since 2025",
    role: "senior backend engineer",
    site: { href: "https://qic.digital", label: "qic.digital" },
    title: "QIC digital hub",
  },
  {
    description: [
      "I built and ran Java and Kotlin services for a cloud contact-center CRM, with on-call shifts. For 18 months I was tech lead on a 5-engineer team. Tuning queries took a busy API’s latency from about ",
      {
        afterMs: 150,
        beforeMs: 800,
        kind: "latency",
        label: "800 ms to 150 ms",
      },
      ".",
    ] satisfies RichText,
    period: "2021–2025",
    role: "senior Java developer",
    site: { href: "https://diabolocom.com", label: "diabolocom.com" },
    title: "Diabolocom",
  },
  {
    description: [
      "I built content filters and analytics for a ",
      {
        href: "https://7bits.it/portfolio/saas-security-solution",
        label: "multi-tenant cybersecurity SaaS",
      },
      " and for a while planned releases with the US client as the only developer. Outside client work, I taught Spring and React to 20–30 students.",
    ] satisfies RichText,
    period: "2017–2021",
    role: "full-stack software engineer",
    site: { href: "https://7bits.it", label: "7bits.it" },
    title: "7bits",
  },
] as const;

const volunteer = [
  {
    description: [
      [
        "I lead engineering for a nonprofit platform that helps people facing serious health challenges find support. It has about 117K unique users a month, and I own its Django backend and deployments.",
      ],
      [
        "I built calendar and location search in Next.js and cut a key API’s p99 latency from about ",
        {
          afterMs: 500,
          beforeMs: 15_000,
          kind: "latency",
          label: "15 seconds to 500 ms",
        },
        ". I work directly with users and non-technical volunteers, and I help new contributors get started.",
      ],
    ] as const satisfies readonly RichText[],
    period: "since 2024",
    role: "volunteer lead software engineer",
    title: "nonprofit information platform",
  },
] as const;

const writing = [
  {
    description:
      "How a shared Go platform library, a service template, and a dependency policy reduce cross-service divergence during a backend migration.",
    details: [
      {
        href: "https://medium.com/qicdigitalhub/technical-debt-isnt-just-legacy-how-we-re-reducing-divergence-across-go-services-6225e55b15c1",
        label: "medium en",
      },
      {
        href: "https://habr.com/ru/articles/1056628",
        label: "habr ru",
      },
    ],
    title: "How we’re reducing divergence across Go services",
  },
  {
    description:
      "A talk about the cybersecurity system I worked on at 7bits, covering architecture, scaling, and failure handling.",
    details: [
      {
        href: "https://www.youtube.com/watch?v=Xkidzosg02E",
        label: "youtube ru",
      },
    ],
    title: "Designing a Real-World High-Scale Content Filtering System",
  },
] as const;

const skills = [
  {
    items: [
      { name: "Go", weight: 4 },
      { name: "Java/Kotlin", weight: 4 },
      { name: "Spring", weight: 3 },
      { name: "Node.js", weight: 3 },
      { name: "Python", weight: 3 },
      { name: "Django", weight: 2 },
      { name: "gRPC/Protobuf", weight: 1 },
      { name: "OpenAPI", weight: 1 },
    ],
    label: "backend",
  },
  {
    items: [
      { name: "TypeScript", weight: 4 },
      { name: "React", weight: 3 },
      { name: "Next.js", weight: 2 },
      { name: "Tailwind CSS", weight: 2 },
    ],
    label: "frontend",
  },
  {
    items: [
      { name: "PostgreSQL", weight: 3 },
      { name: "PostGIS", weight: 1 },
      { name: "Redis", weight: 2 },
      { name: "ClickHouse", weight: 1 },
      { name: "Elasticsearch", weight: 1 },
    ],
    label: "databases",
  },
  {
    items: [
      { name: "Kafka", weight: 3 },
      { name: "RabbitMQ", weight: 2 },
    ],
    label: "messaging",
  },
  {
    items: [
      { name: "AWS", weight: 2 },
      { name: "GCP", weight: 1 },
      { name: "Azure", weight: 1 },
      { name: "Cloudflare", weight: 2 },
      { name: "Docker", weight: 3 },
      { name: "Kubernetes", weight: 3 },
      { name: "OpenTelemetry", weight: 1 },
      { name: "Prometheus", weight: 1 },
      { name: "Grafana", weight: 1 },
      { name: "Ansible", weight: 1 },
    ],
    label: "infra",
  },
  {
    items: [
      { name: "GitLab CI", weight: 1 },
      { name: "GitHub Actions", weight: 1 },
      { name: "Testcontainers", weight: 1 },
      { name: "Playwright", weight: 1 },
    ],
    label: "ci & testing",
  },
] as const satisfies readonly SkillGroup[];

const projects = [
  {
    description: [
      "My wife and I are building a bilingual creator platform for video, subscriptions, paid access, discovery, community, and moderation. We haven’t launched yet.",
      "I’m the only engineer. I handle the domain model and architecture, and I build, test, and run the whole stack. She leads product vision, design, and user flows, and we make product decisions together.",
    ],
    links: [
      {
        href: "https://voomy.tv/product",
        label: "website",
      },
    ],
    name: "voomy",
    role: "independent product",
  },
  {
    description: [
      "A web app for managing Keycloak invitations with expiry dates, usage limits, and predefined roles. It handles invitations for a production admin panel with dozens of users.",
    ],
    links: [
      {
        href: "https://github.com/hu553in/invites-keycloak",
        label: "github",
      },
    ],
    name: "Invites for Keycloak",
    role: "web app",
  },
  {
    description: [
      "An interactive exhibition website for the Omsk M. A. Vrubel Museum of Fine Arts. Co-developed as a graduation project in React and later migrated to Vite.",
    ],
    links: [
      {
        href: "https://vrubel-museum-exhibitions.vercel.app",
        label: "website",
      },
      {
        href: "https://github.com/hu553in/vrubel-museum-exhibitions",
        label: "github",
      },
    ],
    name: "Vrubel Museum exhibitions",
    role: "interactive",
  },
  {
    description: [
      "A Telegram bot for Dota 2 schedules, live matches, results, and favorites, hosted on Cloudflare.",
    ],
    links: [
      {
        href: "https://t.me/d2_schedule_bot",
        label: "telegram",
      },
      {
        href: "https://github.com/hu553in/dota2-schedule-bot",
        label: "github",
      },
    ],
    name: "Dota 2 schedule bot",
    role: "Telegram bot",
  },
  {
    description: [
      "A Telegram bot written in Go that I use daily for RSS, Atom, and JSON feed digests and channel summaries.",
    ],
    links: [
      {
        href: "https://t.me/hu553in_telekilogram_bot",
        label: "telegram",
      },
      {
        href: "https://github.com/hu553in/telekilogram",
        label: "github",
      },
    ],
    name: "Telekilogram",
    role: "Telegram bot",
  },
  {
    description: [
      "A macOS menu bar alarm written in Rust. A few minutes after I stop it, it asks if I’m awake and rings again if I don’t answer.",
    ],
    links: [
      {
        href: "https://github.com/hu553in/no-sleep",
        label: "github",
      },
    ],
    name: "NoSleep",
    role: "macOS app",
  },
  {
    description: [
      "A macOS menu bar app written in Rust that streams live usage limits from a local T3 Code server without separate provider credentials or setup.",
    ],
    links: [
      {
        href: "https://github.com/hu553in/t3-usage",
        label: "github",
      },
    ],
    name: "T3Usage",
    role: "macOS app",
  },
  {
    description: [
      "A CLI built with Playwright and Crawlee for mirroring single-page applications as static files.",
    ],
    links: [
      {
        href: "https://github.com/hu553in/spa-crawler",
        label: "github",
      },
    ],
    name: "SPA crawler",
    role: "CLI tool",
  },
  {
    description: [
      "A browser-only dashboard I use to monitor GitHub Actions workflows across my repositories.",
    ],
    links: [
      {
        href: "https://gh-workflow-dashboard.vercel.app",
        label: "website",
      },
      {
        href: "https://github.com/hu553in/gh-workflow-dashboard",
        label: "github",
      },
    ],
    name: "GitHub workflow dashboard",
    role: "web dashboard",
  },
  {
    description: ["My collection of reusable agent skills."],
    links: [
      {
        href: "https://skills.sh/hu553in/skills",
        label: "website",
      },
      {
        href: "https://github.com/hu553in/skills",
        label: "github",
      },
    ],
    name: "Skills",
    role: "agent workflows",
  },
  {
    description: [
      "A Python CLI for building, signing, and installing Tizen TV packages through Dockerized Tizen Studio.",
    ],
    links: [
      {
        href: "https://github.com/hu553in/tizen-tool",
        label: "github",
      },
    ],
    name: "Tizen tool",
    role: "CLI tool",
  },
  {
    description: [
      "A website for a pet grooming studio in Omsk, built with React and Vite.",
    ],
    links: [
      {
        href: "https://grooming-studio-hu553in.vercel.app",
        label: "website",
      },
      {
        href: "https://github.com/hu553in/grooming-studio",
        label: "github",
      },
    ],
    name: "Grooming studio website",
    role: "landing page",
  },
  {
    description: [
      "A GitHub Action that generates Neofetch-style SVG profile cards with daily ASCII art and GitHub stats.",
    ],
    links: [
      {
        href: "https://github.com/marketplace/actions/ascii-profile-card",
        label: "page",
      },
      {
        href: "https://github.com/hu553in/ascii-profile-card",
        label: "github",
      },
    ],
    name: "ASCII profile card",
    role: "GitHub action",
  },
  {
    description: [codeRegistry.description],
    links: [
      {
        href: codeRegistry.href,
        label: "page",
      },
      {
        href: codeRegistry.githubHref,
        label: "github",
      },
    ],
    name: codeRegistry.title,
    role: codeRegistry.role,
  },
] as const;

const interests = [
  {
    content: [
      "AI launches watched live, like season finales.",
    ] satisfies RichText,
    id: "ai",
  },
  {
    content: ["Open source that changes how I work."] satisfies RichText,
    id: "open-source",
  },
  {
    content: [
      "Self-hosting, VPNs, and the hobbyist end of hacking.",
    ] satisfies RichText,
    id: "self-hosting",
  },
  {
    content: [
      "Vibe coding sharp little utilities\u00A0— most die young, and that’s fine.",
    ] satisfies RichText,
    id: "vibe-coding",
  },
  {
    content: [
      "Product design, especially the tiny details nobody asked me to polish.",
    ] satisfies RichText,
    id: "product-design",
  },
  {
    content: [
      { kind: "photo", label: "Borya the Welsh Corgi", src: "/borya.jpg" },
      ", voomy’s third founder.",
    ] satisfies RichText,
    id: "borya",
  },
  {
    content: [
      "An all-black Toyota Yaris and any excuse for a long drive.",
    ] satisfies RichText,
    id: "yaris",
  },
  {
    content: [
      "Fashion\u00A0— deeply loved, lazily practiced.",
    ] satisfies RichText,
    id: "fashion",
  },
  {
    content: [
      "An unreasonable amount of time watching movies, series, and obscure Twitch streams\u00A0— ",
      { emphasis: "with my wife, always" },
      ".",
    ] satisfies RichText,
    id: "screens",
  },
] as const;

const connectLabels: Readonly<Record<ConnectKind, string>> = {
  email: "email",
  github: "GitHub",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  telegram: "Telegram",
  x: "X",
};

const connectLinks = [
  {
    href: "https://github.com/hu553in",
    kind: "github",
    label: "hu553in",
  },
  {
    href: "https://www.linkedin.com/in/ruslan-khasanshin",
    kind: "linkedin",
    label: "ruslan-khasanshin",
  },
  {
    href: "https://t.me/rkhasanshin",
    kind: "telegram",
    label: "rkhasanshin",
  },
  {
    href: "https://www.instagram.com/hu553in___",
    kind: "instagram",
    label: "hu553in___",
  },
  {
    href: "https://x.com/hu553in___",
    kind: "x",
    label: "hu553in___",
  },
  {
    href: "mailto:r.m.khasanshin@gmail.com",
    kind: "email",
    label: "r.m.khasanshin@gmail.com",
  },
] as const satisfies readonly Readonly<{
  href: string;
  kind: ConnectKind;
  label: string;
}>[];

const miscellany = [linkedInCoverImage, openGraphImage] as const;

export {
  about,
  connectLabels,
  connectLinks,
  homeNavigationItems,
  homeSections,
  interests,
  miscellany,
  projects,
  skills,
  volunteer,
  work,
  writing,
};
export type {
  ConnectKind,
  LatencyPreviewRun,
  PreviewRun,
  RichText,
  SkillGroup,
  SkillWeight,
  TextRun,
};
