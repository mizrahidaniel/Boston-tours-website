type SeoConfig = {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  robots?: string;
  type?: "website" | "article";
  imageUrl?: string;
};

export type TourSeoInput = {
  slug: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  meetingPoint: string;
  heroImageUrl: string;
};

const SITE_NAME = "Boston Urban Tours";
const DEFAULT_ROBOTS = "index, follow";
const DEFAULT_TYPE = "website";
const DEFAULT_SITE_ORIGIN = "https://bostonurbantours.com";

export const HOME_TITLE = "Tours en Boston en español | Boston Urban Tours";
export const HOME_DESCRIPTION =
  "Boston Urban Tours ofrece tours guiados a pie en Boston y visitas en español por el MIT y el centro histórico, con fechas semanales, reservas online y pago seguro.";
export const HOME_KEYWORDS = [
  "tours en Boston",
  "visitas guiadas en Boston",
  "tour del MIT en español",
  "Boston en español",
  "reservar tours en Boston",
  "visitas guiadas MIT",
  "walking tours en Boston",
  "tours a pie en Boston",
].join(", ");

function resolveUrl(path: string | undefined, doc: Document) {
  const location = doc.location;

  if (!path) {
    return location?.href ?? `${DEFAULT_SITE_ORIGIN}/`;
  }

  if (/^https?:\/\//.test(path)) {
    return path;
  }

  const origin = location?.origin ?? DEFAULT_SITE_ORIGIN;
  return new URL(path, `${origin}/`).toString();
}

function ensureMetaByName(doc: Document, name: string) {
  let meta = doc.querySelector(`meta[name="${name}"]`);
  if (!meta) {
    meta = doc.createElement("meta");
    meta.setAttribute("name", name);
    doc.head.appendChild(meta);
  }
  return meta;
}

function ensureMetaByProperty(doc: Document, property: string) {
  let meta = doc.querySelector(`meta[property="${property}"]`);
  if (!meta) {
    meta = doc.createElement("meta");
    meta.setAttribute("property", property);
    doc.head.appendChild(meta);
  }
  return meta;
}

function ensureCanonicalLink(doc: Document) {
  let link = doc.querySelector('link[rel="canonical"]');
  if (!link) {
    link = doc.createElement("link");
    link.setAttribute("rel", "canonical");
    doc.head.appendChild(link);
  }
  return link;
}

export function applySeo(config: SeoConfig, doc: Document = document) {
  const canonicalUrl = resolveUrl(config.canonicalPath, doc);
  const robots = config.robots ?? DEFAULT_ROBOTS;
  const ogType = config.type ?? DEFAULT_TYPE;
  const imageUrl = config.imageUrl ? resolveUrl(config.imageUrl, doc) : null;

  doc.title = config.title;

  ensureMetaByName(doc, "description").setAttribute("content", config.description);
  ensureMetaByName(doc, "keywords").setAttribute("content", config.keywords ?? "");
  ensureMetaByName(doc, "robots").setAttribute("content", robots);

  ensureMetaByProperty(doc, "og:title").setAttribute("content", config.title);
  ensureMetaByProperty(doc, "og:description").setAttribute("content", config.description);
  ensureMetaByProperty(doc, "og:type").setAttribute("content", ogType);
  ensureMetaByProperty(doc, "og:url").setAttribute("content", canonicalUrl);
  ensureMetaByProperty(doc, "og:site_name").setAttribute("content", SITE_NAME);
  const twitterCard = imageUrl ? "summary_large_image" : "summary";
  ensureMetaByName(doc, "twitter:card").setAttribute("content", twitterCard);
  ensureMetaByName(doc, "twitter:title").setAttribute("content", config.title);
  ensureMetaByName(doc, "twitter:description").setAttribute("content", config.description);

  if (imageUrl) {
    ensureMetaByProperty(doc, "og:image").setAttribute("content", imageUrl);
    ensureMetaByName(doc, "twitter:image").setAttribute("content", imageUrl);
  }

  ensureCanonicalLink(doc).setAttribute("href", canonicalUrl);
}

export function applyHomeSeo(doc: Document = document) {
  applySeo(
    {
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      keywords: HOME_KEYWORDS,
      canonicalPath: "/",
    },
    doc,
  );
}

export function buildTourSeo(tour: TourSeoInput) {
  const title = `${tour.name} | Boston Urban Tours`;
  const description = `Reserva ${tour.name.toLowerCase()}, un recorrido a pie con guía en español. Consulta fechas semanales, punto de encuentro en ${tour.meetingPoint} y pago seguro en Boston Urban Tours.`;
  const keywords = [
    tour.name,
    `${tour.name} en Boston`,
    "tour en español en Boston",
    "reservar tour en Boston",
    "tour a pie en Boston",
    tour.slug.includes("mit") ? "tour del MIT en español" : "visita guiada por Boston",
  ].join(", ");

  return {
    title,
    description,
    keywords,
    canonicalPath: `/tour/${tour.slug}`,
    imageUrl: tour.heroImageUrl,
  } satisfies SeoConfig;
}

export function applyTourSeo(tour: TourSeoInput, doc: Document = document) {
  applySeo(buildTourSeo(tour), doc);
}

export function applyNoIndexSeo(title: string, description: string, canonicalPath: string, doc: Document = document) {
  applySeo(
    {
      title,
      description,
      canonicalPath,
      robots: "noindex, nofollow",
    },
    doc,
  );
}
