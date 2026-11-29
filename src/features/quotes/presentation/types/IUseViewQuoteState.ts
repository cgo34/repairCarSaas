import { ComputedRef, Ref } from "vue";
import { QuoteViewModel } from "@/features/quotes/presentation/models/QuoteViewModel";

export interface IUseViewQuoteState {
  loading: Ref<boolean>;
  error: Ref<Error | null>;
  
  init: (quoteId: string) => void;
  downloadPdf: () => void;
  sendQuote: () => Promise<void>;

  pdfUrl: ComputedRef<string>;
  filename: ComputedRef<string>;
  quote: ComputedRef<QuoteViewModel | undefined>;
  subtotal: ComputedRef<number>;
  totalDegarnissage: ComputedRef<number>;
  taxRate: ComputedRef<number>;
  totalTax: ComputedRef<number>;
  total: ComputedRef<number>;
  hasItems: ComputedRef<boolean>;
}
