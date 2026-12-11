export interface RepoFile {
  path: string;
  language: string;
  description: string;
  lineCount: number;
  sizeBytes: number;
  content: string;
}

export interface SampleDocumentInfo {
  id: string;
  filename: string;
  title: string;
  pagesCount: number;
  sampleQuestions: string[];
}

export interface IndexedDocMeta {
  docId: string;
  filename: string;
  kind: 'pdf' | 'sample';
  sizeBytes?: number;
  totalPages?: number;
}

export interface QAResponsePayload {
  found: boolean;
  answer: string;
  page_number: number | null;
  source_quote: string | null;
}

export interface EvalCaseResult {
  caseId: number;
  document: string;
  question: string;
  answerable: boolean;
  expectedPage: number | null;
  passed: boolean;
  hallucinated: boolean;
  response: {
    found: boolean;
    answer: string;
    page_number: number | null;
    source_quote: string | null;
  };
}

export interface EvalSummaryResponse {
  totalCases: number;
  answerableTotal: number;
  answerableCorrect: number;
  unanswerableTotal: number;
  unanswerableDeclined: number;
  hallucinatedCount: number;
  hallucinationRate: number;
  results: EvalCaseResult[];
}
