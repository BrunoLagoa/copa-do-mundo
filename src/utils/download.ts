/** Download de arquivos gerados no navegador (.ics, .png). Só roda no navegador. */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Libera o objeto no próximo tick, depois que o clique iniciou o download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function downloadIcs(ics: string, filename: string): void {
  downloadBlob(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), `${filename}.ics`);
}
