export const HOME_TITLE = "Tours en Boston en español | Boston Urban Tours";
export const HOME_DESCRIPTION =
  "Boston Urban Tours ofrece tours en Boston y visitas guiadas en español por el MIT y el centro histórico, con fechas semanales, reservas online y pago seguro.";
export const HOME_KEYWORDS = [
  "tours en Boston",
  "visitas guiadas en Boston",
  "tour del MIT en español",
  "Boston en español",
  "reservar tours en Boston",
  "visitas guiadas MIT",
].join(", ");

export function applyHomeSeo(doc: Document = document) {
  doc.title = HOME_TITLE;

  let metaDescription = doc.querySelector('meta[name="description"]');
  if (!metaDescription) {
    metaDescription = doc.createElement("meta");
    metaDescription.setAttribute("name", "description");
    doc.head.appendChild(metaDescription);
  }
  metaDescription.setAttribute("content", HOME_DESCRIPTION);

  let metaKeywords = doc.querySelector('meta[name="keywords"]');
  if (!metaKeywords) {
    metaKeywords = doc.createElement("meta");
    metaKeywords.setAttribute("name", "keywords");
    doc.head.appendChild(metaKeywords);
  }
  metaKeywords.setAttribute("content", HOME_KEYWORDS);
}
