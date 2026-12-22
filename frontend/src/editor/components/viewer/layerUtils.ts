import type { PDFObject } from "@cantoo/pdf-lib";

export interface LayerInfo {
  id: string;
  name: string;
  visible: boolean;
  children?: LayerInfo[];
}

interface OcGroup {
  name?: string;
  visible?: boolean;
}

export async function readPdfLayers(file: Blob): Promise<LayerInfo[]> {
  const { getDocument, GlobalWorkerOptions } =
    await import("pdfjs-dist/legacy/build/pdf.mjs");

  if (!GlobalWorkerOptions.workerSrc) {
    GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = getDocument({ data: arrayBuffer, verbosity: 0 });
  const pdfDoc = await loadingTask.promise;

  try {
    const ocConfig = await pdfDoc.getOptionalContentConfig();

    if (!ocConfig) return [];

    const groups: Record<string, OcGroup> = {};
    for (const [id, group] of ocConfig) {
      groups[id] = group;
    }
    if (Object.keys(groups).length === 0) return [];

    let order: unknown[] | null = null;
    try {
      order = ocConfig.getOrder?.() ?? null;
    } catch {
      // getOrder not available
    }

    if (order && Array.isArray(order) && order.length > 0) {
      return buildLayerTree(order, groups);
    }

    return Object.entries(groups).map(([id, group]) => ({
      id,
      name: group.name ?? id,
      visible: group.visible ?? true,
    }));
  } finally {
    await pdfDoc.destroy();
  }
}

function buildLayerTree(
  order: unknown[],
  groups: Record<string, OcGroup>,
  visited = new Set<string>(),
): LayerInfo[] {
  const result: LayerInfo[] = [];

  for (const item of order) {
    if (typeof item === "string") {
      
      if (visited.has(item)) continue;
      visited.add(item);
      const group = groups[item];
      if (group) {
        result.push({
          id: item,
          name: group.name ?? item,
          visible: group.visible ?? true,
        });
      }
    } else if (Array.isArray(item)) {
      
      const children = buildLayerTree(item, groups, visited);
      result.push(...children);
    } else if (item && typeof item === "object") {
      
      const { name, order: subOrder } = item as {
        name?: string;
        order?: unknown[];
      };
      const children = subOrder
        ? buildLayerTree(subOrder, groups, visited)
        : [];
      if (name && children.length > 0) {
        
        result.push({
          id: `group-${name}`,
          name: name,
          visible: children.every((c) => c.visible),
          children,
        });
      } else {
        result.push(...children);
      }
    }
  }

  return result;
}

export async function applyOCGVisibilityToPdf(
  pdfBytes: ArrayBuffer,
  layerVisibility: Record<string, boolean>,
): Promise<Uint8Array> {
  const { PDFDocument, PDFDict, PDFName, PDFArray, PDFString, PDFHexString } =
    await import("@cantoo/pdf-lib");

  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const context = doc.context;

  const catalog = context.lookup(context.trailerInfo.Root);
  if (!(catalog instanceof PDFDict)) {
    return doc.save();
  }

  const ocPropsRaw = catalog.lookup(PDFName.of("OCProperties"));
  if (!ocPropsRaw) {
    return doc.save();
  }
  const ocProps =
    ocPropsRaw instanceof PDFDict ? ocPropsRaw : context.lookup(ocPropsRaw);
  if (!(ocProps instanceof PDFDict)) {
    return doc.save();
  }

  const ocgsArray = ocProps.lookup(PDFName.of("OCGs"));
  if (!(ocgsArray instanceof PDFArray)) {
    return doc.save();
  }

  const dRaw = ocProps.lookup(PDFName.of("D"));
  if (!dRaw) {
    return doc.save();
  }
  const dDict = dRaw instanceof PDFDict ? dRaw : context.lookup(dRaw);
  if (!(dDict instanceof PDFDict)) {
    return doc.save();
  }

  const onRefs: PDFObject[] = [];
  const offRefs: PDFObject[] = [];

  const size = ocgsArray.size();
  for (let i = 0; i < size; i++) {
    const ocgRef = ocgsArray.get(i);
    const ocgDict = context.lookup(ocgRef);
    if (!(ocgDict instanceof PDFDict)) continue;

    const nameRaw = ocgDict.lookup(PDFName.of("Name"));
    let ocgName = "";
    if (nameRaw instanceof PDFString || nameRaw instanceof PDFHexString) {
      ocgName = nameRaw.decodeText();
    } else if (nameRaw) {
      ocgName = String(nameRaw);
    }

    const shouldBeVisible = layerVisibility[ocgName] ?? true;

    if (shouldBeVisible) {
      onRefs.push(ocgRef);
    } else {
      offRefs.push(ocgRef);
    }
  }

  dDict.set(PDFName.of("BaseState"), PDFName.of("OFF"));

  if (onRefs.length > 0) {
    dDict.set(PDFName.of("ON"), context.obj(onRefs));
  } else {
    dDict.delete(PDFName.of("ON"));
  }

  if (offRefs.length > 0) {
    dDict.set(PDFName.of("OFF"), context.obj(offRefs));
  } else {
    dDict.delete(PDFName.of("OFF"));
  }

  dDict.delete(PDFName.of("AS"));

  return doc.save();
}

export function collectLeafIds(layers: LayerInfo[]): string[] {
  const ids: string[] = [];
  for (const layer of layers) {
    if (layer.children && layer.children.length > 0) {
      ids.push(...collectLeafIds(layer.children));
    } else {
      ids.push(layer.id);
    }
  }
  return ids;
}
