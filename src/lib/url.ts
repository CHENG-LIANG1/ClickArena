export function normalizeHttpUrlInput(input: string) {
  const trimmed = input.trim();
  if (!trimmed) throw new Error("invalid_url");

  const candidate = trimmed.startsWith("//")
    ? `https:${trimmed}`
    : /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
  const url = new URL(candidate);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("unsupported_protocol");
  }

  return url;
}
