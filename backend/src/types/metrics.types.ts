export interface MetricsQuery {
  from?: string;
  to?: string;
  /** Zona horaria IANA usada para agrupar por día. */
  tz?: string;
}

export interface ParsedMetricsRange {
  from?: Date;
  to?: Date;
}
