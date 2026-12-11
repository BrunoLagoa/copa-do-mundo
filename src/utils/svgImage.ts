/**
 * SVG da página → PNG, no navegador. O SVG precisa ser autocontido: atributos
 * em vez de classes, fontes do sistema, nada externo (senão a imagem sai
 * vazia ou o canvas fica bloqueado).
 */
export async function svgToPng(svg: SVGSVGElement, width: number, height: number): Promise<Blob> {
  const markup = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas indisponível');
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('falha ao gerar a imagem'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
