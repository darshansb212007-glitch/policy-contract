import JSZip from 'jszip';
import { REPO_FILES } from 'virtual:python-repo-files';
import type { RepoFile } from '../types';

export function getPythonRepoFiles(): RepoFile[] {
  return REPO_FILES;
}

export async function downloadRepoZipClientSide(): Promise<void> {
  const zip = new JSZip();
  for (const file of REPO_FILES) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'policy-qa-rag-python-repo.zip';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
