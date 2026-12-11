import { codeRegistry, linkedInCoverImage, openGraphImage } from "./site-data";

type TextRun =
  | string
  | Readonly<{ href: string; label: string }>
  | Readonly<{ emphasis: string }>;

type RichText = readonly TextRun[];

type ConnectKind = "email" | "github" | "linkedin" | "telegram";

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
  "I’m a backend-heavy software engineer with 9+ years of experience, working with Go, Java/Kotlin, and TypeScript. I build services, product interfaces, and tools for other developers.",
  "At work, that has meant launching insurance and travel backends and building shared observability tools. I like working through unclear requirements and staying with a product after it ships.",
] as const;

const work = [
  {
    description: [
      "I helped take QIC’s Go motor-insurance backend through a phased production launch and co-owned the backend launch of QIC Travel. I developed observability tooling for 25 Go services and used it to diagnose failed document deliveries and external policy registrations after payment, helping the support team complete affected operations. I added outbox integration, retries, and alerts. Across 25 repositories, I introduced Renovate and vulnerability checks to replace months of dependency drift with regular updates and fixes.",
    ] satisfies RichText,
    period: "since 2025",
    role: "senior backend engineer",
    site: { href: "https://qic.digital", label: "qic.digital" },
    title: "QIC digital hub",
  },
  {
    description: [
      "I built and operated 5 Java/Kotlin microservices for a cloud contact-center CRM, with on-call responsibility, and spent 18 months as a hands-on tech lead in a 5-engineer team. I co-designed and built a Go worker that synchronized access rules across service databases. I reduced a frequently called API’s response time from about 800 ms to 150 ms by removing N+1 queries, fetching less data from the database, and adding indexes. I also added 800–1,000 automated tests and independently migrated legacy services to Spring Boot 3.",
    ] satisfies RichText,
    period: "2021–2025",
    role: "senior Java developer",
    site: { href: "https://diabolocom.com", label: "diabolocom.com" },
    title: "Diabolocom",
  },
  {
    description: [
      "I developed Java/Kotlin/Spring backends and React/TypeScript interfaces for a ",
      {
        href: "https://7bits.it/portfolio/saas-security-solution",
        label: "multi-tenant cybersecurity SaaS",
      },
      ", including content filtering, analytics, domain-list synchronization, and improvements to its existing DNS-processing pipeline. For an extended period I was the project’s sole developer, working directly with the US client on requirements, priorities, and releases. I also taught a two-semester Spring and React course to 20–30 students, with lectures, workshops, code reviews, and a final full-stack project.",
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
      "I lead engineering for a nonprofit platform with about 117K monthly unique users, helping people facing serious health challenges find support. I own its Django/DRF backend, deployment, and observability, and work directly with users and a non-technical volunteer team.",
      "I built Next.js calendar and location-search features, timezone-aware scheduling, hierarchy-aware delegated access, and multilingual search across TypeScript, Python, and PostgreSQL. Removing N+1 queries and optimizing SQL and geospatial lookups reduced a key API’s p99 latency from about 15 seconds to 500 ms.",
      "I also replaced an old regional website by migrating its data into the platform and preserving old links through redirects. I help new volunteers learn the architecture, review their code, and work through their first tasks.",
    ],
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
      "Go",
      "Java/Kotlin",
      "Spring",
      "Node.js",
      "Bun",
      "Python",
      "Django",
      "gRPC/Protobuf",
    ],
    label: "backend",
  },
  {
    items: ["TypeScript", "JavaScript", "React", "Next.js"],
    label: "frontend",
  },
  {
    items: ["PostgreSQL", "PostGIS", "Redis", "ClickHouse"],
    label: "data",
  },
  {
    items: ["Kafka", "RabbitMQ"],
    label: "messaging",
  },
  {
    items: [
      "AWS",
      "GCP",
      "Azure",
      "Docker",
      "Kubernetes",
      "OpenTelemetry",
      "Prometheus",
      "Grafana",
    ],
    label: "platform",
  },
  {
    items: [
      "GitLab CI",
      "GitHub Actions",
      "Testcontainers",
      "Playwright",
      "Ansible",
    ],
    label: "delivery",
  },
] as const;

const projects = [
  {
    description: [
      "A pre-launch bilingual creator platform for video, subscriptions, paid access, discovery, community, and moderation.",
      "I’m the sole engineer, responsible for the domain model, architecture, frontend, backend, testing, CI, and operations. My wife leads product vision, design, and user workflows; we make product decisions together.",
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
      "Vibe coding sharp little utilities — most die young, and that’s fine.",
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
      { href: "/borya.jpg", label: "Borya the Welsh Corgi" },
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
    content: ["Fashion — deeply loved, lazily practiced."] satisfies RichText,
    id: "fashion",
  },
  {
    content: [
      "An unreasonable amount of time watching movies, series, and obscure Twitch streams — ",
      { emphasis: "with my wife, always" },
      ".",
    ] satisfies RichText,
    id: "screens",
  },
] as const;

const connectLabels: Readonly<Record<ConnectKind, string>> = {
  email: "email",
  github: "GitHub",
  linkedin: "LinkedIn",
  telegram: "Telegram",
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
export type { ConnectKind, RichText, TextRun };
