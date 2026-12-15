import sharp from "sharp";
import { DATA_CACHE_SECONDS } from "./constants";
import { getLayerFilterString } from "./map-track-filter";

const tracks = "https://gis.ngdc.noaa.gov/arcgis/rest/services/csb/MapServer";
const ocean =
  "https://services.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer";

export async function annualMap(kind: "platform" | "provider", id: string, year: number) {
  const where = getLayerFilterString(
    kind === "platform" ? { platformId: id, year } : { providerId: id, year }
  );
  const signal = AbortSignal.timeout(10000);
  async function request(url: string, params: Record<string, string>) {
    const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
      signal,
      next: { revalidate: DATA_CACHE_SECONDS },
    });
    if (!response.ok) throw new Error(`Map service returned ${response.status}`);
    return response;
  }
  try {
    const query = await request(`${tracks}/1/query`, {
      where,
      outSR: "3857",
      returnExtentOnly: "true",
      f: "json",
    });
    const { extent } = await query.json();
    if (!extent) return null;
    const { xmin, xmax, ymin, ymax } = extent;
    if (![xmin, xmax, ymin, ymax].every(Number.isFinite)) return null;
    const x = (xmin + xmax) / 2,
      y = (ymin + ymax) / 2;
    // Fit both exports to the same 3:2 frame, with a margin even for a single point.
    const h = Math.max((xmax - xmin) / 1.5, ymax - ymin, 500) * 0.58;
    const frame = {
      bbox: [x - 1.5 * h, y - h, x + 1.5 * h, y + h].join(","),
      bboxSR: "3857",
      imageSR: "3857",
      size: "1200,800",
      f: "image",
    };
    const [base, lines] = await Promise.all([
      request(`${ocean}/export`, { ...frame, format: "jpg" }),
      request(`${tracks}/export`, {
        ...frame,
        format: "png32",
        transparent: "true",
        layers: "show:1",
        layerDefs: JSON.stringify({ 1: where }),
      }),
    ]);
    const alpha = await sharp(await lines.arrayBuffer())
      .extractChannel("alpha")
      .raw()
      .toBuffer();
    if (!alpha.some(Boolean)) return null;
    const raw = { width: 1200, height: 800, channels: 1 as const };
    // Sharp erodes black, growing the white tracks for small displays.
    const mask = await sharp(alpha, { raw }).greyscale().threshold(1).erode(2).raw().toBuffer();
    const ink = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: "#bf1748" },
    })
      .joinChannel(mask, { raw })
      .png()
      .toBuffer();
    const image = await sharp(await base.arrayBuffer())
      .composite([{ input: ink }])
      .jpeg({ quality: 90 })
      .toBuffer();
    return `data:image/jpeg;base64,${image.toString("base64")}`;
  } catch (error) {
    console.warn("Annual track image unavailable", error);
    return null;
  }
}
