type MediaParameter = Readonly<{
  key: string;
  value: string;
}>;

type AcceptEntry = Readonly<{
  params: readonly MediaParameter[];
  q: number;
  type: string;
}>;

type NegotiationDecision = "html" | "markdown" | "not-acceptable" | "rsc";

const tokenPattern = /^[!#$%&'*+\-.^_`|~0-9a-z]+$/iu;
const mediaRangePattern =
  /^(?:\*\/\*|[!#$%&'*+\-.^_`|~0-9a-z]+\/(?:\*|[!#$%&'*+\-.^_`|~0-9a-z]+))$/u;
const qualityValuePattern = /^(?:0(?:\.\d*)?|1(?:\.0*)?)$/u;

const splitUnquoted = (input: string, delimiter: string): string[] | null => {
  const parts: string[] = [];
  let start = 0;
  let inQuotes = false;
  let escaped = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (escaped) {
      escaped = false;
      continue;
    }

    if (inQuotes) {
      if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inQuotes = false;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === delimiter) {
      parts.push(input.slice(start, index));
      start = index + 1;
    }
  }

  if (inQuotes || escaped) {
    return null;
  }

  parts.push(input.slice(start));
  return parts;
};

const parseParameterValue = (rawValue: string): string | null => {
  if (!rawValue.startsWith('"')) {
    return tokenPattern.test(rawValue) ? rawValue : null;
  }

  if (rawValue.length < 2 || !rawValue.endsWith('"')) {
    return null;
  }

  let unquoted = "";
  let escaped = false;

  for (let index = 1; index < rawValue.length - 1; index += 1) {
    const char = rawValue[index] ?? "";
    if (escaped) {
      unquoted += char;
      escaped = false;
      continue;
    }

    if (char === "\\") {
      escaped = true;
      continue;
    }

    if (char === '"') {
      return null;
    }

    unquoted += char;
  }

  return escaped ? null : unquoted;
};

const parseMediaRange = (segment: string): AcceptEntry | null => {
  const parts = splitUnquoted(segment, ";");
  if (!parts) {
    return null;
  }

  const [rawType = "", ...rawParams] = parts;
  const type = rawType.trim().toLowerCase();
  if (!mediaRangePattern.test(type)) {
    return null;
  }

  let q = 1;
  let sawQuality = false;
  const params: MediaParameter[] = [];

  for (const rawParam of rawParams) {
    const trimmed = rawParam.trim();
    if (trimmed.length === 0) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      return null;
    }

    const key = trimmed.slice(0, separatorIndex).trim().toLowerCase();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();
    if (!tokenPattern.test(key)) {
      return null;
    }

    if (key === "q") {
      if (sawQuality || !qualityValuePattern.test(rawValue)) {
        return null;
      }

      q = Number(rawValue);
      sawQuality = true;
      continue;
    }

    const parsedValue = parseParameterValue(rawValue);
    if (parsedValue === null) {
      return null;
    }

    params.push({ key, value: parsedValue.toLowerCase() });
  }

  return { params, q, type };
};

const parseAccept = (header: string | null): readonly AcceptEntry[] => {
  if (header === null) {
    return [{ params: [], q: 1, type: "*/*" }];
  }

  if (header.trim().length === 0) {
    return [];
  }

  const segments = splitUnquoted(header, ",");
  if (!segments) {
    return [];
  }

  const entries: AcceptEntry[] = [];
  for (const segment of segments) {
    const entry = parseMediaRange(segment);
    if (entry) {
      entries.push(entry);
    }
  }

  return entries;
};

const matchesUtf8Parameters = (entryParams: readonly MediaParameter[]) =>
  entryParams.every(
    (param) =>
      param.key === "charset" &&
      (param.value === "utf-8" || param.value === "csutf8")
  );

const matchMediaType = (
  entries: readonly AcceptEntry[],
  candidate: string,
  hasUtf8Charset: boolean
): Readonly<{ explicit: boolean; q: number }> => {
  const normalized = candidate.toLowerCase();
  const mainType = normalized.slice(0, normalized.indexOf("/"));
  const typeWildcard = `${mainType}/*`;

  let bestSpecificity = 0;
  let bestQuality = 0;

  for (const entry of entries) {
    const matchesParams = hasUtf8Charset
      ? matchesUtf8Parameters(entry.params)
      : entry.params.length === 0;
    if (!matchesParams) {
      continue;
    }

    let baseSpecificity = 0;
    if (entry.type === normalized) {
      baseSpecificity = 3;
    } else if (entry.type === typeWildcard) {
      baseSpecificity = 2;
    } else if (entry.type === "*/*") {
      baseSpecificity = 1;
    } else {
      continue;
    }

    const specificity =
      baseSpecificity * 10 + (entry.params.length > 0 ? 1 : 0);
    if (
      specificity > bestSpecificity ||
      (specificity === bestSpecificity && entry.q > bestQuality)
    ) {
      bestSpecificity = specificity;
      bestQuality = entry.q;
    }
  }

  return {
    explicit: bestSpecificity >= 30 && bestQuality > 0,
    q: bestQuality,
  };
};

const negotiateRepresentation = (
  acceptHeader: string | null,
  supportsMarkdown: boolean
): NegotiationDecision => {
  const entries = parseAccept(acceptHeader);
  const html = matchMediaType(entries, "text/html", true);
  const markdown = supportsMarkdown
    ? matchMediaType(entries, "text/markdown", true)
    : { explicit: false, q: 0 };
  const rsc = matchMediaType(entries, "text/x-component", false);

  if (
    rsc.explicit &&
    !markdown.explicit &&
    !(supportsMarkdown && html.q === 0 && markdown.q > 0) &&
    rsc.q >= markdown.q &&
    (rsc.q > html.q || (rsc.q === html.q && !html.explicit))
  ) {
    return "rsc";
  }

  if (!supportsMarkdown) {
    return html.q === 0 ? "not-acceptable" : "html";
  }

  if (markdown.q === 0 && html.q === 0) {
    return "not-acceptable";
  }

  if (markdown.q > html.q) {
    return "markdown";
  }

  if (html.q > markdown.q) {
    return "html";
  }

  return markdown.explicit ? "markdown" : "html";
};

export { negotiateRepresentation };
