export interface DesignInspectorOptions {
  project: string;
  scss?: boolean;
  page?: () => string;
}

export function install(options: DesignInspectorOptions): () => void;
