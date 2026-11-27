// Shared Prosper Global logo for PDF headers (drawn top-right).
// The source asset is an SVG (vector logos don't ship a raster file), so it's
// fetched once and rasterized to PNG via an offscreen <canvas> — jsPDF's
// addImage() needs actual raster bytes, it can't embed SVG directly — then
// cached as a data URL so the synchronous PDF generators can stamp it
// without async plumbing.

const LOGO_SVG_PATH = "/images/logo/prosper-global-logo.svg";
const RASTER_SCALE = 4; // render at 4x the SVG's native 173x36 for crisp print output

let cached: string | null = null;
let loading: Promise<string | null> | null = null;

function rasterizeSvg(svgText: string): Promise<string | null> {
    return new Promise((resolve) => {
        const img = new Image();
        const blobUrl = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
        img.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                canvas.width = img.width * RASTER_SCALE;
                canvas.height = img.height * RASTER_SCALE;
                const ctx = canvas.getContext("2d");
                if (!ctx) return resolve(null);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/png"));
            } catch {
                resolve(null);
            } finally {
                URL.revokeObjectURL(blobUrl);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(blobUrl);
            resolve(null);
        };
        img.src = blobUrl;
    });
}

export function preloadPdfLogo(): Promise<string | null> {
    if (cached) return Promise.resolve(cached);
    if (loading) return loading;
    if (typeof window === "undefined") return Promise.resolve(null);

    loading = fetch(LOGO_SVG_PATH)
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error("logo fetch failed"))))
        .then(rasterizeSvg)
        .then((dataUrl) => {
            cached = dataUrl;
            return cached;
        })
        .catch(() => null);

    return loading;
}

// Start loading as soon as this module is imported on the client.
if (typeof window !== "undefined") {
    preloadPdfLogo();
}

// Draw the logo in the top-right corner of the current page, preserving its
// aspect ratio. No-op (never throws) if the logo hasn't loaded yet.
export function addPdfLogo(doc: any) {
    if (!cached) return;
    try {
        const pageWidth = doc.internal.pageSize.getWidth();
        const maxH = 14;
        const maxW = 46;
        let w = 34;
        let h = 13;
        try {
            const p = doc.getImageProperties(cached);
            if (p?.width && p?.height) {
                const ratio = p.width / p.height;
                h = maxH;
                w = h * ratio;
                if (w > maxW) {
                    w = maxW;
                    h = w / ratio;
                }
            }
        } catch {
            /* getImageProperties unavailable — fall back to default size */
        }
        doc.addImage(cached, "PNG", pageWidth - w - 12, 8, w, h);
    } catch {
        /* never let the logo break PDF generation */
    }
}
